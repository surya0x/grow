-- One learner profile across lessons and tryouts, and parent recaps that an admin approves first.

alter table public.learners add column show_tryout boolean not null default true;

-- What parents may read: a copy of the reports and scores exactly as an admin approved them.
create table public.learner_recaps (
  learner_id uuid primary key references public.learners(id),
  content jsonb not null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz not null default now()
);
alter table public.learner_recaps enable row level security;
revoke all on public.learner_recaps from public, anon, authenticated, service_role;

create or replace view public.learner_overview with (security_invoker = true) as
select l.id, l.name, l.level, l.guardian_name, l.guardian_phone, l.active,
  t.id as term_id, t.number as term_number, t.sessions, t.price,
  (select count(*)::int from public.lesson_learners x where x.term_id = t.id) as used,
  (select count(*)::int from public.invoices i
    where i.learner_id = l.id and i.paid_on is null and i.voided_at is null) as unpaid,
  l.user_id
from public.learners l
left join public.learner_terms t on t.learner_id = l.id and t.closed_at is null;

-- Scores belong to the linked account. Unlinking it or hiding scores also cleans the approved copy.
create function public._drop_recap_scores()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.learner_recaps set content = jsonb_set(content, '{tryouts}', '[]') where learner_id = new.id;
  return null;
end;
$$;
create trigger learners_drop_recap_scores after update of user_id, show_tryout on public.learners
  for each row when (old.user_id is distinct from new.user_id or (old.show_tryout and not new.show_tryout))
  execute function public._drop_recap_scores();

-- A new number means a new recipient, so whoever holds the old link stops reading.
create function public._revoke_old_recipient()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.revoke_learner_link(new.id);
  return null;
end;
$$;
create trigger learners_revoke_old_recipient after update of guardian_phone on public.learners
  for each row when (old.guardian_phone is distinct from new.guardian_phone)
  execute function public._revoke_old_recipient();

drop function public.save_learner(uuid, uuid, text, text, text, text, integer, integer, text, boolean);
create function public.save_learner(
  p_id uuid, p_user uuid, p_name text, p_level text, p_guardian_name text, p_guardian_phone text,
  p_sessions integer, p_price integer, p_bill_at text, p_active boolean, p_show_tryout boolean default true
) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if p_id is null then
    insert into public.learners (user_id, name, level, guardian_name, guardian_phone,
      package_sessions, package_price, bill_at, active, show_tryout)
    values (p_user, btrim(p_name), btrim(p_level), btrim(p_guardian_name), p_guardian_phone,
      p_sessions, p_price, p_bill_at, p_active, p_show_tryout) returning id into p_id;
  else
    update public.learners set user_id = p_user, name = btrim(p_name), level = btrim(p_level),
      guardian_name = btrim(p_guardian_name), guardian_phone = p_guardian_phone,
      package_sessions = p_sessions, package_price = p_price, bill_at = p_bill_at, active = p_active,
      show_tryout = p_show_tryout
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

create function public.link_learner_account(p_learner uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.learners set user_id = p_user
  where id = p_learner and user_id is null
    and exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null and u.deleted_at is null)
    and not exists (select 1 from public.admin_users a where a.user_id = p_user);
  if not found then raise exception 'Account unavailable' using errcode = '22023'; end if;
end;
$$;

-- Topics with the largest share of wrong or blank answers, as in the student report. An empty attempt says nothing.
create function public._review_topics(p_result jsonb, p_limit integer)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('topic', t.topic, 'review', t.review, 'total', t.total)
    order by t.review::numeric / t.total desc, t.topic), '[]'::jsonb)
  from (
    select q->>'topic' as topic, count(*) filter (where q->>'status' <> 'correct') as review, count(*) as total
    from jsonb_array_elements(p_result) q
    where jsonb_path_exists(p_result, '$[*] ? (@.status != "empty")')
    group by 1
    having count(*) filter (where q->>'status' <> 'correct') > 0
    order by count(*) filter (where q->>'status' <> 'correct')::numeric / count(*) desc, 1
    limit p_limit
  ) t;
$$;

-- UTC keeps timestamps, and so the version of an unchanged draft, identical in every session.
create function public._recap_draft(p_learner uuid)
returns jsonb language sql stable security definer set search_path = '' set timezone = 'UTC' as $$
  select jsonb_build_object(
    'reports', (select coalesce(jsonb_agg(to_jsonb(r) order by r.starts_at desc, r.lesson), '[]'::jsonb) from (
      select s.id as lesson, s.subject, t.name as tutor, s.starts_at, x.attendance, s.topic, x.good, x.practice, x.homework
      from public.lesson_learners x join public.lessons s on s.id = x.lesson_id join public.tutors t on t.id = s.tutor_id
      where x.learner_id = l.id and s.status = 'done'
      order by s.starts_at desc, s.id limit 30) r),
    'tryouts', (select coalesce(jsonb_agg(to_jsonb(a) order by a.finished_at desc, a.attempt), '[]'::jsonb) from (
      select a.id as attempt, a.title, a.subject, a.phase, a.finished_at,
        round(100.0 * a.correct_count / nullif(a.question_count, 0))::int as score,
        jsonb_path_exists(a.result, '$[*] ? (@.status != "empty")') as answered,
        public._review_topics(a.result, 5) as topics
      from public.attempts a
      where l.show_tryout and a.user_id = l.user_id and a.finished_at is not null
      order by a.finished_at desc, a.id limit 10) a))
  from public.learners l where l.id = p_learner;
