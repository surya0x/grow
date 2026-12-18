-- Enforce registration policy at Auth, including requests made outside Next.js.
create function public.grow_google_signup(event jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  email text := lower(trim(event #>> '{user,email}'));
  ip text := coalesce(nullif(event #>> '{metadata,ip_address}', ''), 'shared');
begin
  if event #>> '{user,app_metadata,provider}' is distinct from 'google' or coalesce(email, '') = '' then
    return '{"error":{"http_code":403,"message":"Gunakan akun Google untuk mendaftar."}}'::jsonb;
  end if;
  if not public.consume_registration_limit(
    encode(sha256(convert_to('google:ip:' || ip, 'UTF8')), 'hex'),
    encode(sha256(convert_to('google:email:' || email, 'UTF8')), 'hex')
  ) then
    return '{"error":{"http_code":429,"message":"Batas pendaftaran tercapai. Coba lagi nanti."}}'::jsonb;
  end if;
  return '{}'::jsonb;
end;
$$;
revoke all on function public.grow_google_signup(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.grow_google_signup(jsonb) to supabase_auth_admin;
