import Link from 'next/link';
import { AuthFrame } from '@/components/auth-frame';
import { SubmitButton } from '@/components/submit-button';
import { requestPassword, savePassword, signInAdmin } from './actions';

export const metadata = { title: 'Masuk admin', robots: { index: false, follow: false } };

const messages: Record<string, string> = {
  invalid: 'Email atau password admin tidak sesuai.',
  limited: 'Terlalu banyak percobaan. Coba lagi dalam 10 menit.',
  unavailable: 'Layanan masuk belum tersedia. Coba lagi nanti.',
  password: 'Gunakan minimal 12 karakter dan pastikan kedua password sama.',
  code: 'Email atau kode tidak sesuai, atau kode sudah kedaluwarsa.',
  failed: 'Password tidak tersimpan. Minta kode baru dan gunakan password yang berbeda.',
  saved: 'Password tersimpan. Silakan masuk dengan password baru.',
};

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ mode?: string; status?: string }> }) {
  const { mode, status } = await searchParams;
  const request = mode === 'password';
  const verify = mode === 'verify';
  const message = typeof status === 'string' && Object.hasOwn(messages, status) && messages[status];
  return <AuthFrame title={request ? 'Buat atau reset password' : verify ? 'Password baru' : 'Masuk admin'}
    detail={request ? 'Masukkan email admin untuk menerima kode verifikasi.' : verify ? 'Jika email terdaftar sebagai admin, kode akan dikirim ke kotak masuk. Kode berlaku 10 menit.' : 'Gunakan email dan password admin Grow Learning Center.'}>
    {message && <p className="notice" role="status">{message}</p>}
    <form className="stack" action={request ? requestPassword : verify ? savePassword : signInAdmin}>
      <label>Email admin<input name="email" type="email" autoComplete="username" maxLength={254} required/></label>
      {verify && <label>Kode verifikasi<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>}
      {!request && <label>{verify ? 'Password baru (minimal 12 karakter)' : 'Password'}
        <input name="password" type="password" autoComplete={verify ? 'new-password' : 'current-password'} minLength={verify ? 12 : undefined} maxLength={128} required/>
      </label>}
      {verify && <label>Ulangi password baru<input name="confirm" type="password" autoComplete="new-password" minLength={12} maxLength={128} required/></label>}
      <SubmitButton pendingLabel={request ? 'Mengirim kode…' : verify ? 'Menyimpan…' : 'Menunggu…'}>
        {request ? 'Kirim kode' : verify ? 'Simpan password' : 'Masuk'}
      </SubmitButton>
    </form>
    {!request && <Link href="/admin/login?mode=password">{verify ? 'Minta kode baru' : 'Buat atau reset password'}</Link>}
    {request && <Link href="/admin/login?mode=verify">Sudah punya kode?</Link>}
    {request || verify ? <Link href="/admin/login">Kembali ke login admin</Link> : <Link href="/masuk">Masuk sebagai murid</Link>}
  </AuthFrame>;
}
