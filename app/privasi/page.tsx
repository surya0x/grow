import { AuthFrame } from '@/components/auth-frame';

export default function Privasi() {
  return <AuthFrame title="Privasi" detail="Pemberitahuan untuk murid dan orang tua/wali.">
    <p>Saat kamu masuk dengan Google, Supabase menerima identitas, email, dan profil dasar Google. Grow menyimpan jawaban, waktu pengerjaan, dan hasil untuk membuat laporan tryout.</p>
    <p>Hasil dapat dilihat oleh pemilik akun dan staf Grow yang diberi akses. Keluar setelah memakai perangkat bersama dan simpan laporan PDF secara pribadi.</p>
    <p>Untuk murid les, pengelola Grow mencatat nama, jenjang, jadwal, kehadiran, laporan belajar, dan tagihan. Nama dan nomor WhatsApp orang tua bersifat opsional dan hanya dipakai untuk menghubungi keluarga.</p>
    <p>Murid les dapat mengerjakan tryout lewat tautan pribadi tanpa login. Tautan itu membuka jadwal, pengerjaan, dan hasil murid tersebut, berlaku 180 hari, dan bisa dimatikan pengelola. Nilainya baru terlihat di sana setelah diperiksa pengelola.</p>
    <p>Tutor menerima tautan pribadi tanpa login untuk melihat jadwal mengajarnya dan mengisi laporan. Isinya nama murid di kelasnya dan topik tryout yang perlu dilatih, tanpa nilai atau nomor telepon.</p>
    <p>Orang tua dapat menerima tautan rekap belajar tanpa login. Rekap berisi jadwal, laporan les, dan nilai tryout anaknya setelah diperiksa pengelola. Siapa pun yang memegang tautan itu bisa membukanya, jadi jangan diteruskan. Tautan berlaku 90 hari dan bisa dimatikan kapan saja lewat pengelola.</p>
    <p>Untuk meminta penghapusan akun dan hasil, hubungi pengelola Grow melalui kanal tempat kamu menerima informasi tryout.</p>
  </AuthFrame>;
}
