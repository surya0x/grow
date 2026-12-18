-- Let each caller choose its own quota. Defaults keep the signup hook strict (3 per email, 5 per IP).
drop function public.consume_registration_limit(text, text);

create function public.consume_registration_limit(
  p_ip text, p_email text, p_email_max integer default 3, p_ip_max integer default 5
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  cutoff timestamptz;
  accepted boolean := true;
  quota record;
begin
  if p_ip is null or btrim(p_ip) = '' or p_email is null or btrim(p_email) = '' then return false; end if;
  if p_email_max is null or p_ip_max is null or p_email_max < 1 or p_ip_max < 1 then return false; end if;

  begin
    -- Each identifier owns its own window. The same lock order is used by every caller.
    for quota in select * from (values ('email', p_email, p_email_max), ('ip', p_ip, p_ip_max)) as q(kind, identifier, maximum)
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
        raise exception 'Registration limit reached' using errcode = 'PGR01';
      end if;
    end loop;
  exception when sqlstate 'PGR01' then
    accepted := false;
  end;
  with stale as (
    select kind, identifier from public.registration_limits
    where expires_at <= cutoff for update skip locked
  )
  delete from public.registration_limits as limits using stale
    where limits.kind = stale.kind and limits.identifier = stale.identifier;
  return accepted;
end;
$$;

revoke all on function public.consume_registration_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_registration_limit(text, text, integer, integer) to service_role;
