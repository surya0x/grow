-- Tutoring operations: classes, reports, package quota, invoices, cash and tutor pay.
-- Money is whole rupiah. Calendar days and months are WIB.

create table public.tutors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> '' and length(name) <= 120),
  subjects text not null default '' check (length(subjects) <= 200),
  phone text check (phone ~ '^62[0-9]{8,13}$'),
  session_fee integer not null check (session_fee between 0 and 100000000),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- No row for any day means the tutor is available all week.
create table public.tutor_hours (
  tutor_id uuid not null references public.tutors(id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  opens time not null,
  closes time not null check (closes > opens),
  primary key (tutor_id, weekday)
);

create table public.learners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null check (btrim(name) <> '' and length(name) <= 120),
  level text not null default '' check (length(level) <= 60),
  guardian_name text not null default '' check (length(guardian_name) <= 120),
  guardian_phone text check (guardian_phone ~ '^62[0-9]{8,13}$'),
  package_sessions integer not null check (package_sessions between 1 and 100),
  package_price integer not null check (package_price between 0 and 100000000),
  bill_at text not null check (bill_at in ('start', 'end')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- One purchased package. Used sessions are counted from attendance, never stored.
create table public.learner_terms (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.learners(id),
  number integer not null check (number > 0),
  sessions integer not null check (sessions > 0),
  price integer not null check (price >= 0),
  bill_at text not null check (bill_at in ('start', 'end')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (learner_id, number)
);
create unique index learner_terms_open on public.learner_terms (learner_id) where closed_at is null;

create table public.payrolls (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.tutors(id),
  month date not null check (extract(day from month) = 1),
  lessons integer not null check (lessons > 0),
  amount integer not null check (amount >= 0),
  paid_on date not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  voided_at timestamptz
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  series_id uuid,
  tutor_id uuid not null references public.tutors(id),
  subject text not null check (btrim(subject) <> '' and length(subject) <= 80),
  mode text not null check (mode in ('offline', 'online')),
  place text not null default '' check (length(place) <= 200),
  meeting_url text check (meeting_url ~ '^https://[^[:space:]]+$' and length(meeting_url) <= 500),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at and ends_at <= starts_at + interval '8 hours'),
  status text not null default 'scheduled' check (status in ('scheduled', 'done', 'cancelled')),
  topic text check (length(topic) <= 500),
  reported_at timestamptz,
  reported_via text check (reported_via in ('link', 'admin')),
  tutor_fee integer check (tutor_fee >= 0),
  payroll_id uuid references public.payrolls(id),
  created_at timestamptz not null default now(),
  check ((status = 'done') = (reported_at is not null)
    and (status = 'done') = (reported_via is not null)
    and (status = 'done') = (tutor_fee is not null)
    and (payroll_id is null or status = 'done'))
);
create index lessons_calendar on public.lessons (starts_at);
create index lessons_tutor on public.lessons (tutor_id, starts_at);
create index lessons_unpaid on public.lessons (tutor_id) where status = 'done' and payroll_id is null;

create table public.lesson_learners (
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  learner_id uuid not null references public.learners(id),
  attendance text check (attendance in ('present', 'excused', 'absent')),
  term_id uuid references public.learner_terms(id),
  good text not null default '' check (length(good) <= 1000),
  practice text not null default '' check (length(practice) <= 1000),
  homework text not null default '' check (length(homework) <= 1000),
  primary key (lesson_id, learner_id),
  -- An excused absence is free; present and unexcused both use the package.
  check ((term_id is not null) = coalesce(attendance in ('present', 'absent'), false))
);
create index lesson_learners_learner on public.lesson_learners (learner_id);
create index lesson_learners_term on public.lesson_learners (term_id) where term_id is not null;

create sequence public.invoice_numbers;
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  learner_id uuid not null references public.learners(id),
  term_id uuid not null unique references public.learner_terms(id),
  amount integer not null check (amount > 0),
  issued_on date not null,
  due_on date not null check (due_on >= issued_on),
  paid_on date,
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  check (paid_on is null or voided_at is null)
);
create index invoices_learner on public.invoices (learner_id);
create index invoices_unpaid on public.invoices (due_on) where paid_on is null and voided_at is null;

-- Entries are voided, never edited or deleted, so the history always adds up.
create table public.cash_entries (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('in', 'out')),
  amount integer not null check (amount > 0),
  category text not null check (btrim(category) <> '' and length(category) <= 60),
  note text not null default '' check (length(note) <= 300),
  happened_on date not null,
  invoice_id uuid references public.invoices(id),
  payroll_id uuid references public.payrolls(id),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references auth.users(id) on delete set null,
  check (num_nonnulls(invoice_id, payroll_id) <= 1)
);
create unique index cash_entries_invoice on public.cash_entries (invoice_id) where voided_at is null;
create unique index cash_entries_payroll on public.cash_entries (payroll_id) where voided_at is null;
create index cash_entries_day on public.cash_entries (happened_on desc);