$$;

create function public.recap_state(p_learner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('draft', d.draft, 'version', md5(d.draft::text),
    'approved', r.content, 'approved_at', r.approved_at)
  from (select public._recap_draft(p_learner) as draft) d
  left join public.learner_recaps r on r.learner_id = p_learner
  where d.draft is not null;
$$;

-- p_version ties the approval to what the admin actually read.
create function public.approve_recap(p_learner uuid, p_version text, p_admin uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  draft jsonb;
begin
  perform 1 from public.learners where id = p_learner for update;
  if not found then raise exception 'Learner unavailable' using errcode = 'P0002'; end if;
  draft := public._recap_draft(p_learner);
  if md5(draft::text) is distinct from p_version then raise exception 'Recap changed' using errcode = '22023'; end if;
  insert into public.learner_recaps (learner_id, content, approved_by) values (p_learner, draft, p_admin)
  on conflict (learner_id) do update set content = excluded.content, approved_by = excluded.approved_by, approved_at = now();
end;
$$;

create function public.recaps_pending()
returns table (id uuid, name text, approved_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.id, l.name, r.approved_at
  from public.learners l left join public.learner_recaps r on r.learner_id = l.id
  where l.active
    and public._recap_draft(l.id) is distinct from coalesce(r.content, '{"reports": [], "tryouts": []}'::jsonb)
  order by l.name;
$$;

create or replace function public.create_share_link(p_hash text, p_lesson uuid, p_learner uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  expiry timestamptz;
begin
  if p_lesson is not null then
    select greatest(s.ends_at, now()) + interval '7 days' into expiry from public.lessons s
      where s.id = p_lesson and s.status = 'scheduled' for update;
  else
    select now() + interval '90 days' into expiry from public.learners l where l.id = p_learner for update;
    if found and not exists (select 1 from public.learner_recaps r where r.learner_id = p_learner) then
      raise exception 'Recap not approved' using errcode = '22023';
    end if;
  end if;
  if expiry is null then raise exception 'Link target unavailable' using errcode = 'P0002'; end if;
  update public.share_links set revoked_at = now()
    where revoked_at is null and (lesson_id = p_lesson or learner_id = p_learner);
  insert into public.share_links (token_hash, lesson_id, learner_id, expires_at)
    values (p_hash, p_lesson, p_learner, expiry);
  return expiry;
end;
$$;

-- Tutors see which topics to work on, never the score.
create or replace function public.read_tutor_link(p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'subject', s.subject, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'tutor', t.name,
    'learners', (select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name,
        'focus', coalesce((select jsonb_path_query_array(public._review_topics(a.result, 3), '$[*].topic')
          from public.attempts a where a.user_id = l.user_id and a.finished_at is not null
          order by a.finished_at desc, a.id limit 1), '[]'::jsonb)) order by l.name)
      from public.lesson_learners x join public.learners l on l.id = x.learner_id where x.lesson_id = s.id))
  from public.share_links k
  join public.lessons s on s.id = k.lesson_id
  join public.tutors t on t.id = s.tutor_id
  where k.token_hash = p_hash and k.revoked_at is null and k.expires_at > now() and s.status = 'scheduled';
$$;

-- Schedule and quota are live. Reports and scores are only ever the approved copy.
create or replace function public.read_parent_link(p_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', l.name, 'level', l.level, 'sessions', o.sessions, 'used', o.used,
    'upcoming', (select coalesce(jsonb_agg(to_jsonb(u) order by u.starts_at), '[]'::jsonb) from (
      select s.subject, t.name as tutor, s.starts_at, s.ends_at, s.mode, s.place, s.meeting_url
      from public.lesson_learners x join public.lessons s on s.id = x.lesson_id join public.tutors t on t.id = s.tutor_id
      where x.learner_id = l.id and s.status = 'scheduled' and s.ends_at > now()
      order by s.starts_at limit 8) u),
    'approved_at', r.approved_at,
    'reports', coalesce(r.content->'reports', '[]'::jsonb),
    'tryouts', coalesce(r.content->'tryouts', '[]'::jsonb))
  from public.share_links k
  join public.learners l on l.id = k.learner_id
  join public.learner_overview o on o.id = l.id
  left join public.learner_recaps r on r.learner_id = l.id
  where k.token_hash = p_hash and k.revoked_at is null and k.expires_at > now();
$$;

revoke all on function public._drop_recap_scores(), public._revoke_old_recipient(), public._review_topics(jsonb, integer), public._recap_draft(uuid)
  from public, anon, authenticated, service_role;

do $$
declare
  fn regprocedure;
begin
  foreach fn in array array[
    'public.save_learner(uuid,uuid,text,text,text,text,integer,integer,text,boolean,boolean)',
    'public.link_learner_account(uuid,uuid)', 'public.recap_state(uuid)',
    'public.approve_recap(uuid,text,uuid)', 'public.recaps_pending()'
  ]::regprocedure[] loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
