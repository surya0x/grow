import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { service, session } from './supabase';

export const currentUser = cache(async () => {
  const { data: { user } } = await (await session()).auth.getUser();
  return user;
});

export const isAdmin = cache(async (id: string) => {
  const { data, error } = await service().from('admin_users').select('user_id').eq('user_id', id).maybeSingle();
  if (error) throw new Error('Tidak dapat memeriksa akses.');
  return Boolean(data);
});

export async function adminIdForEmail(email: string) {
  const { data, error } = await service().rpc('grow_admin_id', { p_email: email });
  if (error) redirect('/admin/login?status=unavailable');
  return data as string | null;
}

const hasMethod = cache(async (id: string, method: 'oauth' | 'password') => {
  const { data } = await (await session()).auth.getClaims();
  return data?.claims.sub === id && data.claims.amr?.some(entry =>
    (typeof entry === 'string' ? entry : entry.method) === method
  );
});

export const requireStudent = cache(async () => {
  const user = await currentUser();
  if (!user) redirect('/masuk');
  const [admin, oauth] = await Promise.all([isAdmin(user.id), hasMethod(user.id, 'oauth')]);
  if (admin) redirect('/admin');
  if (!user.identities?.some(identity => identity.provider === 'google') || !oauth) redirect('/masuk');
  return user;
});

export const requireAdmin = cache(async () => {
  const user = await currentUser();
  if (!user) redirect('/admin/login');
  const [admin, password] = await Promise.all([isAdmin(user.id), hasMethod(user.id, 'password')]);
  if (!admin) redirect('/murid');
  if (!password) redirect('/admin/login');
  return user;
});
