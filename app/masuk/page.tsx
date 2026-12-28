import Link from 'next/link';
import { signInGoogle } from '@/app/auth/actions';
import { AuthFrame } from '@/components/auth-frame';
import { SubmitButton } from '@/components/submit-button';

export default async function Masuk({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <AuthFrame title="Masuk sebagai murid" detail="Pilih akun Google yang kamu gunakan di Grow. Saat pertama masuk, akun murid akan dibuat otomatis.">
    {status === 'unavailable' && <p className="notice" role="alert">Login Google belum tersedia. Hubungi pengelola Grow.</p>}
    {status === 'retry' && <p className="notice" role="alert">Login belum selesai. Coba lagi di browser yang sama.</p>}
    {status === 'account' && <p className="notice" role="alert">Gunakan akun Google murid, bukan akun admin.</p>}
    {status === 'tautan' && <p className="notice" role="alert">Tautan tryout kamu sudah tidak berlaku. Minta tautan baru ke Grow.</p>}
    <p className="muted">Punya tautan pribadi dari Grow? Buka tautan itu saja, tidak perlu masuk di sini.</p>
    <form className="stack" action={signInGoogle}>
      <SubmitButton className="button secondary" pendingLabel="Menghubungkan ke Google…">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 18 18">
          <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.49h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.63Z"/>
          <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.95-2.17l-2.91-2.26c-.81.54-1.85.86-3.04.86a5.4 5.4 0 0 1-5.07-3.73H.92v2.33A9 9 0 0 0 9 18Z"/>
          <path fill="#FBBC05" d="M3.93 10.7a5.41 5.41 0 0 1 0-3.4V4.97H.92a9 9 0 0 0 0 8.06Z"/>
          <path fill="#EA4335" d="M9 3.57c1.32 0 2.5.45 3.43 1.34L15 2.34A8.6 8.6 0 0 0 9 0 9 9 0 0 0 .92 4.97L3.93 7.3A5.4 5.4 0 0 1 9 3.57Z"/>
        </svg>
        Lanjutkan dengan Google
      </SubmitButton>
    </form>
    <Link href="/privasi">Privasi dan penggunaan data</Link>
  </AuthFrame>;
}
