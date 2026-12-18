create table public.cycles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  report_month date not null check (isfinite(report_month) and extract(day from report_month) = 1),
  subject text not null,
  awal_package_id text not null references public.packages(id),
  akhir_package_id text not null references public.packages(id),
  awal_open timestamptz not null,
  awal_close timestamptz not null,
  akhir_open timestamptz not null,
  akhir_close timestamptz not null,
  check (awal_package_id <> akhir_package_id),
  check (isfinite(awal_open) and isfinite(akhir_close)
    and awal_open < awal_close and awal_close <= akhir_open and akhir_open < akhir_close),
  unique (id, report_month, subject)
);
create index cycles_report_scope on public.cycles (report_month, subject);

-- The composite FK keeps the enrollment scope in sync on pre-start edits.
create table public.cycle_members (
  cycle_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  report_month date not null,
  subject text not null,
  primary key (cycle_id, user_id),
  unique (user_id, report_month, subject),
  foreign key (cycle_id, report_month, subject)
    references public.cycles(id, report_month, subject) on update cascade on delete cascade
);

-- Pin both forms at selection time, not separately when the first students start.
create table public.cycle_snapshots (
  cycle_id uuid primary key references public.cycles(id) on delete cascade,
  duration_minutes integer not null,
  awal_title text not null,
  awal_items jsonb not null,
  akhir_title text not null,
  akhir_items jsonb not null
);

alter table public.attempts
  add column cycle_id uuid references public.cycles(id),
  add column phase text,
  add check ((cycle_id is null) = (phase is null) and phase in ('awal', 'akhir'));
create unique index attempts_official_phase on public.attempts (cycle_id, user_id, phase)
  where cycle_id is not null;

drop index public.attempts_active_package;
create unique index attempts_active_package on public.attempts (user_id, package_id)
  where finished_at is null and cycle_id is null;

alter table public.cycles enable row level security;
alter table public.cycle_members enable row level security;
alter table public.cycle_snapshots enable row level security;
revoke all on public.cycles, public.cycle_members, public.cycle_snapshots
  from public, anon, authenticated, service_role;
grant select on public.cycles, public.cycle_members to service_role;

-- Student summaries never fetch the prompts, responses, keys, or explanations.
create view public.attempt_outcomes with (security_invoker = true) as
select a.id, a.user_id, a.title, a.subject, a.finished_at, a.cycle_id, a.phase,
  (select coalesce(jsonb_agg(jsonb_build_object('topic', q.item->'topic', 'status', q.item->'status')
    order by q.ordinal), '[]'::jsonb)
   from jsonb_array_elements(a.result) with ordinality as q(item, ordinal)) as result
from public.attempts a
where a.finished_at is not null;
revoke all on public.attempt_outcomes from public, anon, authenticated, service_role;
grant select on public.attempt_outcomes to service_role;

