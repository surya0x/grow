-- Lightweight projection for admin analytics & results without transferring full prompts, options, keys, or explanations.
create view public.admin_attempt_summaries with (security_invoker = true) as
select
  a.id,
  a.user_id,
  a.title,
  a.subject,
  a.started_at,
  a.finished_at,
  a.finish_reason,
  a.cycle_id,
  a.phase,
  a.correct_count,
  a.question_count,
  (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'number', coalesce((q.item->>'number')::int, q.ordinal::int),
          'type', q.item->'type',
          'topic', q.item->'topic',
          'status', q.item->'status'
        )
        order by q.ordinal
      ),
      '[]'::jsonb
    )
    from jsonb_array_elements(a.result) with ordinality as q(item, ordinal)
  ) as result
from public.attempts a
where a.finished_at is not null;

revoke all on public.admin_attempt_summaries from public, anon, authenticated, service_role;
grant select on public.admin_attempt_summaries to service_role;

create index if not exists attempts_finished_desc on public.attempts (finished_at desc, id desc)
  where finished_at is not null;
create index if not exists attempts_cycle_finished on public.attempts (cycle_id, finished_at desc)
  where cycle_id is not null;