-- Links let a tutor report one lesson, or a parent read one child's recap, without an account.
-- Only the SHA-256 of the token is stored: a database leak does not leak working links.
create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  lesson_id uuid references public.lessons(id) on delete cascade,
  learner_id uuid references public.learners(id) on delete cascade,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(lesson_id, learner_id) = 1)
);
create unique index share_links_lesson on public.share_links (lesson_id) where revoked_at is null;
create unique index share_links_learner on public.share_links (learner_id) where revoked_at is null;

create table public.center_settings (
  id boolean primary key default true check (id),
  payment_info text not null default '' check (length(payment_info) <= 500)
);
insert into public.center_settings default values;

create view public.learner_overview with (security_invoker = true) as
select l.id, l.name, l.level, l.guardian_name, l.guardian_phone, l.active,
  t.id as term_id, t.number as term_number, t.sessions, t.price,
  (select count(*)::int from public.lesson_learners x where x.term_id = t.id) as used,
  (select count(*)::int from public.invoices i
    where i.learner_id = l.id and i.paid_on is null and i.voided_at is null) as unpaid
from public.learners l
left join public.learner_terms t on t.learner_id = l.id and t.closed_at is null;

alter table public.tutors enable row level security;
alter table public.tutor_hours enable row level security;
alter table public.learners enable row level security;
alter table public.learner_terms enable row level security;
alter table public.payrolls enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_learners enable row level security;
alter table public.invoices enable row level security;
alter table public.cash_entries enable row level security;
alter table public.share_links enable row level security;
alter table public.center_settings enable row level security;

revoke all on public.tutors, public.tutor_hours, public.learners, public.learner_terms, public.payrolls,
  public.lessons, public.lesson_learners, public.invoices, public.cash_entries, public.share_links,
  public.center_settings, public.learner_overview from public, anon, authenticated, service_role;
revoke all on sequence public.invoice_numbers from public, anon, authenticated, service_role;
-- share_links stays unreadable even to the server; the functions below are the only way in.
grant select on public.tutors, public.tutor_hours, public.learners, public.learner_terms, public.payrolls,
  public.lessons, public.lesson_learners, public.invoices, public.cash_entries,
  public.center_settings, public.learner_overview to service_role;
grant update (payment_info) on public.center_settings to service_role;
grant insert (direction, amount, category, note, happened_on, created_by) on public.cash_entries to service_role;

create function public._wib_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Jakarta')::date;
$$;

