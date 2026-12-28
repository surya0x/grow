'use server';

import { createClient } from '@supabase/supabase-js';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { emailAddress, registrationBuckets } from '@/lib/registration';
import { service, session } from '@/lib/supabase';

const login = '/admin/login';
const setup = '/admin/login?mode=password';
const verify = '/admin/login?mode=verify';

const LIMITS = {
  login: { p_email_max: 20, p_ip_max: 60 },
  request: { p_email_max: 5, p_ip_max: 15 },
  verify: { p_email_max: 5, p_ip_max: 15 },
} as const;

async function identity(form: FormData, action: 'login' | 'request' | 'verify') {
  const email = emailAddress(form.get('email'));
  if (!email) redirect(`${login}?status=invalid`);
  // Independent ten-minute windows reuse the atomic IP and email counters.
  const key = `${process.env.SUPABASE_SECRET_KEY}:admin:${action}:${Math.floor(Date.now() / 600000)}`;
  const buckets = registrationBuckets(await headers(), process.env.TRUSTED_IP_HEADER, email, key);
  const db = service();
  const [limit, admin] = await Promise.all([
    db.rpc('consume_registration_limit', { ...buckets, ...LIMITS[action] }),
    db.rpc('grow_admin_id', { p_email: email }),
  ]);
  if (limit.error || admin.error) redirect(`${login}?status=unavailable`);
  if (limit.data !== true) redirect(`${login}?status=limited`);
  return { email, id: admin.data as string | null };
}

export async function signInAdmin(form: FormData) {
  const { email, id } = await identity(form, 'login');
  const password = form.get('password');
  if (!id || typeof password !== 'string' || !password || password.length > 128) redirect(`${login}?status=invalid`);
  const { data, error } = await (await session()).auth.signInWithPassword({ email, password });
  if (error && (error.status ?? 500) >= 500) redirect(`${login}?status=unavailable`);
  if (error || data.user?.id !== id) redirect(`${login}?status=invalid`);
  redirect('/admin/les');
}

// Never write a recovery session into the browser's login cookies.
function recoveryClient() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export async function requestPassword(form: FormData) {
  const { email, id } = await identity(form, 'request');
  if (id) {
    const { error } = await recoveryClient().auth.resetPasswordForEmail(email);
    if (error && (error.status ?? 500) >= 500) redirect(`${login}?status=unavailable`);
    if (error) console.error('Admin recovery:', error.code ?? error.status);
  }
  redirect(verify);
}

export async function savePassword(form: FormData) {
  const password = form.get('password');
  const token = form.get('code');
  if (typeof password !== 'string' || password.trim().length < 12 || password.length > 128 || password !== form.get('confirm')) {
    redirect(`${verify}&status=password`);
  }
  const { email, id } = await identity(form, 'verify');
  if (!id || typeof token !== 'string' || !/^\d{6}$/.test(token)) redirect(`${verify}&status=code`);
  const { auth } = recoveryClient();
  const { data, error } = await auth.verifyOtp({ email, token, type: 'recovery' });
  if (error && (error.status ?? 500) >= 500) redirect(`${login}?status=unavailable`);
  if (error || data.user?.id !== id || !data.session) redirect(`${verify}&status=code`);
  const result = await auth.updateUser({ password });
  await auth.signOut({ scope: result.error ? 'local' : 'global' });
  if (result.error) redirect(`${setup}&status=failed`);
  redirect(`${login}?status=saved`);
}
