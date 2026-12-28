-- Daily flow: one link per tutor, editing or cancelling a whole series, and knowing which invoices went out.

-- A tutor used to need a new link for every lesson. Those links end here instead of growing to all lessons:
-- they were sent for one lesson, and survived a changed phone number or a tutor leaving.
delete from public.share_links where lesson_id is not null;
alter table public.share_links add column tutor_id uuid references public.tutors(id) on delete cascade;
alter table public.share_links drop column lesson_id;
alter table public.share_links add check (num_nonnulls(tutor_id, learner_id) = 1);
create index share_links_tutor on public.share_links (tutor_id) where revoked_at is null;

create index lessons_series on public.lessons (series_id, starts_at) where series_id is not null;
create index lessons_payroll on public.lessons (payroll_id) where payroll_id is not null;

-- Set when an admin opens the WhatsApp message, so nobody has to remember who was already told.
alter table public.invoices add column sent_at timestamptz;
grant update (sent_at) on public.invoices to service_role;

create function public.revoke_tutor_links(p_tutor uuid)
returns void language sql security definer set search_path = '' as $$
  update public.share_links set revoked_at = now() where tutor_id = p_tutor and revoked_at is null;
$$;

create function public.tutor_link_expiry(p_tutor uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(expires_at) from public.share_links
  where tutor_id = p_tutor and revoked_at is null and expires_at > now();
$$;

-- Same rule as for parents: a new number is a new recipient. A tutor who left loses access too.
create function public._revoke_old_tutor()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.revoke_tutor_links(new.id);
  return null;
end;
$$;
create trigger tutors_revoke_old_links after update of phone, active on public.tutors
  for each row when (old.phone is distinct from new.phone or (old.active and not new.active))
  execute function public._revoke_old_tutor();

-- A parent link replaces the previous one. Tutor links add up, so a reminder never breaks the link a tutor saved.
drop function public.create_share_link(text, uuid, uuid);
create function public.create_share_link(p_hash text, p_tutor uuid, p_learner uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  expiry timestamptz := now() + interval '90 days';
begin
  if p_tutor is not null then
    perform 1 from public.tutors where id = p_tutor and active for update;
  else
    perform 1 from public.learners where id = p_learner for update;
  end if;
  if not found then raise exception 'Link target unavailable' using errcode = 'P0002'; end if;
  if p_learner is not null then
    if not exists (select 1 from public.learner_recaps r where r.learner_id = p_learner) then
      raise exception 'Recap not approved' using errcode = '22023';
    end if;
    perform public.revoke_learner_link(p_learner);
  end if;
  insert into public.share_links (token_hash, tutor_id, learner_id, expires_at)
    values (p_hash, p_tutor, p_learner, expiry);
  return expiry;
end;
$$;

-- Topics to work on from the latest tryout, never the score.
create function public._focus_topics(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_path_query_array(public._review_topics(a.result, 3), '$[*].topic')
    from public.attempts a where a.user_id = p_user and a.finished_at is not null
    order by a.finished_at desc, a.id limit 1), '[]'::jsonb);
$$;

drop function public.read_tutor_link(text);
create function public.read_tutor_link(p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', t.name,
    'waiting', (select coalesce(jsonb_agg(to_jsonb(w) order by w.starts_at), '[]'::jsonb) from (
      select s.id, s.subject, s.starts_at, s.ends_at,
        (select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'focus', public._focus_topics(l.user_id)) order by l.name)
          from public.lesson_learners x join public.learners l on l.id = x.learner_id where x.lesson_id = s.id) as learners
      from public.lessons s where s.tutor_id = t.id and s.status = 'scheduled' and s.starts_at <= now()
      order by s.starts_at limit 30) w),
    'upcoming', (select coalesce(jsonb_agg(to_jsonb(u) order by u.starts_at), '[]'::jsonb) from (
      select s.id, s.subject, s.starts_at, s.ends_at, s.place, s.meeting_url,
        (select jsonb_agg(l.name order by l.name)
          from public.lesson_learners x join public.learners l on l.id = x.learner_id where x.lesson_id = s.id) as learners
      from public.lessons s where s.tutor_id = t.id and s.status = 'scheduled'
        and s.starts_at > now() and s.starts_at < now() + interval '14 days'
      order by s.starts_at limit 30) u),
    'sent', (select coalesce(jsonb_agg(to_jsonb(d) order by d.starts_at desc), '[]'::jsonb) from (
      select s.id, s.subject, s.starts_at, s.topic
      from public.lessons s where s.tutor_id = t.id and s.status = 'done' and s.starts_at > now() - interval '14 days'
      order by s.starts_at desc limit 5) d))
  from public.share_links k join public.tutors t on t.id = k.tutor_id
  where k.token_hash = p_hash and k.revoked_at is null and k.expires_at > now();
$$;

