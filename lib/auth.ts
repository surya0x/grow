import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { JwtPayload } from '@supabase/supabase-js';
import { getJwks } from './jwks';
import { readStudentLink } from './share-link';
import { service, session } from './supabase';

/** Holds a personal tryout link after the student opened it. The database checks it on every request. */
export const LINK_COOKIE = 'grow-tryout';

export type SessionUser = {
  id: string;
  email?: string;
  /** Set for a student who came in through a personal link. */
  link?: { name: string; approved: string[] };
};

/** Links usually sit in a parent's chat, so scores stay back until an admin has approved them. */
export const canSeeResult = ({ link }: SessionUser, attempt: string) => !link || link.approved.includes(attempt);

const currentClaims = cache(async (): Promise<JwtPayload | null> => {
  const [client, jwks] = await Promise.all([session(), getJwks()]);
  const { data } = await client.auth.getClaims(undefined, jwks.keys.length ? { jwks } : undefined);
  return data?.claims ?? null;
});

function hasAmr(claims: JwtPayload, method: 'oauth' | 'password') {
  return claims.amr?.some(entry =>
    (typeof entry === 'string' ? entry : entry.method) === method
  ) ?? false;
}

function hasGoogleProvider(claims: JwtPayload) {
  const meta = claims.app_metadata;
  if (!meta) return false;
  if (meta.provider === 'google') return true;
  return Array.isArray(meta.providers) && meta.providers.includes('google');
}

export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const claims = await currentClaims();
  if (!claims?.sub) return null;
  return { id: claims.sub, email: claims.email };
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

export const linkedStudent = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(LINK_COOKIE)?.value;
  const link = token ? await readStudentLink(token) : null;
  return link && { id: link.user, link: { name: link.name, approved: link.approved } };
});

export const requireStudent = cache(async (): Promise<SessionUser> => {
  const linked = await linkedStudent();
  if (linked) return linked;
  const claims = await currentClaims();
  if (!claims?.sub) redirect((await cookies()).has(LINK_COOKIE) ? '/masuk?status=tautan' : '/masuk');
  if (await isAdmin(claims.sub)) redirect('/admin/les');
  if (!hasGoogleProvider(claims) || !hasAmr(claims, 'oauth')) redirect('/masuk');
  return { id: claims.sub, email: claims.email };
});

export const requireAdmin = cache(async (): Promise<SessionUser> => {
  const claims = await currentClaims();
  if (!claims?.sub) redirect('/admin/login');
  if (!(await isAdmin(claims.sub))) redirect('/murid');
  if (!hasAmr(claims, 'password')) redirect('/admin/login');
  return { id: claims.sub, email: claims.email };
});
