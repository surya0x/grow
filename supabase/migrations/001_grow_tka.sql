create table public.packages (
  id text primary key,
  title text not null,
  subject text not null,
  duration_minutes integer not null check (duration_minutes > 0),
  published boolean not null default false,
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array'),
  question_count integer generated always as (jsonb_array_length(items)) stored
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  package_id text not null references public.packages(id),
  title text not null,
  subject text not null,
  items jsonb not null,
  started_at timestamptz not null,
  deadline_at timestamptz not null check (deadline_at > started_at),
  finished_at timestamptz,
  finish_reason text check (finish_reason in ('manual', 'expired')),
  answers jsonb not null default '{}',
  result jsonb,
  question_count integer generated always as (jsonb_array_length(items)) stored,
  correct_count integer generated always as (
    jsonb_array_length(jsonb_path_query_array(result, '$[*] ? (@.status == "correct")'))
  ) stored,
  check ((finished_at is null) = (result is null) and (finished_at is null) = (finish_reason is null))
);

create unique index attempts_active_package on public.attempts (user_id, package_id)
  where finished_at is null;
create index attempts_due on public.attempts (deadline_at) where finished_at is null;
create index attempts_history on public.attempts (user_id, finished_at desc);

create table public.registration_limits (
  kind text not null check (kind in ('ip', 'email')),
  identifier text not null,
  hits integer not null check (hits > 0),
  expires_at timestamptz not null,
  primary key (kind, identifier)
);
create index registration_limits_expiry on public.registration_limits (expires_at);

alter table public.packages enable row level security;
alter table public.attempts enable row level security;
alter table public.admin_users enable row level security;
alter table public.registration_limits enable row level security;

revoke all on public.packages, public.attempts, public.admin_users, public.registration_limits
  from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.packages to service_role;
grant select on public.attempts, public.admin_users to service_role;

-- Every path to a result locks the same owned attempt before examining the clock or answers.
create function public._finalize_grow_attempt(p_user uuid, p_attempt uuid, p_due_only boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts%rowtype;
  finished timestamptz;
begin
  select * into a from public.attempts where id = p_attempt and user_id = p_user for update;
  if not found then return false; end if;
  if a.finished_at is not null then return true; end if;
  finished := clock_timestamp();
  if p_due_only and finished < a.deadline_at then return false; end if;

  update public.attempts set
    finished_at = finished,
    finish_reason = case when finished >= a.deadline_at then 'expired' else 'manual' end,
    result = (
      select coalesce(jsonb_agg(q.item || jsonb_build_object(
        'value', response.value,
        'status', case
          when response.value = '[]'::jsonb then 'empty'
          when q.item->>'type' = 'category' then case
            when jsonb_array_length(response.value) <> jsonb_array_length(q.item->'options')
              or response.value @> '[-1]'::jsonb then 'empty'
            when response.value = q.item->'key' then 'correct'
            else 'wrong' end
          when response.value @> (q.item->'key') and (q.item->'key') @> response.value then 'correct'
          else 'wrong' end
      ) order by q.ordinal), '[]'::jsonb)
      from jsonb_array_elements(a.items) with ordinality as q(item, ordinal)
      cross join lateral (select coalesce(a.answers->(q.item->>'number')->'value', '[]'::jsonb) as value) response
    )
  where id = p_attempt and user_id = p_user;
  return true;
end;
$$;

create function public.start_attempt(p_user uuid, p_package text)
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
  -- Serialize starts for this student/package, including the case with no row to lock.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_package, 0));
  select id, deadline_at into attempt_id, deadline from public.attempts
    where user_id = p_user and package_id = p_package and finished_at is null for update;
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

create function public.read_exam(p_user uuid, p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts%rowtype;
begin
  select * into a from public.attempts where id = p_attempt and user_id = p_user;
  if not found then return null; end if;
  if a.finished_at is null and clock_timestamp() >= a.deadline_at then
    perform public._finalize_grow_attempt(p_user, p_attempt, true);
    select * into a from public.attempts where id = p_attempt and user_id = p_user;
    if not found then return null; end if;
  end if;
  return jsonb_build_object(
    'id', a.id, 'title', a.title, 'subject', a.subject,
    'started_at', a.started_at, 'deadline_at', a.deadline_at, 'finished_at', a.finished_at,
    'answers', a.answers, 'items', (
      select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'number', item->'number', 'type', item->'type', 'topic', item->'topic',
        'prompt', item->'prompt', 'stimulus', item->'stimulus', 'options', item->'options'
      )) order by ordinal), '[]'::jsonb)
      from jsonb_array_elements(a.items) with ordinality as q(item, ordinal)
    )
  );
end;
$$;