drop function public.report_with_link(text, text, jsonb);
create function public.report_with_link(p_hash text, p_lesson uuid, p_topic text, p_rows jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- The row lock keeps the lesson with this tutor until the report is in.
  perform 1 from public.share_links k join public.lessons s on s.tutor_id = k.tutor_id
    where k.token_hash = p_hash and k.revoked_at is null and k.expires_at > now() and s.id = p_lesson
    for update of s;
  if not found then raise exception 'Link unavailable' using errcode = 'P0002'; end if;
  perform public.report_lesson(p_lesson, p_topic, p_rows, 'link');
end;
$$;

-- As in 012, without retiring a per-lesson link: attendance, quota, invoice and tutor fee commit together or not at all.
create or replace function public.report_lesson(p_lesson uuid, p_topic text, p_rows jsonb, p_via text)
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
end;
$$;

-- Changes one lesson, or it and every later open lesson of its series by the same amount of time. All or nothing.
drop function public.move_lesson(uuid, uuid, timestamptz, integer);
create function public.update_lesson(
  p_lesson uuid, p_tutor uuid, p_learners uuid[], p_subject text, p_mode text, p_place text, p_url text,
  p_starts timestamptz, p_minutes integer, p_following boolean
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  target public.lessons%rowtype;
  targets uuid[];
  shift interval;
  s record;
begin
  if p_starts is null or (p_minutes between 15 and 480) is not true then
    raise exception 'Invalid lesson time' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(719459, 3);
  select * into target from public.lessons where id = p_lesson and status = 'scheduled' for update;
  if not found then raise exception 'Lesson closed' using errcode = '22023'; end if;
  -- A learner who has since left may stay in a class, but not join one.
  if (cardinality(p_learners) between 1 and 30) is not true
    or (select count(distinct x) from unnest(p_learners) as x) <> cardinality(p_learners)
    or (select count(*) from public.learners l where l.id = any(p_learners) and (l.active or exists (
      select 1 from public.lesson_learners x where x.lesson_id = p_lesson and x.learner_id = l.id))) <> cardinality(p_learners) then
    raise exception 'Invalid learners' using errcode = '22023';
  end if;
  shift := make_interval(secs => extract(epoch from p_starts - target.starts_at)::double precision);
  select array_agg(x.id) into targets from (
    select l.id from public.lessons l
    where l.id = p_lesson or (p_following and l.series_id = target.series_id and l.status = 'scheduled' and l.starts_at > target.starts_at)
    order by l.id for update
  ) x;
  -- Out of the calendar while they move, so a series never clashes with its own old times.
  update public.lessons set status = 'cancelled' where id = any(targets);
  for s in select l.id, l.starts_at + shift as opens from public.lessons l where l.id = any(targets) order by l.starts_at loop
    perform public._check_slot(s.id, p_tutor, p_learners, s.opens, s.opens + make_interval(mins => p_minutes));
    update public.lessons set status = 'scheduled', tutor_id = p_tutor, subject = btrim(p_subject), mode = p_mode,
      place = btrim(p_place), meeting_url = p_url, starts_at = s.opens, ends_at = s.opens + make_interval(mins => p_minutes)
    where id = s.id;
    delete from public.lesson_learners where lesson_id = s.id and learner_id <> all(p_learners);
    insert into public.lesson_learners (lesson_id, learner_id) select s.id, x from unnest(p_learners) as x on conflict do nothing;
  end loop;
  return cardinality(targets);
end;
$$;

drop function public.cancel_lesson(uuid);
create function public.cancel_lesson(p_lesson uuid, p_following boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  target public.lessons%rowtype;
  cancelled integer;
begin
  perform pg_advisory_xact_lock(719459, 3);
  select * into target from public.lessons where id = p_lesson and status = 'scheduled' for update;
  if not found then raise exception 'Lesson closed' using errcode = '22023'; end if;
  update public.lessons l set status = 'cancelled'
  where l.status = 'scheduled' and (l.id = p_lesson
    or (p_following and l.series_id = target.series_id and l.starts_at > target.starts_at));
  get diagnostics cancelled = row_count;
  return cancelled;
end;
$$;

-- What a linked student sees next to their tryouts. Null for a student without lessons at Grow.
create function public.student_lessons(p_user uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_agg(to_jsonb(u) order by u.starts_at) from (
    select s.id, s.subject, t.name as tutor, s.starts_at, s.ends_at, s.place, s.meeting_url
    from public.lesson_learners x join public.lessons s on s.id = x.lesson_id join public.tutors t on t.id = s.tutor_id
    where x.learner_id = l.id and s.status = 'scheduled' and s.ends_at > now()
    order by s.starts_at limit 5) u), '[]'::jsonb)
  from public.learners l where l.user_id = p_user and l.active;
$$;

revoke all on function public._revoke_old_tutor(), public._focus_topics(uuid)
  from public, anon, authenticated, service_role;

do $$
declare
  fn regprocedure;
begin
  foreach fn in array array[
    'public.revoke_tutor_links(uuid)', 'public.tutor_link_expiry(uuid)', 'public.create_share_link(text,uuid,uuid)',
    'public.read_tutor_link(text)', 'public.report_with_link(text,uuid,text,jsonb)', 'public.student_lessons(uuid)',
    'public.update_lesson(uuid,uuid,uuid[],text,text,text,text,timestamptz,integer,boolean)', 'public.cancel_lesson(uuid,boolean)'
  ]::regprocedure[] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;

-- Fetching thirty recent reports by key beats scanning every lesson once per learner.
alter function public._recap_draft(uuid) set random_page_cost = 1.1;
