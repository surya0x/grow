# Grow Tryout TKA SMP

Satu aplikasi Next.js App Router dengan Supabase Auth dan Postgres. Landing hanya memuat informasi umum dan contoh soal. Paket, jadwal, dan hasil berada di balik autentikasi. Hasil murid dan PDF memuat nilai serta jumlah soal yang perlu diulang dari total soal tiap topik, tanpa kunci atau pembahasan. Tersedia **Matematika Paket 01 dan 02**, masing-masing 30 soal dalam urutan pemetaan yang disepakati. Kesetaraan tingkat kesulitan belum dikalibrasi dengan hasil siswa. Paket Bahasa Indonesia dan bank latihan terpisah belum termasuk.

## Lokal

Butuh Node.js 22+, Supabase CLI, dan Docker aktif.

1. Jalankan `npm ci` dan `supabase start`. Pada database lokal baru, Supabase menerapkan migrasi dan `supabase/seed.sql`.
2. Salin `.env.example` ke `.env.local`. Isi `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `SUPABASE_SECRET_KEY` dari `supabase status` (anon/service_role lama juga dapat digunakan). Kunci rahasia hanya untuk server.
3. Konfigurasi Google seperti bagian Deploy, lalu jalankan `npm run dev` dan buka `http://localhost:3000`. Untuk Supabase lokal, gunakan callback Google `http://127.0.0.1:54321/auth/v1/callback`. Kode reset password admin tersedia di Mailpit lokal, biasanya `http://127.0.0.1:54324`.
4. Untuk memberi akses admin, masuk dahulu dengan Google agar akun terdaftar, lalu jalankan kueri berikut di SQL Editor menggunakan email staf yang tepat:

   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users
   where email = 'admin@example.org' and email_confirmed_at is not null;
   ```

   Buka `/admin/login` → **Buat atau reset password**. Masukkan email admin, lalu gunakan kode dari email untuk menyimpan password minimal 12 karakter. Masuk kembali dengan email dan password. Sesi Google tidak bisa membuka dasbor admin. Murid masuk lewat `/masuk` dengan Google.

## Siklus tryout

1. Di **Jadwal Tryout**, admin memilih dua paket dengan pemetaan yang sama, mengisi bulan laporan, lalu menentukan jendela mulai **Awal** dan **Akhir** dalam WIB. Bulan laporan tidak membatasi tanggal jadwal.
2. Di **Murid**, cari nama atau email untuk melihat riwayat nilai. Saat membuat jadwal, centang peserta atau pilih **Semua murid** untuk menyertakan akun terverifikasi yang belum ikut siklus lain pada mata pelajaran dan bulan yang sama. Akun yang baru masuk setelah jadwal disimpan tidak otomatis ditambahkan. Gunakan **Kelola peserta** untuk menambah murid, memeriksa status kedua tahap, atau menghapus murid yang belum mulai. Klik **Simpan jadwal** untuk menerapkan perubahan.
3. Murid melihat jadwal yang ditugaskan. Satu percobaan resmi per tahap; menutup jendela tidak memotong timer ujian yang sudah berjalan. Jadwal bisa diubah tanpa mengubah timer itu. Pasangan soal terkunci setelah percobaan resmi pertama dimulai.
4. Buka **Hasil** untuk membandingkan skor Awal dan Akhir. Rata-rata dan grafik per materi hanya memasukkan murid yang punya dua hasil dengan sedikitnya satu soal terjawab pada masing-masing tahap. Laporan murid dan PDF menampilkan perubahan jika kedua hasil tersedia.
5. Untuk siklus berikutnya, impor paket baru yang telah ditinjau dari **Jadwal Tryout → Impor paket**. Gunakan paket yang belum dikerjakan murid agar hasil tidak tercampur efek mengingat soal.

## Operasional les

Menu **Operasional les** di dasbor admin (`/admin/les`) mencatat tutor, murid, jadwal, laporan belajar, tagihan, kas, dan honor. Menu **Murid** menyatukan murid les dan akun tryout. Rekap orang tua baru tampil setelah disetujui admin. Mulai dari **Tutor**, lalu **Murid**, lalu **Jadwal kelas**. Alur lengkap dan aturannya ada di [docs/alur-les.md](docs/alur-les.md).

## Deploy

- Fitur les membutuhkan migrasi `012_les.sql`, `013_murid_rekap.sql`, `014_alur_harian.sql`, dan `015_tautan_tryout.sql`. Terapkan sebelum merilis kode, dan pastikan `SITE_URL` benar karena tautan tutor dan orang tua memakainya.

- Terapkan migrasi dan `supabase/seed.sql` ke proyek Supabase yang digunakan aplikasi. Set `SITE_URL` ke URL publik HTTPS. Aktifkan `pg_cron` sebelum migrasi jika ingin finalisasi terjadwal tiap menit; tanpa itu, batas waktu tetap dipaksa oleh database dan percobaan kedaluwarsa ditutup saat dasbor atau ujian diakses.
- Di Google Auth Platform buat klien OAuth **Web application** dengan origin `SITE_URL` dan redirect URI `SUPABASE_URL/auth/v1/callback`. Simpan ID dan secret di Supabase Auth → Providers → Google. Aktifkan hanya Google untuk OAuth. Izinkan `SITE_URL/auth/callback` di Redirect URLs Supabase. Aktifkan hook **Before User Created** `public.grow_google_signup` sebelum membuka pendaftaran. Nonaktifkan anonymous sign-in. Pertahankan Email untuk admin, kode enam digit berlaku 10 menit dan SMTP aktif.
- Untuk **Reset Password**, gunakan `supabase/templates/recovery.html`. Permintaan kode, penyimpanan password, dan login admin masing-masing dibatasi tiga percobaan per email dan lima per IP per interval 10 menit.
- Hook Supabase membatasi pendaftaran baru ke lima akun per IP dan tiga permintaan per email dalam satu jam. Login ulang tidak memakai kuota tersebut. Untuk admin, atur `TRUSTED_IP_HEADER` hanya bila reverse proxy menimpa header tersebut dengan satu alamat IP dan akses langsung ke origin diblokir. Tanpa IP tepercaya, permintaan admin berbagi kuota IP.
- Sebelum membuka pendaftaran umum, tetapkan prosedur persetujuan orang tua/wali, retensi, dan penghapusan data siswa. Logo di repo adalah gambar ulang vektor dari referensi; ganti SVG dengan file master resmi jika tersedia.

## Verifikasi

`npm run typecheck`, `npm test`, dan `npm run build`. Uji integrasi Postgres pada instalasi lokal dengan `psql -v ON_ERROR_STOP=1 -f tests/grow_tka.sql -f tests/grow_cycles.sql -f tests/grow_les.sql` sebagai pemilik migrasi. Ketiga uji memakai data sementara dan melakukan rollback.
