# Alur operasional les

Alurnya mengikuti pola kerja yang dijelaskan blajar.site di halaman publiknya. Kode, tampilan, dan teks di sini dibuat sendiri memakai desain Grow.

```mermaid
flowchart TD
  A[Data tutor dan murid] --> B[Jadwal kelas]
  B --> C{Bentrok?}
  C -- ya --> B
  C -- tidak --> D[Kelas berlangsung]
  D --> E[Tutor isi laporan lewat tautan]
  E --> R[Draf rekap]
  T[Nilai tryout] --> R
  R --> S{Admin setuju?}
  S -- ya --> F[Orang tua baca rekap lewat tautan]
  S -- perbaiki --> R
  E --> G[Kuota berkurang]
  E --> H[Honor tutor bertambah]
  G -- kuota habis --> I[Tagihan terbit, paket berikutnya dibuka]
  I --> J[Tandai lunas]
  J --> K[Kas masuk]
  H --> L[Tandai dibayar]
  L --> M[Kas keluar]
```

## Padanan fitur

| Pola kerja Blajar | Di Grow |
| --- | --- |
| Jadwal privat dan grup, berulang tiap minggu | **Jadwal kelas**, sampai 26 minggu sekaligus |
| Peringatan bentrok | Database menolak bentrok tutor, murid, dan jam tersedia tutor |
| Tutor mengisi laporan tanpa login | Satu tautan `/laporan/…` per tutor untuk jadwal dan semua laporannya |
| Orang tua melihat rekap | Tautan `/rekap/…` untuk satu murid, setelah disetujui admin |
| Kuota pertemuan berkurang otomatis | Paket per murid; hadir dan tanpa kabar memakai kuota, izin tidak |
| Tagihan saat kuota habis, PDF dan WhatsApp | **Tagihan**; bisa juga ditagih di awal paket |
| Kas masuk dan keluar, grafik enam bulan | **Keuangan** |
| Honor dari sesi yang diajar | **Honor tutor**, per bulan |

Tidak dibuat: langganan aplikasi, masa coba, referral, dan banyak lembaga, karena Grow hanya satu bimbel. Pesan WhatsApp dibuka siap kirim, bukan terkirim otomatis. Pembayaran ditandai manual.

## Pekerjaan harian

Mulai dari **Hari ini**:

1. **Menunggu laporan** dikelompokkan per tutor. **Minta laporan** membuat tautan dan membuka WhatsApp sekaligus.
2. **Rekap menunggu persetujuan**. Setelah satu disetujui, halaman rekap menawarkan murid berikutnya.
3. **Kelas besok** berisi tombol pengingat untuk tiap keluarga.
4. Tagihan yang pesannya sudah dibuka di WhatsApp diberi tanggal. Grow tidak tahu apakah pesan itu benar-benar dikirim.

Kelas yang dijadwalkan berulang bisa diubah atau dibatalkan untuk satu sesi, atau sekaligus dengan sesi berikutnya: tutor, murid, waktu, mata pelajaran, dan tempat atau tautan. Semua sesi bergeser dengan selisih waktu yang sama. Bila satu saja bentrok, tidak ada yang berubah. **Jadwalkan lagi** menyalin kelas lama ke formulir baru.

## Satu murid, les dan tryout

- Menu **Murid** memuat murid les dan akun tryout. Anak yang mengikuti keduanya tampil satu kali setelah akunnya dihubungkan.
- Akun tryout bisa langsung dijadikan murid les dari profilnya. Nama yang mirip hanya disarankan; admin yang menghubungkan.
- Tutor melihat sampai tiga topik yang perlu dilatih dari tryout terakhir di tautan laporannya, tanpa nilai.
- Murid yang akunnya terhubung melihat lima kelas les berikutnya di dasbor tryoutnya.

## Tryout tanpa login

- Peserta dipilih dari semua murid les di **Jadwal tryout**, tanpa harus masuk dengan Google dulu. Setelah jadwal disimpan, halaman yang sama menampilkan tombol **Kirim tautan** untuk tiap murid. Tautan juga ada di profil murid.
- Murid membuka `/tryout/…`, menekan **Masuk**, lalu mengerjakan seperti biasa. Sesinya bertahan 24 jam di perangkat itu; setelahnya cukup buka tautan yang sama. Satu tautan berlaku 180 hari, untuk Tryout Awal dan Akhir.
- Karena tautan biasanya ada di WhatsApp orang tua, nilai dan PDF di sana baru terbuka setelah rekapnya disetujui. Murid yang masuk dengan Google tetap langsung melihat nilainya.
- Mengirim lagi tidak mematikan tautan lama, supaya murid tidak terputus di tengah ujian. Semua tautan tryout mati lewat **Matikan tautan**, saat nomor WhatsApp orang tua diganti, saat akun tryout murid diganti, atau saat murid dinonaktifkan. Mengaktifkan murid lagi tidak menghidupkan tautan lama.
- Hasil tetap tersimpan pada akun. Murid tanpa akun Google mendapat akun pengganti beralamat `@tautan.grow.invalid` yang tidak bisa dipakai login.

## Satu tutor

Selama hanya ada satu tutor aktif, menu **Honor tutor**, permintaan laporan, dan pilihan tutor disembunyikan. Semuanya muncul lagi saat ada tutor kedua. Honor tetap bisa dibuka dari profil tutor.

## Persetujuan rekap

- Laporan tutor dan nilai tryout masuk draf. Orang tua hanya melihat salinan yang disetujui admin di **Murid → Periksa rekap**. Daftar yang menunggu ada di **Hari ini**.
- Jika isi berubah saat sedang diperiksa, persetujuan ditolak dan perlu diperiksa ulang.
- Jadwal dan sisa pertemuan tidak menunggu persetujuan, supaya perubahan jam langsung terlihat.
- Nilai tryout bisa dimatikan per murid. Mematikannya, atau melepas akun yang salah, langsung menghapus nilai dari rekap yang sudah disetujui.

## Aturan yang dijaga database

- Laporan, pengurangan kuota, dan tagihan disimpan dalam satu transaksi. Klik ganda tidak menghasilkan tagihan atau pembayaran ganda.
- Honor memakai tarif tutor saat laporan diisi. Sesi yang semua muridnya izin tidak menghasilkan honor.
- Catatan kas tidak diedit atau dihapus, hanya dibatalkan. Membatalkan pembayaran membuka kembali tagihan atau honornya.
- Seluruh tabel menutup akses kunci publik. Data hanya lewat server setelah pemeriksaan admin atau tautan.

## Tautan tanpa login

- Alamat berisi 256 bit acak. Database hanya menyimpan sidik SHA-256, jadi tautan lama tidak bisa ditampilkan lagi; buat ulang bila hilang.
- Tautan tutor berlaku 90 hari dan hanya membuka sesi tutor itu. Mengirim lagi tidak mematikan yang lama; semuanya mati lewat **Matikan semua tautan**, saat nomor WhatsApp tutor diganti, atau saat tutor dinonaktifkan. Sesi yang dipindah ke tutor lain langsung hilang dari tautan tutor lama.
- Tautan orang tua berlaku 90 hari, bisa dimatikan dari halaman rekap murid, dan otomatis mati bila nomor WhatsApp orang tua diganti. Isinya hanya anak tersebut, tanpa nama teman sekelas, nomor telepon, atau nominal.
- Siapa pun yang memegang tautan aktif bisa membukanya. Bila salah kirim, segera buat ulang atau matikan.