create function public._issue_invoice(p_term uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.invoices (number, learner_id, term_id, amount, issued_on, due_on)
  select 'INV-' || to_char(public._wib_today(), 'YYMM') || '-' || lpad(nextval('public.invoice_numbers')::text, 4, '0'),
    t.learner_id, t.id, t.price, public._wib_today(), public._wib_today() + 7
  from public.learner_terms t
  where t.id = p_term and t.price > 0;
$$;

-- Callers hold the learner row lock.
create function public._open_term(p_learner uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  term public.learner_terms%rowtype;
begin
  insert into public.learner_terms (learner_id, number, sessions, price, bill_at)
  select l.id, 1 + coalesce((select max(t.number) from public.learner_terms t where t.learner_id = l.id), 0),
    l.package_sessions, l.package_price, l.bill_at
  from public.learners l where l.id = p_learner
  returning * into term;
  if term.bill_at = 'start' then perform public._issue_invoice(term.id); end if;
end;
$$;

create function public.save_tutor(
  p_id uuid, p_name text, p_subjects text, p_phone text, p_fee integer, p_active boolean, p_hours jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if p_id is null then
    insert into public.tutors (name, subjects, phone, session_fee, active)
      values (btrim(p_name), btrim(p_subjects), p_phone, p_fee, p_active) returning id into p_id;
  else
    update public.tutors set name = btrim(p_name), subjects = btrim(p_subjects), phone = p_phone,
      session_fee = p_fee, active = p_active where id = p_id;
    if not found then raise exception 'Tutor unavailable' using errcode = 'P0002'; end if;
    delete from public.tutor_hours where tutor_id = p_id;
  end if;
  insert into public.tutor_hours (tutor_id, weekday, opens, closes)
    select p_id, h.weekday, h.opens, h.closes
    from jsonb_to_recordset(p_hours) as h(weekday smallint, opens time, closes time);
  return p_id;
end;
$$;

create function public.save_learner(
  p_id uuid, p_user uuid, p_name text, p_level text, p_guardian_name text, p_guardian_phone text,
  p_sessions integer, p_price integer, p_bill_at text, p_active boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if p_id is null then
    insert into public.learners (user_id, name, level, guardian_name, guardian_phone,
      package_sessions, package_price, bill_at, active)
    values (p_user, btrim(p_name), btrim(p_level), btrim(p_guardian_name), p_guardian_phone,
      p_sessions, p_price, p_bill_at, p_active) returning id into p_id;
  else
    update public.learners set user_id = p_user, name = btrim(p_name), level = btrim(p_level),
      guardian_name = btrim(p_guardian_name), guardian_phone = p_guardian_phone,
      package_sessions = p_sessions, package_price = p_price, bill_at = p_bill_at, active = p_active
    where id = p_id;
    if not found then raise exception 'Learner unavailable' using errcode = 'P0002'; end if;
    -- A package nobody has used or billed yet follows the new terms. Anything later keeps what was agreed.
    delete from public.learner_terms t where t.learner_id = p_id and t.closed_at is null
      and not exists (select 1 from public.lesson_learners x where x.term_id = t.id)
      and not exists (select 1 from public.invoices i where i.term_id = t.id);
  end if;
  if p_active and not exists (
    select 1 from public.learner_terms t where t.learner_id = p_id and t.closed_at is null
  ) then
    perform public._open_term(p_id);
  end if;
  return p_id;
end;
$$;

-- Callers hold the scheduling lock, so nothing can take the slot between this check and the write.
create function public._check_slot(p_lesson uuid, p_tutor uuid, p_learners uuid[], p_starts timestamptz, p_ends timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare
  local_start timestamp := p_starts at time zone 'Asia/Jakarta';
  local_end timestamp := p_ends at time zone 'Asia/Jakarta';
  label text := to_char(local_start, 'DD/MM/YYYY HH24:MI');
  busy text;
begin
  if not exists (select 1 from public.tutors t where t.id = p_tutor and t.active) then
    raise exception 'Tutor unavailable' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.tutor_hours h where h.tutor_id = p_tutor) and not exists (
    select 1 from public.tutor_hours h
    where h.tutor_id = p_tutor and h.weekday = extract(isodow from local_start)
      and local_end::date = local_start::date
      and h.opens <= local_start::time and h.closes >= local_end::time
  ) then
    raise exception 'Outside tutor hours' using errcode = '22023', detail = label;
  end if;
  if exists (
    select 1 from public.lessons s
    where s.tutor_id = p_tutor and s.status <> 'cancelled' and s.id is distinct from p_lesson
      and s.starts_at < p_ends and s.ends_at > p_starts
  ) then
    raise exception 'Tutor busy' using errcode = '22023', detail = label;
  end if;
  select l.name into busy
  from public.lesson_learners x
  join public.lessons s on s.id = x.lesson_id
  join public.learners l on l.id = x.learner_id
  where x.learner_id = any(p_learners) and s.status <> 'cancelled' and s.id is distinct from p_lesson
    and s.starts_at < p_ends and s.ends_at > p_starts
  order by l.name limit 1;
  if found then
    raise exception 'Learner busy' using errcode = '22023', detail = busy || ', ' || label;
  end if;
end;
$$;

create function public.schedule_lessons(
  p_tutor uuid, p_learners uuid[], p_subject text, p_mode text, p_place text, p_url text,
  p_starts timestamptz, p_minutes integer, p_weeks integer
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  series uuid := case when p_weeks > 1 then gen_random_uuid() end;
  first_lesson uuid;
  lesson uuid;
  opens timestamptz;
begin
  if p_starts is null or (p_minutes between 15 and 480) is not true or (p_weeks between 1 and 26) is not true then
    raise exception 'Invalid lesson time' using errcode = '22023';
  end if;
  if (cardinality(p_learners) between 1 and 30) is not true
    or (select count(distinct x) from unnest(p_learners) as x) <> cardinality(p_learners)
    or (select count(*) from public.learners l where l.id = any(p_learners) and l.active) <> cardinality(p_learners) then
    raise exception 'Invalid learners' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(719459, 3);
  for week in 0 .. p_weeks - 1 loop
    opens := p_starts + make_interval(days => 7 * week);
    perform public._check_slot(null, p_tutor, p_learners, opens, opens + make_interval(mins => p_minutes));
    insert into public.lessons (series_id, tutor_id, subject, mode, place, meeting_url, starts_at, ends_at)
      values (series, p_tutor, btrim(p_subject), p_mode, btrim(p_place), p_url, opens, opens + make_interval(mins => p_minutes))
      returning id into lesson;
    insert into public.lesson_learners (lesson_id, learner_id) select lesson, x from unnest(p_learners) as x;
    first_lesson := coalesce(first_lesson, lesson);
  end loop;
  return first_lesson;
end;
$$;

create function public.move_lesson(p_lesson uuid, p_tutor uuid, p_starts timestamptz, p_minutes integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  ends timestamptz := p_starts + make_interval(mins => p_minutes);
begin
  if p_starts is null or (p_minutes between 15 and 480) is not true then
    raise exception 'Invalid lesson time' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(719459, 3);
  perform 1 from public.lessons where id = p_lesson and status = 'scheduled' for update;
  if not found then raise exception 'Lesson closed' using errcode = '22023'; end if;
  perform public._check_slot(p_lesson, p_tutor,
    array(select x.learner_id from public.lesson_learners x where x.lesson_id = p_lesson), p_starts, ends);
  update public.lessons set tutor_id = p_tutor, starts_at = p_starts, ends_at = ends where id = p_lesson;
  -- The old link may be in another tutor's chat.
  update public.share_links set revoked_at = now() where lesson_id = p_lesson and revoked_at is null;
end;
$$;

create function public.cancel_lesson(p_lesson uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.lessons set status = 'cancelled' where id = p_lesson and status = 'scheduled';
  if not found then raise exception 'Lesson closed' using errcode = '22023'; end if;
  update public.share_links set revoked_at = now() where lesson_id = p_lesson and revoked_at is null;
end;
$$;

-- Attendance, quota, invoice and tutor fee commit together or not at all.
create function public.report_lesson(p_lesson uuid, p_topic text, p_rows jsonb, p_via text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s public.lessons%rowtype;
  entry record;
  term public.learner_terms%rowtype;
  learner_active boolean;
  counted integer := 0;
begin
  select * into s from public.lessons where id = p_lesson for update;
  if not found or s.status <> 'scheduled' then raise exception 'Lesson closed' using errcode = '22023'; end if;
  if s.starts_at > clock_timestamp() then raise exception 'Lesson not started' using errcode = '22023'; end if;
  if coalesce(btrim(p_topic), '') = '' or jsonb_typeof(p_rows) is distinct from 'array'
    or (select array_agg(x.learner_id order by x.learner_id) from public.lesson_learners x where x.lesson_id = p_lesson)
      is distinct from
      (select array_agg(r.learner order by r.learner) from jsonb_to_recordset(p_rows) as r(learner uuid))
    or exists (
      select 1 from jsonb_to_recordset(p_rows) as r(attendance text)
      where (r.attendance in ('present', 'excused', 'absent')) is not true
    ) then
    raise exception 'Invalid report' using errcode = '22023';
  end if;

  -- Fixed order, so two group reports sharing students cannot deadlock.
  for entry in select * from jsonb_to_recordset(p_rows)
    as r(learner uuid, attendance text, good text, practice text, homework text) order by learner
  loop
    term := null;
    if entry.attendance in ('present', 'absent') then
      counted := counted + 1;
      select l.active into learner_active from public.learners l where l.id = entry.learner for update;
      select * into term from public.learner_terms t where t.learner_id = entry.learner and t.closed_at is null;
      if not found then
        perform public._open_term(entry.learner);
        select * into strict term from public.learner_terms t where t.learner_id = entry.learner and t.closed_at is null;
      end if;
    end if;
    update public.lesson_learners set attendance = entry.attendance, term_id = term.id,
      good = coalesce(btrim(entry.good), ''), practice = coalesce(btrim(entry.practice), ''),
      homework = coalesce(btrim(entry.homework), '')
    where lesson_id = p_lesson and learner_id = entry.learner;

    if term.id is not null and (select count(*) from public.lesson_learners x where x.term_id = term.id) >= term.sessions then
      update public.learner_terms set closed_at = now() where id = term.id;
      if term.bill_at = 'end' then perform public._issue_invoice(term.id); end if;
      if learner_active then perform public._open_term(entry.learner); end if;
    end if;
  end loop;

  update public.lessons set status = 'done', topic = btrim(p_topic), reported_at = clock_timestamp(), reported_via = p_via,
    -- Everyone excused means nothing was taught.
    tutor_fee = case when counted > 0 then (select t.session_fee from public.tutors t where t.id = s.tutor_id) else 0 end
  where id = p_lesson;
  update public.share_links set revoked_at = now() where lesson_id = p_lesson and revoked_at is null;
end;
$$;

-- Wording can always be corrected. Attendance cannot: it already moved quota and money.
create function public.edit_lesson_report(p_lesson uuid, p_topic text, p_rows jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(btrim(p_topic), '') = '' then raise exception 'Invalid report' using errcode = '22023'; end if;
  update public.lessons set topic = btrim(p_topic) where id = p_lesson and status = 'done';
  if not found then raise exception 'Lesson closed' using errcode = '22023'; end if;
  update public.lesson_learners x set good = coalesce(btrim(r.good), ''), practice = coalesce(btrim(r.practice), ''),
    homework = coalesce(btrim(r.homework), '')
  from jsonb_to_recordset(p_rows) as r(learner uuid, good text, practice text, homework text)
  where x.lesson_id = p_lesson and x.learner_id = r.learner;
end;
$$;

create function public.reopen_lesson(p_lesson uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.lessons where id = p_lesson and status = 'done' for update;
  if not found then raise exception 'Lesson closed' using errcode = '22023'; end if;
  perform 1 from public.learners l
    where l.id in (select x.learner_id from public.lesson_learners x where x.lesson_id = p_lesson) order by l.id for update;
  if exists (select 1 from public.lessons where id = p_lesson and payroll_id is not null) or exists (
    select 1 from public.lesson_learners x join public.learner_terms t on t.id = x.term_id
    where x.lesson_id = p_lesson and t.closed_at is not null
  ) then
    raise exception 'Lesson settled' using errcode = '22023';
  end if;
  update public.lesson_learners set attendance = null, term_id = null where lesson_id = p_lesson;
  update public.lessons set status = 'scheduled', reported_at = null, reported_via = null, tutor_fee = null
    where id = p_lesson;
end;
$$;

create function public.create_share_link(p_hash text, p_lesson uuid, p_learner uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  expiry timestamptz;
begin
  if p_lesson is not null then
    select greatest(s.ends_at, now()) + interval '7 days' into expiry from public.lessons s
      where s.id = p_lesson and s.status = 'scheduled' for update;
  else
    select now() + interval '90 days' into expiry from public.learners l where l.id = p_learner for update;
  end if;
  if expiry is null then raise exception 'Link target unavailable' using errcode = 'P0002'; end if;
  update public.share_links set revoked_at = now()
    where revoked_at is null and (lesson_id = p_lesson or learner_id = p_learner);
  insert into public.share_links (token_hash, lesson_id, learner_id, expires_at)
    values (p_hash, p_lesson, p_learner, expiry);
  return expiry;
end;
$$;

create function public.revoke_learner_link(p_learner uuid)
returns void language sql security definer set search_path = '' as $$
  update public.share_links set revoked_at = now() where learner_id = p_learner and revoked_at is null;
$$;

create function public.learner_link_expiry(p_learner uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select expires_at from public.share_links
  where learner_id = p_learner and revoked_at is null and expires_at > now();
$$;

create function public.read_tutor_link(p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'subject', s.subject, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'tutor', t.name,
    'learners', (select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.name)
      from public.lesson_learners x join public.learners l on l.id = x.learner_id where x.lesson_id = s.id))
  from public.share_links k
  join public.lessons s on s.id = k.lesson_id
  join public.tutors t on t.id = s.tutor_id
  where k.token_hash = p_hash and k.revoked_at is null and k.expires_at > now() and s.status = 'scheduled';
$$;

create function public.report_with_link(p_hash text, p_topic text, p_rows jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  lesson uuid;
begin
  select lesson_id into lesson from public.share_links
    where token_hash = p_hash and revoked_at is null and expires_at > now() and lesson_id is not null;
  if not found then raise exception 'Link unavailable' using errcode = 'P0002'; end if;
  perform public.report_lesson(lesson, p_topic, p_rows, 'link');
end;
$$;

-- One child only: no classmates, phone numbers or amounts.
create function public.read_parent_link(p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', l.name, 'level', l.level, 'sessions', o.sessions, 'used', o.used,
    'upcoming', (select coalesce(jsonb_agg(to_jsonb(u) order by u.starts_at), '[]'::jsonb) from (
      select s.subject, t.name as tutor, s.starts_at, s.ends_at, s.mode, s.place, s.meeting_url
      from public.lesson_learners x join public.lessons s on s.id = x.lesson_id join public.tutors t on t.id = s.tutor_id
      where x.learner_id = l.id and s.status = 'scheduled' and s.ends_at > now()
      order by s.starts_at limit 8) u),
    'reports', (select coalesce(jsonb_agg(to_jsonb(r) order by r.starts_at desc), '[]'::jsonb) from (
      select s.subject, t.name as tutor, s.starts_at, x.attendance, s.topic, x.good, x.practice, x.homework
      from public.lesson_learners x join public.lessons s on s.id = x.lesson_id join public.tutors t on t.id = s.tutor_id
      where x.learner_id = l.id and s.status = 'done'
      order by s.starts_at desc limit 30) r))
  from public.share_links k
  join public.learners l on l.id = k.learner_id
  join public.learner_overview o on o.id = l.id
  where k.token_hash = p_hash and k.revoked_at is null and k.expires_at > now();
$$;

create function public.pay_invoice(p_invoice uuid, p_on date, p_admin uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  i public.invoices%rowtype;
begin
  select * into i from public.invoices where id = p_invoice for update;
  if not found or i.paid_on is not null or i.voided_at is not null then
    raise exception 'Invoice closed' using errcode = '22023';
  end if;
  if p_on is null or p_on > public._wib_today() then raise exception 'Invalid date' using errcode = '22023'; end if;
  update public.invoices set paid_on = p_on where id = p_invoice;
  insert into public.cash_entries (direction, amount, category, note, happened_on, invoice_id, created_by)
    select 'in', i.amount, 'Biaya les', i.number || ' · ' || l.name, p_on, i.id, p_admin
    from public.learners l where l.id = i.learner_id;
end;
$$;

create function public.void_invoice(p_invoice uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.invoices set voided_at = now() where id = p_invoice and paid_on is null and voided_at is null;
  if not found then raise exception 'Invoice closed' using errcode = '22023'; end if;
end;
$$;

create function public.payroll_due(p_month date)
returns table (tutor_id uuid, name text, phone text, lessons integer, amount integer)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.phone, count(*)::int, sum(s.tutor_fee)::int
  from public.lessons s join public.tutors t on t.id = s.tutor_id
  where s.status = 'done' and s.payroll_id is null
    and s.starts_at >= p_month::timestamp at time zone 'Asia/Jakarta'
    and s.starts_at < (p_month + interval '1 month') at time zone 'Asia/Jakarta'
  group by t.id order by t.name;
$$;

-- p_expected is the amount the admin saw, so a report filed meanwhile cannot change what gets paid.
create function public.pay_tutor(p_tutor uuid, p_month date, p_expected integer, p_on date, p_admin uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  due uuid[];
  total integer;
  payroll uuid;
begin
  if p_on is null or p_on > public._wib_today() then raise exception 'Invalid date' using errcode = '22023'; end if;
  select array_agg(x.id), sum(x.tutor_fee)::int into due, total from (
    select s.id, s.tutor_fee from public.lessons s
    where s.tutor_id = p_tutor and s.status = 'done' and s.payroll_id is null
      and s.starts_at >= p_month::timestamp at time zone 'Asia/Jakarta'
      and s.starts_at < (p_month + interval '1 month') at time zone 'Asia/Jakarta'
    order by s.id for update
  ) x;
  if due is null or total is distinct from p_expected then
    raise exception 'Payroll changed' using errcode = '22023';
  end if;
  insert into public.payrolls (tutor_id, month, lessons, amount, paid_on, created_by)
    values (p_tutor, p_month, cardinality(due), total, p_on, p_admin) returning id into payroll;
  update public.lessons set payroll_id = payroll where id = any(due);
  if total > 0 then
    insert into public.cash_entries (direction, amount, category, note, happened_on, payroll_id, created_by)
      select 'out', total, 'Honor tutor', t.name || ' · ' || cardinality(due) || ' sesi', p_on, payroll, p_admin
      from public.tutors t where t.id = p_tutor;
  end if;
end;
$$;

-- Undoing a payment reopens whatever it settled.
create function public.void_cash_entry(p_entry uuid, p_admin uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  e public.cash_entries%rowtype;
begin
  update public.cash_entries set voided_at = now(), voided_by = p_admin
    where id = p_entry and voided_at is null returning * into e;
  if not found then raise exception 'Entry closed' using errcode = '22023'; end if;
  update public.invoices set paid_on = null where id = e.invoice_id;
  update public.lessons set payroll_id = null where payroll_id = e.payroll_id;
  update public.payrolls set voided_at = now() where id = e.payroll_id;
end;
$$;

create function public.cash_months(p_month date)
returns table (month date, cash_in bigint, cash_out bigint)
language sql stable security definer set search_path = '' as $$
  select m::date,
    coalesce(sum(e.amount) filter (where e.direction = 'in'), 0),
    coalesce(sum(e.amount) filter (where e.direction = 'out'), 0)
  from generate_series(p_month - interval '5 months', p_month, interval '1 month') as m
  left join public.cash_entries e on e.voided_at is null
    and e.happened_on >= m::date and e.happened_on < (m + interval '1 month')::date
  group by m order by m;
$$;

revoke all on function public._wib_today(), public._issue_invoice(uuid), public._open_term(uuid),
  public._check_slot(uuid, uuid, uuid[], timestamptz, timestamptz)
  from public, anon, authenticated, service_role;

do $$
declare
  fn regprocedure;
begin
  foreach fn in array array[
    'public.save_tutor(uuid,text,text,text,integer,boolean,jsonb)',
    'public.save_learner(uuid,uuid,text,text,text,text,integer,integer,text,boolean)',
    'public.schedule_lessons(uuid,uuid[],text,text,text,text,timestamptz,integer,integer)',
    'public.move_lesson(uuid,uuid,timestamptz,integer)', 'public.cancel_lesson(uuid)',
    'public.report_lesson(uuid,text,jsonb,text)', 'public.edit_lesson_report(uuid,text,jsonb)', 'public.reopen_lesson(uuid)',
    'public.create_share_link(text,uuid,uuid)', 'public.revoke_learner_link(uuid)', 'public.learner_link_expiry(uuid)',
    'public.read_tutor_link(text)', 'public.report_with_link(text,text,jsonb)', 'public.read_parent_link(text)',
    'public.pay_invoice(uuid,date,uuid)', 'public.void_invoice(uuid)', 'public.payroll_due(date)',
    'public.pay_tutor(uuid,date,integer,date,uuid)', 'public.void_cash_entry(uuid,uuid)', 'public.cash_months(date)'
  ]::regprocedure[] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
