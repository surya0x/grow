# Alur operasional les

Alurnya mengikuti pola kerja yang dijelaskan blajar.site di halaman publiknya. Kode, tampilan, dan teks di sini dibuat sendiri memakai desain Grow.

```mermaid
flowchart TD
  A[Data tutor dan murid] --> B[Jadwal kelas]
  B --> C{Bentrok?}
  C -- ya --> B
  C -- tidak --> D[Kelas berlangsung]
  D --> E[Tutor isi laporan lewat tautan]
  E --> F[Orang tua baca rekap lewat tautan]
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
| Tutor mengisi laporan tanpa login | Tautan `/laporan/…` untuk satu sesi, sekali pakai |
| Orang tua melihat rekap | Tautan `/rekap/…` untuk satu murid |
| Kuota pertemuan berkurang otomatis | Paket per murid; hadir dan tanpa kabar memakai kuota, izin tidak |
| Tagihan saat kuota habis, PDF dan WhatsApp | **Tagihan**; bisa juga ditagih di awal paket |
| Kas masuk dan keluar, grafik enam bulan | **Keuangan** |
| Honor dari sesi yang diajar | **Honor tutor**, per bulan |

Tidak dibuat: langganan aplikasi, masa coba, referral, dan banyak lembaga, karena Grow hanya satu bimbel. Pesan WhatsApp dibuka siap kirim, bukan terkirim otomatis. Pembayaran ditandai manual.

## Aturan yang dijaga database

- Laporan, pengurangan kuota, dan tagihan disimpan dalam satu transaksi. Klik ganda tidak menghasilkan tagihan atau pembayaran ganda.
- Honor memakai tarif tutor saat laporan diisi. Sesi yang semua muridnya izin tidak menghasilkan honor.
- Catatan kas tidak diedit atau dihapus, hanya dibatalkan. Membatalkan pembayaran membuka kembali tagihan atau honornya.
- Seluruh tabel menutup akses kunci publik. Data hanya lewat server setelah pemeriksaan admin atau tautan.

## Tautan tanpa login

- Alamat berisi 256 bit acak. Database hanya menyimpan sidik SHA-256, jadi tautan lama tidak bisa ditampilkan lagi; buat ulang bila hilang.
- Tautan tutor berlaku sampai tujuh hari setelah kelas dan mati setelah laporan terkirim, kelas dipindah, atau dibatalkan.
- Tautan orang tua berlaku 90 hari dan bisa dimatikan dari halaman murid. Isinya hanya anak tersebut, tanpa nama teman sekelas, nomor telepon, atau nominal.
- Siapa pun yang memegang tautan aktif bisa membukanya. Bila salah kirim, segera buat ulang atau matikan.
