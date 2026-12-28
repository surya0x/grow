import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isAdmin, LINK_COOKIE } from '@/lib/auth';
import { session } from '@/lib/supabase';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get('code');
  if (!code || params.has('error')) redirect('/masuk?status=retry');
  const { auth } = await session();
  const { data, error } = await auth.exchangeCodeForSession(code);
  if (error || !data.user) redirect('/masuk?status=retry');
  if (await isAdmin(data.user.id)) {
    await auth.signOut({ scope: 'local' });
    redirect('/masuk?status=account');
  }
  // The account just chosen wins over a personal link opened earlier.
  (await cookies()).delete(LINK_COOKIE);
  redirect('/murid');
}