create function public.save_answer(p_user uuid, p_attempt uuid, p_number integer, p_value jsonb, p_flagged boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  a public.attempts%rowtype;
  item jsonb;
  kind text;
  option_count integer;
  answer_count integer;
begin
  select * into a from public.attempts where id = p_attempt and user_id = p_user for update;
  if not found or a.finished_at is not null then return false; end if;
  if clock_timestamp() >= a.deadline_at then
    perform public._finalize_grow_attempt(p_user, p_attempt, true);
    return false;
  end if;
  select q.item into item from jsonb_array_elements(a.items) as q(item)
    where q.item->'number' = to_jsonb(p_number);
  if not found or jsonb_typeof(p_value) is distinct from 'array' or p_flagged is null then
    raise exception 'Invalid answer' using errcode = '22023';
  end if;
  kind := item->>'type';
  option_count := jsonb_array_length(item->'options');
  answer_count := jsonb_array_length(p_value);
  if (kind = 'single' and answer_count > 1) or answer_count > option_count or exists (
    select 1 from jsonb_array_elements(p_value) as v(value)
    where case
      when jsonb_typeof(v.value) <> 'number' or v.value::text !~ '^-?(0|[1-9][0-9]*)$' then true
      when kind = 'category' then (v.value::text)::numeric not between -1 and 1
      else (v.value::text)::numeric not between 0 and option_count - 1
    end
  ) or (kind <> 'category' and answer_count <> (
    select count(distinct value) from jsonb_array_elements(p_value) as v(value)
  )) then
    raise exception 'Invalid answer' using errcode = '22023';
  end if;

  update public.attempts set answers = jsonb_set(a.answers, array[p_number::text],
    jsonb_build_object('value', p_value, 'flagged', p_flagged))
  where id = p_attempt and user_id = p_user;
  return true;
end;
$$;

create function public.finish_attempt(p_user uuid, p_attempt uuid)
returns boolean language sql security definer set search_path = '' as $$
  select public._finalize_grow_attempt(p_user, p_attempt, false);
$$;

create function public.finish_expired(p_user uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  due record;
  cutoff timestamptz := clock_timestamp();
begin
  for due in select id, user_id from public.attempts
    where finished_at is null and deadline_at <= cutoff and (p_user is null or user_id = p_user)
    order by id
  loop
    perform public._finalize_grow_attempt(due.user_id, due.id, true);
  end loop;
end;
$$;

create function public.consume_registration_limit(p_ip text, p_email text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  cutoff timestamptz;
  accepted boolean := true;
  quota record;
begin
  if p_ip is null or btrim(p_ip) = '' or p_email is null or btrim(p_email) = '' then return false; end if;

  begin
    -- Each identifier owns its own one-hour window. The same lock order is used by every caller.
    for quota in select * from (values ('email', p_email, 3), ('ip', p_ip, 5)) as q(kind, identifier, maximum)
      order by kind
    loop
      cutoff := clock_timestamp();
      insert into public.registration_limits as limits (kind, identifier, hits, expires_at)
        values (quota.kind, quota.identifier, 1, cutoff + interval '1 hour')
        on conflict (kind, identifier) do update set
          hits = case when limits.expires_at <= cutoff then 1 else limits.hits + 1 end,
          expires_at = case when limits.expires_at <= cutoff then excluded.expires_at else limits.expires_at end
        where limits.expires_at <= cutoff or limits.hits < quota.maximum;
      if not found then
        -- Roll back the other counter when either quota refuses the request.
        raise exception 'Registration limit reached' using errcode = 'PGR01';
      end if;
    end loop;
  exception when sqlstate 'PGR01' then
    accepted := false;
  end;
  -- Acquire no further quota locks after cleaning expired rows.
  with stale as (
    select kind, identifier from public.registration_limits
    where expires_at <= cutoff for update skip locked
  )
  delete from public.registration_limits as limits using stale
    where limits.kind = stale.kind and limits.identifier = stale.identifier;
  return accepted;
end;
$$;

revoke all on function public._finalize_grow_attempt(uuid, uuid, boolean)
  from public, anon, authenticated, service_role;
revoke all on function public.start_attempt(uuid, text), public.read_exam(uuid, uuid),
  public.save_answer(uuid, uuid, integer, jsonb, boolean), public.finish_attempt(uuid, uuid),
  public.finish_expired(uuid), public.consume_registration_limit(text, text)
  from public, anon, authenticated;
grant execute on function public.start_attempt(uuid, text), public.read_exam(uuid, uuid),
  public.save_answer(uuid, uuid, integer, jsonb, boolean), public.finish_attempt(uuid, uuid),
  public.finish_expired(uuid), public.consume_registration_limit(text, text)
  to service_role;

create function public.count_grow_students()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from auth.users as u
  where u.email_confirmed_at is not null
    and not exists (select 1 from public.admin_users as a where a.user_id = u.id);
$$;
revoke all on function public.count_grow_students() from public, anon, authenticated;
grant execute on function public.count_grow_students() to service_role;

-- Local installs without pg_cron still finalize on exam access or dashboard refresh.
do $$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    perform cron.schedule('grow-tka-finish-expired', '* * * * *', 'select public.finish_expired()');
  end if;
exception when insufficient_privilege then
  raise notice 'pg_cron scheduling unavailable; using lazy exam finalization';
end;
$$;
