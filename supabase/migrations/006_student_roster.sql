create function public.grow_students(p_cycle uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.finish_expired();
  return (
    with scores as (
      select distinct on (user_id) user_id, count(*) over (partition by user_id) as completed,
        round(100.0 * correct_count / nullif(question_count, 0))::int as latest
      from public.attempts where finished_at is not null
      order by user_id, finished_at desc, id desc
    ), roster as (
      select u.id, u.email,
        coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
                 nullif(trim(u.raw_user_meta_data->>'name'), ''), split_part(u.email, '@', 1)) as name,
        m.user_id is not null as selected,
        case when a.finished_at is not null then 'done' when a.id is not null then 'running' end as awal,
        case when b.finished_at is not null then 'done' when b.id is not null then 'running' end as akhir,
        coalesce(s.completed, 0) as completed, s.latest
      from auth.users u
      left join public.cycle_members m on m.cycle_id = p_cycle and m.user_id = u.id
      left join public.attempts a on a.cycle_id = p_cycle and a.user_id = u.id and a.phase = 'awal'
      left join public.attempts b on b.cycle_id = p_cycle and b.user_id = u.id and b.phase = 'akhir'
      left join scores s on s.user_id = u.id
      where u.email_confirmed_at is not null and u.deleted_at is null and u.email is not null
        and not exists (select 1 from public.admin_users x where x.user_id = u.id)
    )
    select coalesce(jsonb_agg(to_jsonb(r) order by selected desc, lower(name), id), '[]'::jsonb) from roster r
  );
end;
$$;

-- Keep the snapshot, schedule and package validation in one place. Only the
-- transaction below may change a cycle or its roster through the Data API.
alter function public.save_grow_cycle(uuid,text,date,text,text,timestamptz,timestamptz,timestamptz,timestamptz,boolean)
  rename to _save_grow_schedule;
revoke execute on function public._save_grow_schedule(uuid,text,date,text,text,timestamptz,timestamptz,timestamptz,timestamptz,boolean) from service_role;
drop function public.add_grow_cycle_student(uuid,text);

create function public.save_grow_cycle(
  p_id uuid, p_name text, p_report_month date, p_awal_package text, p_akhir_package text,
  p_awal_open timestamptz, p_awal_close timestamptz, p_akhir_open timestamptz, p_akhir_close timestamptz,
  p_all_students boolean, p_add uuid[] default '{}', p_remove uuid[] default '{}'
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  saved uuid;
  inserted int;
begin
  if p_add is null or p_remove is null or p_add && p_remove or
      (p_all_students and (cardinality(p_add) > 0 or cardinality(p_remove) > 0)) then
    raise exception 'Invalid participants' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(719459, 2);
  if p_id is not null and cardinality(p_remove) > 0 then
    -- start_grow_cycle_attempt takes the same cycle row FOR SHARE before checking membership.
    perform 1 from public.cycles where id = p_id for update;
    if exists (select 1 from public.attempts where cycle_id = p_id and user_id = any(p_remove)) then
      raise exception 'Participant already started' using errcode = '22023';
    end if;
    delete from public.cycle_members where cycle_id = p_id and user_id = any(p_remove);
  end if;
  saved := public._save_grow_schedule(p_id, p_name, p_report_month, p_awal_package, p_akhir_package,
    p_awal_open, p_awal_close, p_akhir_open, p_akhir_close, p_all_students);
  if cardinality(p_add) > 0 then
    insert into public.cycle_members(cycle_id, user_id, report_month, subject)
    select c.id, u.id, c.report_month, c.subject from public.cycles c cross join auth.users u
    where c.id = saved and u.id = any(p_add) and u.email_confirmed_at is not null
      and u.deleted_at is null and u.email is not null
      and not exists (select 1 from public.admin_users x where x.user_id = u.id);
    get diagnostics inserted = row_count;
    if inserted <> cardinality(p_add) then
      raise exception 'Invalid participants' using errcode = '22023';
    end if;
  end if;
  if p_id is null and not exists (select 1 from public.cycle_members where cycle_id = saved) then
    raise exception 'No eligible participants' using errcode = '22023';
  end if;
  return saved;
end;
$$;

revoke all on function public.grow_students(uuid),
  public.save_grow_cycle(uuid,text,date,text,text,timestamptz,timestamptz,timestamptz,timestamptz,boolean,uuid[],uuid[])
  from public, anon, authenticated;
grant execute on function public.grow_students(uuid),
  public.save_grow_cycle(uuid,text,date,text,text,timestamptz,timestamptz,timestamptz,timestamptz,boolean,uuid[],uuid[])
  to service_role;
