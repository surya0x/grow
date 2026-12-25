insert into storage.buckets (id, name, public, allowed_mime_types)
values ('question-images', 'question-images', false, array['image/webp'])
on conflict (id) do nothing;

create or replace function public.read_exam(p_user uuid, p_attempt uuid)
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
        'imageId', item->'imageId',
        'prompt', item->'prompt', 'stimulus', item->'stimulus', 'options', item->'options'
      )) order by ordinal), '[]'::jsonb)
      from jsonb_array_elements(a.items) with ordinality as q(item, ordinal)
    )
  );
end;
$$;
