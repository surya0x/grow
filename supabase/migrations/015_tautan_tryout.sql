-- Tryouts without a login: a personal link per learner. Attempts still belong to an account, so a learner
-- without one gets a placeholder account that nobody can sign in to.

alter table public.share_links add column student_id uuid references public.learners(id) on delete cascade;
do $$
declare
  old_check text;
begin
  select conname into strict old_check from pg_constraint
    where conrelid = 'public.share_links'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%num_nonnulls%';
  execute format('alter table public.share_links drop constraint %I', old_check);
end;
$$;
alter table public.share_links add constraint share_links_one_target check (num_nonnulls(tutor_id, learner_id, student_id) = 1);
create index share_links_student on public.share_links (student_id) where revoked_at is null;

-- .invalid can never receive mail, so no code or password reset reaches anyone.
create function public._link_account_email(p_learner uuid)
returns text language sql immutable set search_path = '' as $$
  select 'murid-' || p_learner || '@tautan.grow.invalid';
$$;

-- What the server needs to give a learner an account: the one in use, or a placeholder left by an interrupted attempt.
create function public.tryout_account(p_learner uuid)
returns table (name text, email text, user_id uuid, placeholder uuid)
language sql stable security definer set search_path = '' as $$
  select l.name, public._link_account_email(l.id), l.user_id,
    (select u.id from auth.users u where u.email = public._link_account_email(l.id) and u.deleted_at is null)
  from public.learners l where l.id = p_learner;
$$;

-- Links add up: a new one must not cut off a student in the middle of a tryout.
create function public.create_student_link(p_hash text, p_learner uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  expiry timestamptz := now() + interval '180 days';
begin
  perform 1 from public.learners where id = p_learner and active and user_id is not null for update;
  if not found then raise exception 'Link target unavailable' using errcode = 'P0002'; end if;
  insert into public.share_links (token_hash, student_id, expires_at) values (p_hash, p_learner, expiry);
  return expiry;
end;
$$;

create function public.revoke_student_links(p_learner uuid)
returns void language sql security definer set search_path = '' as $$
  update public.share_links set revoked_at = now() where student_id = p_learner and revoked_at is null;
$$;

create function public.student_link_expiry(p_learner uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(expires_at) from public.share_links
  where student_id = p_learner and revoked_at is null and expires_at > now();
$$;

-- `approved` lists the attempts whose scores an admin has released: these links usually sit in a parent's chat.
create function public.read_student_link(p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('user', l.user_id, 'name', l.name,
    'approved', coalesce((select jsonb_path_query_array(r.content, '$.tryouts[*].attempt')
      from public.learner_recaps r where r.learner_id = l.id), '[]'::jsonb))
  from public.share_links k join public.learners l on l.id = k.student_id
  where k.token_hash = p_hash and k.revoked_at is null and k.expires_at > now() and l.active and l.user_id is not null
    and not exists (select 1 from public.admin_users a where a.user_id = l.user_id);
$$;

-- A new guardian number ends every link that went to the old one.
create or replace function public._revoke_old_recipient()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.revoke_learner_link(new.id);
  perform public.revoke_student_links(new.id);
  return null;
end;
$$;

-- A tryout link was sent for one account of one active student. Coming back or switching accounts needs a new link.
create function public._revoke_old_student()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.revoke_student_links(new.id);
  return null;
end;
$$;
create trigger learners_revoke_old_student after update of active, user_id on public.learners
  for each row when ((old.active and not new.active) or old.user_id is distinct from new.user_id)
  execute function public._revoke_old_student();

-- As in 006, with the learner's name where there is one, and no address for placeholder accounts.
create or replace function public.grow_students(p_cycle uuid)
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
      select u.id, case when u.email like 'murid-%@tautan.grow.invalid' then '' else u.email end as email,
        coalesce(l.name, nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
                 nullif(trim(u.raw_user_meta_data->>'name'), ''), split_part(u.email, '@', 1)) as name,
        m.user_id is not null as selected,
        case when a.finished_at is not null then 'done' when a.id is not null then 'running' end as awal,
        case when b.finished_at is not null then 'done' when b.id is not null then 'running' end as akhir,
        coalesce(s.completed, 0) as completed, s.latest
      from auth.users u
      left join public.learners l on l.user_id = u.id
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

revoke all on function public._link_account_email(uuid), public._revoke_old_student() from public, anon, authenticated, service_role;
do $$
declare
  fn regprocedure;
begin
  foreach fn in array array[
    'public.tryout_account(uuid)', 'public.create_student_link(text,uuid)', 'public.revoke_student_links(uuid)',
    'public.student_link_expiry(uuid)', 'public.read_student_link(text)'
  ]::regprocedure[] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