-- Legacy starts remain available to existing server callers, independent of official timers.
create or replace function public.start_attempt(p_user uuid, p_package text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  p public.packages%rowtype;
  attempt_id uuid;
  deadline timestamptz;
  started timestamptz;
begin
  if p_user is null or p_package is null then
    raise exception 'Student and package required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_package, 0));
  select id, deadline_at into attempt_id, deadline from public.attempts
    where user_id = p_user and package_id = p_package and finished_at is null and cycle_id is null for update;
  if found then
    if clock_timestamp() < deadline then return attempt_id; end if;
    perform public._finalize_grow_attempt(p_user, attempt_id, true);
  end if;

  select * into p from public.packages where id = p_package and published for share;
  if not found then raise exception 'Package unavailable' using errcode = 'P0002'; end if;
  started := clock_timestamp();
  insert into public.attempts (user_id, package_id, title, subject, items, started_at, deadline_at)
    values (p_user, p.id, p.title, p.subject, p.items, started, started + make_interval(mins => p.duration_minutes))
    returning id into attempt_id;
  return attempt_id;
end;
$$;

create function public.save_grow_cycle(
  p_id uuid, p_name text, p_report_month date, p_awal_package text, p_akhir_package text,
  p_awal_open timestamptz, p_awal_close timestamptz, p_akhir_open timestamptz, p_akhir_close timestamptz,
  p_all_students boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  c public.cycles%rowtype;
  awal public.packages%rowtype;
  akhir public.packages%rowtype;
  cycle_subject text;
  change_pair boolean;
begin
  if p_name is null or btrim(p_name) = '' or p_report_month is null or not isfinite(p_report_month)
    or extract(day from p_report_month) <> 1 or p_all_students is null then
    raise exception 'Invalid cycle details' using errcode = '22023';
  end if;
  if (isfinite(p_awal_open) and isfinite(p_akhir_close) and p_awal_open < p_awal_close
    and p_awal_close <= p_akhir_open and p_akhir_open < p_akhir_close) is not true then
    raise exception 'Invalid cycle schedule' using errcode = '22023';
  end if;
  if p_awal_package is null or p_akhir_package is null or p_awal_package = p_akhir_package then
    raise exception 'Choose different packages' using errcode = '22023';
  end if;

  -- Serialize admin enrollment and scope moves across cycles. The cycle row lock
  -- additionally excludes new starts until the schedule and snapshots commit.
  perform pg_advisory_xact_lock(719459, 2);
  if p_id is not null then
    select * into c from public.cycles where id = p_id for update;
    if not found then raise exception 'Cycle unavailable' using errcode = 'P0002'; end if;
  end if;
  change_pair := p_id is null or c.awal_package_id <> p_awal_package or c.akhir_package_id <> p_akhir_package;
  if p_id is not null and (change_pair or c.report_month <> p_report_month) and exists (
    select 1 from public.attempts a where a.cycle_id = p_id
  ) then
    raise exception 'Cycle package pair and reporting scope are locked' using errcode = '22023';
  end if;

  cycle_subject := c.subject;
  if change_pair then
    perform 1 from public.packages where id in (p_awal_package, p_akhir_package) order by id for share;
    select * into awal from public.packages where id = p_awal_package and published;
    select * into akhir from public.packages where id = p_akhir_package and published;
    if awal.id is null or akhir.id is null then
      raise exception 'Package unavailable' using errcode = 'P0002';
    end if;
    if awal.subject <> akhir.subject or awal.duration_minutes <> akhir.duration_minutes
      or awal.question_count <> 30 or akhir.question_count <> 30 or exists (
        select 1
        from jsonb_array_elements(awal.items) with ordinality as a(item, slot)
        join jsonb_array_elements(akhir.items) with ordinality as b(item, slot) using (slot)
        where a.item->'number' is distinct from to_jsonb(slot)
          or b.item->'number' is distinct from to_jsonb(slot)
          or nullif(btrim(a.item->>'topic'), '') is null
          or (a.item->>'type' in ('single', 'multiple', 'category')) is not true
          or a.item->>'topic' is distinct from b.item->>'topic'
          or a.item->>'type' is distinct from b.item->>'type'
      ) then
      raise exception 'Packages must match by subject, duration and blueprint' using errcode = '22023';
    end if;
    if exists (
      select 1 from (
        select x.phase,
          btrim(regexp_replace(lower(q.item->>'prompt'), '[[:space:]]+', ' ', 'g')) as prompt,
          array(select normalized from (
            select btrim(regexp_replace(lower(o.value), '[[:space:]]+', ' ', 'g')) as normalized
            from jsonb_array_elements_text(q.item->'options') as o(value)
          ) as opts order by normalized) as options
        from (values ('awal', awal.items), ('akhir', akhir.items)) as x(phase, items)
        cross join lateral jsonb_array_elements(x.items) as q(item)
      ) as questions
      group by prompt, options having count(distinct phase) = 2
    ) then
      raise exception 'Packages share a question' using errcode = '22023';
    end if;
    cycle_subject := awal.subject;
  end if;

  if p_id is null then
    insert into public.cycles (name, report_month, subject, awal_package_id, akhir_package_id,
      awal_open, awal_close, akhir_open, akhir_close)
    values (btrim(p_name), p_report_month, cycle_subject, p_awal_package, p_akhir_package,
      p_awal_open, p_awal_close, p_akhir_open, p_akhir_close) returning id into p_id;
  else
    update public.cycles set name = btrim(p_name), report_month = p_report_month, subject = cycle_subject,
      awal_package_id = p_awal_package, akhir_package_id = p_akhir_package,
      awal_open = p_awal_open, awal_close = p_awal_close,
      akhir_open = p_akhir_open, akhir_close = p_akhir_close where id = p_id;
  end if;
  if change_pair then
    insert into public.cycle_snapshots (cycle_id, duration_minutes, awal_title, awal_items, akhir_title, akhir_items)
    values (p_id, awal.duration_minutes, awal.title, awal.items, akhir.title, akhir.items)
    on conflict (cycle_id) do update set duration_minutes = excluded.duration_minutes,
      awal_title = excluded.awal_title, awal_items = excluded.awal_items,
      akhir_title = excluded.akhir_title, akhir_items = excluded.akhir_items;
  end if;
  if p_all_students then
    insert into public.cycle_members (cycle_id, user_id, report_month, subject)
    select p_id, u.id, p_report_month, cycle_subject from auth.users u
    where u.email_confirmed_at is not null
      and not exists (select 1 from public.admin_users a where a.user_id = u.id)
    on conflict (user_id, report_month, subject) do nothing;
  end if;
  return p_id;
end;
$$;

create function public.add_grow_cycle_student(p_cycle uuid, p_email text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  c public.cycles%rowtype;
  student uuid;
begin
  perform pg_advisory_xact_lock(719459, 2);
  select * into c from public.cycles where id = p_cycle for share;
  if not found then raise exception 'Cycle unavailable' using errcode = 'P0002'; end if;
  select u.id into student from auth.users u
    where lower(u.email) = lower(btrim(p_email)) and btrim(p_email) <> ''
      and not exists (select 1 from public.admin_users a where a.user_id = u.id)
    order by u.id limit 1;
  if not found then return false; end if;
  if not exists (select 1 from public.cycle_members m where m.cycle_id = p_cycle and m.user_id = student) then
    insert into public.cycle_members (cycle_id, user_id, report_month, subject)
      values (p_cycle, student, c.report_month, c.subject);
  end if;
  return true;
end;
$$;

create function public.start_grow_cycle_attempt(p_user uuid, p_cycle uuid, p_phase text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  c public.cycles%rowtype;
  snap public.cycle_snapshots%rowtype;
  attempt_id uuid;
  package_id text;
  opened timestamptz;
  closed timestamptz;
  started timestamptz;
begin
  if p_phase is null or p_phase not in ('awal', 'akhir') then
    raise exception 'Invalid cycle phase' using errcode = '22023';
  end if;
  select * into c from public.cycles where id = p_cycle for share;
  if not found or not exists (
    select 1 from public.cycle_members m where m.cycle_id = p_cycle and m.user_id = p_user
  ) then
    raise exception 'Cycle unavailable' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_cycle::text || ':' || p_user::text || ':' || p_phase, 1));
  select a.id into attempt_id from public.attempts a
    where a.cycle_id = p_cycle and a.user_id = p_user and a.phase = p_phase;
  if found then
    perform public._finalize_grow_attempt(p_user, attempt_id, true)
      where exists (select 1 from public.attempts a where a.id = attempt_id
        and a.finished_at is null and a.deadline_at <= clock_timestamp());
    return attempt_id;
  end if;

  if p_phase = 'awal' then
    package_id := c.awal_package_id;
    opened := c.awal_open;
    closed := c.awal_close;
  else
    package_id := c.akhir_package_id;
    opened := c.akhir_open;
    closed := c.akhir_close;
  end if;
  perform 1 from public.packages p where p.id = package_id and p.published for share;
  if not found then raise exception 'Package unavailable' using errcode = 'P0002'; end if;
  started := clock_timestamp();
  if started < opened or started >= closed then
    raise exception 'Cycle phase is closed' using errcode = '22023';
  end if;
  select * into strict snap from public.cycle_snapshots where cycle_id = p_cycle;
  insert into public.attempts (user_id, package_id, title, subject, items, started_at, deadline_at, cycle_id, phase)
  values (p_user, package_id,
    case p_phase when 'awal' then snap.awal_title else snap.akhir_title end, c.subject,
    case p_phase when 'awal' then snap.awal_items else snap.akhir_items end,
    started, started + make_interval(mins => snap.duration_minutes), p_cycle, p_phase)
  returning id into attempt_id;
  return attempt_id;
end;
$$;

create function public.student_grow_cycles(p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  due record;
  cutoff timestamptz := clock_timestamp();
begin
  for due in select id from public.attempts
    where user_id = p_user and cycle_id is not null and finished_at is null and deadline_at <= cutoff order by id
  loop
    perform public._finalize_grow_attempt(p_user, due.id, true);
  end loop;
  return (
    select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object(
      'awal_title', s.awal_title, 'akhir_title', s.akhir_title,
      'awal_attempt_id', a.id, 'akhir_attempt_id', b.id,
      'awal_finished_at', a.finished_at, 'akhir_finished_at', b.finished_at
    ) order by c.awal_open, c.id), '[]'::jsonb)
    from public.cycle_members m
    join public.cycles c on c.id = m.cycle_id
    join public.cycle_snapshots s on s.cycle_id = c.id
    left join public.attempts a on a.cycle_id = m.cycle_id and a.user_id = m.user_id and a.phase = 'awal'
    left join public.attempts b on b.cycle_id = m.cycle_id and b.user_id = m.user_id and b.phase = 'akhir'
    where m.user_id = p_user
  );
end;
$$;

create function public.grow_cycle_progress(p_month date, p_subject text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  due record;
  cutoff timestamptz := clock_timestamp();
begin
  for due in select a.id, a.user_id from public.attempts a join public.cycles c on c.id = a.cycle_id
    where c.report_month = p_month and c.subject = p_subject and a.finished_at is null and a.deadline_at <= cutoff
    order by a.id
  loop
    perform public._finalize_grow_attempt(due.user_id, due.id, true);
  end loop;
  return (
    with eligible as (
      select a.cycle_id, a.user_id, a.phase, a.result, a.correct_count, a.question_count
      from public.cycles c join public.attempts a on a.cycle_id = c.id
      where c.report_month = p_month and c.subject = p_subject and a.finished_at is not null
        and jsonb_path_exists(a.result, '$[*] ? (@.status == "correct" || @.status == "wrong")')
    ), members as (
      select a.result as awal_result, b.result as akhir_result,
        a.correct_count as awal_correct, b.correct_count as akhir_correct,
        a.question_count as awal_total, b.question_count as akhir_total
      from public.cycle_members m
      left join eligible a on a.cycle_id = m.cycle_id and a.user_id = m.user_id and a.phase = 'awal'
      left join eligible b on b.cycle_id = m.cycle_id and b.user_id = m.user_id and b.phase = 'akhir'
      where m.report_month = p_month and m.subject = p_subject
    ), paired as (
      select * from members where awal_result is not null and akhir_result is not null
    ), topics as (
      select q.awal->>'topic' as topic,
        count(*) filter (where q.awal->>'status' = 'correct') as awal_correct,
        count(*) filter (where q.akhir->>'status' = 'correct') as akhir_correct,
        count(*) as total
      from paired
      cross join lateral rows from (jsonb_array_elements(awal_result), jsonb_array_elements(akhir_result)) as q(awal, akhir)
      group by q.awal->>'topic'
    )
    select jsonb_build_object(
      'paired', count(*) filter (where awal_result is not null and akhir_result is not null),
      'awal_only', count(*) filter (where awal_result is not null and akhir_result is null),
      'akhir_only', count(*) filter (where awal_result is null and akhir_result is not null),
      'neither', count(*) filter (where awal_result is null and akhir_result is null),
      'awal', (select avg(100.0 * awal_correct / awal_total) from paired),
      'akhir', (select avg(100.0 * akhir_correct / akhir_total) from paired),
      'topics', (select coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object(
        'awal', 100.0 * t.awal_correct / t.total, 'akhir', 100.0 * t.akhir_correct / t.total
      ) order by t.topic), '[]'::jsonb) from topics t)
    ) from members
  );
end;
$$;

revoke all on function public.save_grow_cycle(uuid, text, date, text, text, timestamptz, timestamptz, timestamptz, timestamptz, boolean),
  public.add_grow_cycle_student(uuid, text), public.start_grow_cycle_attempt(uuid, uuid, text),
  public.student_grow_cycles(uuid), public.grow_cycle_progress(date, text)
  from public, anon, authenticated;
grant execute on function public.save_grow_cycle(uuid, text, date, text, text, timestamptz, timestamptz, timestamptz, timestamptz, boolean),
  public.add_grow_cycle_student(uuid, text), public.start_grow_cycle_attempt(uuid, uuid, text),
  public.student_grow_cycles(uuid), public.grow_cycle_progress(date, text)
  to service_role;
