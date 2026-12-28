'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { LINK_COOKIE } from '@/lib/auth';
import { session } from '@/lib/supabase';

export async function signInGoogle() {
  const settings = await fetch(new URL('/auth/v1/settings', process.env.SUPABASE_URL), {
    headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY! },
    cache: 'no-store',
  });
  if (!settings.ok || !(await settings.json()).external?.google) redirect('/masuk?status=unavailable');
  const { data, error } = await (await session()).auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: new URL('/auth/callback', process.env.SITE_URL).href,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) redirect('/masuk?status=unavailable');
  redirect(data.url);
}

export async function signOut() {
  const { error } = await (await session()).auth.signOut({ scope: 'local' });
  if (error) throw new Error('Tidak dapat mengakhiri sesi. Coba lagi.');
  (await cookies()).delete(LINK_COOKIE);
  redirect('/');
}
