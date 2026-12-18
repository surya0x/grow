import { AuthFrame } from '@/components/auth-frame';

export default function Privasi() {
  return <AuthFrame title="Privasi" detail="Pemberitahuan untuk murid dan orang tua/wali.">
    <p>Saat kamu masuk dengan Google, Supabase menerima identitas, email, dan profil dasar Google. Grow menyimpan jawaban, waktu pengerjaan, dan hasil untuk membuat laporan tryout.</p>
    <p>Hasil dapat dilihat oleh pemilik akun dan staf Grow yang diberi akses. Keluar setelah memakai perangkat bersama dan simpan laporan PDF secara pribadi.</p>
    <p>Untuk meminta penghapusan akun dan hasil, hubungi pengelola Grow melalui kanal tempat kamu menerima informasi tryout.</p>
  </AuthFrame>;
}
