create function public.grow_admin_id(p_email text)
returns uuid language sql stable security definer set search_path = '' as $$
  select a.user_id from public.admin_users a
  join auth.users u on u.id = a.user_id
  where lower(u.email) = lower(p_email) and u.email_confirmed_at is not null
    and u.deleted_at is null;
$$;
revoke all on function public.grow_admin_id(text) from public, anon, authenticated;
grant execute on function public.grow_admin_id(text) to service_role;
