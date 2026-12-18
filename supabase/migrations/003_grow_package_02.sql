-- Paket asli: soal/tryout-matematika-smp-02.md dan naskah kunci pasangannya.
-- Paket ini tersedia untuk penjadwalan; tingkat kesulitan belum dikalibrasi lewat uji coba siswa.
insert into public.packages (id, title, subject, duration_minutes, published, items)
values (
  'matematika-smp-02', 'Matematika — Paket 02', 'Matematika', 75, true,
  $package$
[
  {
    "number": 1,
    "type": "single",
    "topic": "Pecahan dan persentase",
    "prompt": "Setelah pembatalan, panitia membuka pendaftaran tambahan khusus pelajar. Berapa pelajar tambahan paling sedikit yang harus mendaftar agar pelajar merupakan sedikitnya 40% dari seluruh pendaftar yang masih terdaftar?",
    "stimulus": "**Pendaftaran lokakarya**\n\nAda 320 pendaftar lokakarya. Sebanyak 3/8 dari pendaftar awal adalah pelajar, dan sisanya bukan pelajar. Sebelum pendaftaran ditutup, 15% dari pendaftar pelajar dan 10% dari pendaftar bukan pelajar membatalkan keikutsertaan.",
    "options": ["11 pelajar","18 pelajar","20 pelajar","26 pelajar"],
    "key": [1],
    "explanation": "Awalnya ada `320 × 3/8 = 120` pelajar dan 200 bukan pelajar. Setelah pembatalan, tersisa `120 × 0,85 = 102` pelajar dan `200 × 0,90 = 180` bukan pelajar. Agar 40% pendaftar adalah pelajar, perbandingan pelajar terhadap bukan pelajar harus sekurang-kurangnya 40 : 60 = 2 : 3. Dengan 180 bukan pelajar, dibutuhkan minimal `180 × 2/3 = 120` pelajar. Jadi perlu **18 pelajar tambahan**."
  },
  {
    "number": 2,
    "type": "multiple",
    "topic": "Pecahan dan persentase",
    "prompt": "Pilih semua pernyataan yang benar tentang dampak pembatalan pendaftaran.",
    "stimulus": "**Pendaftaran lokakarya**\n\nAda 320 pendaftar lokakarya. Sebanyak 3/8 dari pendaftar awal adalah pelajar, dan sisanya bukan pelajar. Sebelum pendaftaran ditutup, 15% dari pendaftar pelajar dan 10% dari pendaftar bukan pelajar membatalkan keikutsertaan.",
    "options": ["Tepat 12% dari jumlah pendaftar awal membatalkan keikutsertaan.","Lebih dari separuh pendaftar yang membatalkan keikutsertaan berasal dari kelompok bukan pelajar.","Proporsi pelajar di antara seluruh pendaftar meningkat setelah pembatalan.","Jika kedua kelompok masing-masing berkurang 10% dari jumlah awalnya, proporsi pelajar akan tetap 3/8."],
    "key": [1,3],
    "explanation": "Pembatalan terjadi pada 18 pelajar dan 20 bukan pelajar. Jumlahnya 38, sehingga `38/320 = 11,875%`, bukan tepat 12% (A salah). Karena `20 > 38/2`, lebih dari separuh berasal dari kelompok bukan pelajar (B). Proporsi pelajar turun dari `120/320 = 37,5%` menjadi `102/282`, sekitar 36,2% (C salah). Jika kedua kelompok sama-sama dikalikan 0,90, perbandingan bagian terhadap total tidak berubah (D)."
  },
  {
    "number": 3,
    "type": "category",
    "topic": "Persamaan dan pertidaksamaan linear",
    "prompt": "Pada papan pajang selebar 70 cm, foto selebar 8 cm dipasang berjajar dalam satu baris. Jarak antarfoto yang bersebelahan 2 cm, dan di ujung kiri serta kanan harus tersisa ruang kosong masing-masing sekurang-kurangnya 4 cm.",
    "options": ["Tujuh foto akan muat jika ruang kosong pada kedua ujung masing-masing dikurangi menjadi 2 cm.","Jika enam foto dipasang dengan ruang kosong yang sama di kedua ujung, ruang kosong tiap ujung adalah 6 cm.","Enam foto selebar 9 cm juga muat jika jarak antarfoto tetap 2 cm dan tiap ujung tetap menyisakan paling sedikit 4 cm."],
    "key": [1,0,1],
    "explanation": "Lebar untuk n foto adalah `8n + 2(n−1)` cm sebelum ruang di kedua ujung ditambahkan. Tujuh foto dengan ruang ujung masing-masing 2 cm perlu `56 + 12 + 4 = 72` cm, jadi tidak muat. Enam foto memakai `48 + 10 = 58` cm; sisa 12 cm berarti 6 cm per ujung jika dipasang simetris. Enam foto selebar 9 cm dengan ruang ujung paling sedikit 4 cm perlu `54 + 10 + 8 = 72` cm, sehingga juga tidak muat."
  },
  {
    "number": 4,
    "type": "multiple",
    "topic": "Barisan dan deret",
    "prompt": "Kursi di aula disusun dalam 10 baris. Banyak kursi bertambah dengan selisih tetap dari satu baris ke baris berikutnya. Baris ke-1 sampai ke-4 berisi total 64 kursi, sedangkan baris ke-5 sampai ke-8 berisi total 96 kursi. Pilih semua pernyataan yang benar.",
    "options": ["Baris pertama berisi 13 kursi.","Di antara delapan baris pertama, tepat dua baris berisi 21 kursi atau lebih.","Baris ke-9 berisi 8 kursi lebih banyak daripada baris ke-5.","Sepuluh baris itu menyediakan 220 kursi."],
    "key": [0,2,3],
    "explanation": "Setiap baris pada kelompok kedua berjarak empat nomor dari pasangannya di kelompok pertama. Jika beda baris adalah d, selisih jumlah kedua kelompok `4 × 4d = 32`, sehingga `d = 2`. Empat baris pertama memberi `4a + 12 = 64`, jadi suku pertama `a = 13` (A). Baris ke-5 sampai ke-8 masing-masing berisi 21, 23, 25, dan 27 kursi, jadi ada empat, bukan dua (B salah). Baris ke-9 berisi 29, selisih 8 dari baris ke-5 (C). Baris ke-10 berisi 31; totalnya `64 + 96 + 29 + 31 = 220` (D)."
  },
  {
    "number": 5,
    "type": "category",
    "topic": "Barisan dan deret",
    "prompt": "Tio menggambar motif ranting dalam lima tahap. Pada setiap tahap setelah tahap pertama, jumlah motif baru yang ia gambar adalah tiga kali jumlah motif baru pada tahap sebelumnya. Setelah tiga tahap, jumlah motif yang sudah digambar adalah 26.",
    "options": ["Jumlah motif dari tahap ke-1 sampai ke-4 tepat tiga kali jumlah motif dari tahap ke-1 sampai ke-3.","Pada tahap ketiga, Tio menggambar 18 motif baru.","Jumlah motif baru pada tahap kelima lebih banyak daripada jumlah motif dari empat tahap pertama digabung."],
    "key": [1,0,0],
    "explanation": "Jika tahap pertama menghasilkan a motif, tiga tahap pertama memberikan `a + 3a + 9a = 13a = 26`, jadi `a = 2`. Banyak motif baru per tahap adalah 2, 6, 18, 54, dan 162. Empat tahap pertama menghasilkan `26 + 54 = 80`, bukan `3 × 26 = 78`. Tahap ketiga menghasilkan 18 motif, dan 162 pada tahap kelima melebihi 80 pada empat tahap pertama."
  },
  {
    "number": 6,
    "type": "single",
    "topic": "Bentuk aljabar",
    "prompt": "Pada rancangan pertama, ada x rak dan tiap rak memuat `(x + 6)` kartu. Pada rancangan kedua, ada `(x + 2)` rak dan tiap rak memuat `(x + 3)` kartu. Rancangan pertama memuat 7 kartu lebih banyak daripada rancangan kedua secara keseluruhan. Berapa kartu yang dimuat tiap rak pada rancangan kedua?",
    "options": ["13 kartu","15 kartu","16 kartu","19 kartu"],
    "key": [2],
    "explanation": "Selisih banyak kartu adalah `x(x+6) − (x+2)(x+3) = (x²+6x) − (x²+5x+6) = x−6`. Karena selisihnya 7, diperoleh `x = 13`. Kapasitas satu rak pada rancangan kedua adalah `x + 3 = 16` kartu."
  },
  {
    "number": 7,
    "type": "category",
    "topic": "Fungsi linear",
    "prompt": "Ketinggian rel h (cm) merupakan fungsi linear dari koordinat mendatar x (m). Untuk setiap pergeseran 6 m ke kanan, rel turun 15 cm. Pada x = 4, tinggi rel 125 cm.",
    "options": ["Pada x = 10, tinggi rel adalah 110 cm.","Dua titik dengan perbedaan tinggi 35 cm terpisah 14 m secara mendatar.","Fungsi ketinggian rel adalah `h(x) = 125 − 2,5x`."],
    "key": [0,0,1],
    "explanation": "Gradiennya `−15/6 = −2,5` cm per meter ke kanan. Pada x = 10, tinggi berkurang 15 cm dari 125, sehingga menjadi 110 cm. Perbedaan tinggi 35 cm setara dengan jarak mendatar `35/2,5 = 14` m. Nilai 125 berlaku pada x = 4, bukan x = 0; fungsinya `h(x) = 125 − 2,5(x−4) = 135 − 2,5x`."
  },
  {
    "number": 8,
    "type": "single",
    "topic": "Persamaan dan pertidaksamaan linear",
    "prompt": "Operator mencatat isi bak tepat pada setiap menit bulat, termasuk saat pompa dinyalakan (menit ke-0). Pada berapa waktu pencatatan isi bak A masih sekurang-kurangnya 32 liter dan tidak lebih dari isi bak B?",
    "stimulus": "**Dua bak penyimpanan air**\n\nSaat kedua pompa dinyalakan, bak A berisi 112 liter dan bak B berisi 40 liter. Pompa pertama mengeluarkan 8 liter per menit dari A, sedangkan pompa kedua memasukkan 4 liter per menit ke B. Waktu dihitung sejak kedua pompa dinyalakan. Tidak ada aliran lain dan tidak ada air yang meluap selama pengamatan. Pengamatan berakhir paling lambat saat bak A kosong.",
    "options": ["4 waktu pencatatan","6 waktu pencatatan","7 waktu pencatatan","5 waktu pencatatan"],
    "key": [3],
    "explanation": "Pada menit ke-t, isi A adalah `112−8t`, sedangkan B `40+4t`. Syarat `112−8t ≥ 32` memberi `t ≤ 10`. Syarat `112−8t ≤ 40+4t` memberi `t ≥ 6`. Jadi waktu yang memenuhi adalah menit ke-6, 7, 8, 9, dan 10, seluruhnya **5 waktu pencatatan**."
  },
  {
    "number": 9,
    "type": "single",
    "topic": "Sistem persamaan linear",
    "prompt": "Di koperasi, tiga buku tulis dan dua pulpen berharga Rp32.000. Dita membeli dua buku tulis dan tiga pulpen serta membayar Rp21.000 setelah potongan Rp7.000 untuk seluruh belanja itu. Berapa uang kembalian untuk pembelian satu buku tulis dan dua pulpen tanpa potongan jika pembeli menyerahkan uang Rp20.000?",
    "options": ["Rp4.000","Rp5.000","Rp8.000","Rp12.000"],
    "key": [0],
    "explanation": "Misalkan b dan p adalah harga satu buku dan satu pulpen dalam ribuan rupiah. Diperoleh `3b + 2p = 32` dan `2b + 3p = 21 + 7 = 28`. Jika dijumlahkan, `5b + 5p = 60` sehingga `b + p = 12`. Substitusi ke `3b + 2p = 32` memberi `b = 8` dan `p = 4`. Barang yang dibeli berharga `8 + 2×4 = 16` ribu rupiah, jadi kembaliannya **Rp4.000**."
  },
  {
    "number": 10,
    "type": "category",
    "topic": "Fungsi linear",
    "prompt": "Nilai ketiga pernyataan berikut untuk aliran pompa yang tidak berubah sejak awal.",
    "stimulus": "**Dua bak penyimpanan air**\n\nSaat kedua pompa dinyalakan, bak A berisi 112 liter dan bak B berisi 40 liter. Pompa pertama mengeluarkan 8 liter per menit dari A, sedangkan pompa kedua memasukkan 4 liter per menit ke B. Waktu dihitung sejak kedua pompa dinyalakan. Tidak ada aliran lain dan tidak ada air yang meluap selama pengamatan. Pengamatan berakhir paling lambat saat bak A kosong.",
    "options": ["Pada menit ke-0, isi A tepat tiga kali isi B.","Rata-rata isi kedua bak turun dari 76 liter pada awal pengamatan menjadi 66 liter pada menit ke-5.","Nilai isi A dikurangi isi B berkurang 12 liter setiap menit."],
    "key": [1,0,0],
    "explanation": "Isi awal A adalah 112 liter, bukan `3 × 40 = 120` liter. Rata-rata isi awal adalah `(112 + 40)/2 = 76` liter. Pada menit ke-5, isinya 72 dan 60 liter, dengan rata-rata 66 liter. Fungsi isi A dikurangi isi B adalah `(112−8t) − (40+4t) = 72−12t`, yang berkurang 12 liter per menit."
  },
  {
    "number": 11,
    "type": "multiple",
    "topic": "Fungsi linear",
    "prompt": "Pada pengamatan ini, tepat setelah pencatatan menit ke-5, aliran masuk ke B dialihkan ke A. Laju aliran masuk tetap 4 liter per menit. Pompa yang mengeluarkan air dari A tetap berjalan seperti semula. Pilih semua pernyataan yang benar.",
    "stimulus": "**Dua bak penyimpanan air**\n\nSaat kedua pompa dinyalakan, bak A berisi 112 liter dan bak B berisi 40 liter. Pompa pertama mengeluarkan 8 liter per menit dari A, sedangkan pompa kedua memasukkan 4 liter per menit ke B. Waktu dihitung sejak kedua pompa dinyalakan. Tidak ada aliran lain dan tidak ada air yang meluap selama pengamatan. Pengamatan berakhir paling lambat saat bak A kosong.",
    "options": ["Pada menit ke-6, bak A berisi 64 liter.","Pada menit ke-8, isi kedua bak sama banyak.","Total isi kedua bak pada menit ke-10 sama seperti jika aliran masuk tidak dialihkan.","Antara menit ke-5 dan ke-8, isi bak A berkurang 20 liter."],
    "key": [1,2],
    "explanation": "Pada menit ke-5, isinya 72 liter di A dan 60 di B. Setelah itu, isi A turun `8−4 = 4` liter per menit dan isi B tetap. Maka isi A pada menit ke-6 adalah 68 liter (A salah). Pada menit ke-8, isi A `72−3×4 = 60` liter, sama dengan B (B). Laju perubahan gabungan tetap `4−8 = −4` liter per menit, sehingga pengalihan tidak mengubah total pada menit ke-10 (C). Isi A turun 12 liter antara menit ke-5 dan ke-8, bukan 20 liter (D salah)."
  },
  {
    "number": 12,
    "type": "single",
    "topic": "Sudut segitiga",
    "prompt": "Pada segitiga ABC, sisi AB diperpanjang melewati B hingga titik D. Sudut luar ∠CBD besarnya tiga kali ∠BAC. Sudut dalam ∠ACB besarnya 24° lebih besar daripada ∠BAC. Berapa besar ∠ABC?",
    "options": ["72°","96°","108°","132°"],
    "key": [2],
    "explanation": "Misalkan ∠BAC = x. Sudut luar ∠CBD sama dengan jumlah dua sudut dalam yang tidak bersebelahan dengannya, yaitu `x + (x + 24°)`. Maka `3x = 2x + 24°`, jadi `x = 24°` dan ∠CBD = 72°. Karena ∠ABC dan ∠CBD berpelurus, ∠ABC adalah `180° − 72° = 108°`."
  },
  {
    "number": 13,
    "type": "single",
    "topic": "Kelipatan persekutuan terkecil",
    "prompt": "Seorang kurator memiliki lebih dari 160 tetapi kurang dari 250 kartu. Saat kartu dikelompokkan per 18, tersisa 6 kartu. Saat dikelompokkan per 24, juga tersisa 6 kartu. Jika satu map dapat menampung paling banyak 18 kartu, berapa map paling sedikit yang diperlukan untuk menyimpan semua kartu?",
    "options": ["12 map","13 map","14 map","15 map"],
    "key": [1],
    "explanation": "Banyak kartu setelah dikurangi 6 adalah kelipatan bersama 18 dan 24. KPK kedua bilangan adalah 72. Satu-satunya kelipatan 72 di antara 154 dan 244 adalah 216, jadi ada `216 + 6 = 222` kartu. Dua belas map menampung 216 kartu; 6 kartu tersisa memerlukan satu map lagi, sehingga diperlukan **13 map**."
  },
  {
    "number": 14,
    "type": "multiple",
    "topic": "Rasio dan perbandingan",
    "prompt": "Dina dapat memasang 36 label dalam 12 menit. Santi dapat memasang 40 label dalam 20 menit. Laju kerja masing-masing tetap. Mereka membagi tugas memasang 150 label dan mulai bersama, kecuali jika dinyatakan lain. Pilih semua pernyataan yang benar.",
    "options": ["Jika keduanya selesai pada waktu yang sama, Dina mendapat bagian 90 label.","Jika keduanya selesai pada waktu yang sama, mereka bekerja selama 25 menit.","Jika Santi mulai 5 menit setelah Dina tetapi mereka harus selesai pada waktu yang sama, Dina harus memasang 96 label.","Jika tugas dibagi sama rata, Santi selesai 10 menit setelah Dina."],
    "key": [0,2],
    "explanation": "Laju Dina dan Santi adalah 3 dan 2 label per menit. Jika mulai dan selesai bersama, pembagiannya 3 : 2, jadi Dina memasang `150 × 3/5 = 90` label dan waktu kerjanya 30 menit (A benar, B salah). Jika Santi mulai 5 menit kemudian, selama 5 menit itu Dina memasang 15 label. Sisa 135 label dikerjakan bersama dalam `135/5 = 27` menit. Dina bekerja selama 32 menit dan memasang 96 label (C). Jika masing-masing memasang 75 label, waktunya 25 dan 37,5 menit, sehingga selisihnya 12,5 menit (D salah)."
  },
  {
    "number": 15,
    "type": "single",
    "topic": "Kesebangunan dan kekongruenan",
    "prompt": "Pada papan berbentuk segitiga PQR, panjang QR adalah 30 cm. Titik S pada sisi PQ dan titik T pada sisi PR dipilih agar ST sejajar QR. Diketahui PS = 12 cm dan SQ = 8 cm. Untuk melapisi ST, pita dipotong dengan tambahan panjang 1,5 cm pada setiap ujung. Berapa panjang pita yang dipotong?",
    "options": ["18 cm","19,5 cm","21 cm","24 cm"],
    "key": [2],
    "explanation": "Segitiga PST dan PQR sebangun karena `ST ∥ QR`. Panjang PQ adalah `12 + 8 = 20` cm, sehingga `ST/QR = PS/PQ = 12/20`. Maka `ST = 30 × 12/20 = 18` cm. Panjang pita dengan tambahan di kedua ujung adalah `18 + 2×1,5 = 21` cm."
  },
  {
    "number": 16,
    "type": "multiple",
    "topic": "Kesebangunan dan kekongruenan",
    "prompt": "Pada model segitiga ABC, panjang AB adalah 10 cm, ∠A = 40°, dan ∠B = 65°. Pilih semua segitiga yang pasti kongruen dengan model tersebut.",
    "options": ["Segitiga dengan sisi 10 cm yang mengapit sudut 40° dan 75°.","Segitiga dengan sudut 40° dan 65°, serta sisi di hadapan sudut 75° sepanjang 10 cm.","Segitiga dengan sudut 40°, 65°, dan 75° serta keliling dua kali keliling model.","Segitiga dengan sudut 40° dan 65° yang sisi terpanjangnya sama panjang dengan sisi terpanjang model."],
    "key": [1,3],
    "explanation": "Sudut C adalah `180° − 40° − 65° = 75°`; AB merupakan sisi di hadapan sudut itu dan merupakan sisi terpanjang. Pada A, sisi 10 cm justru berada di hadapan 65°, sehingga korespondensi sisinya tidak sama. B memiliki sudut yang sama dan sisi bersesuaian 10 cm, jadi kongruen. C hanya sebangun, dengan faktor skala 2. D sebangun karena sudutnya sama dan faktor skalanya 1 karena sisi terpanjang bersesuaian sama panjang; maka D kongruen."
  },
  {
    "number": 17,
    "type": "single",
    "topic": "Teorema Pythagoras",
    "prompt": "Panjang satu kabel yang tersedia adalah 30 m. Kabel dipasang lurus dari A ke B, dengan tambahan 1 m di masing-masing ujung untuk penyambungan. Berapa meter panjang kabel yang tidak diperlukan?",
    "stimulus": "**Peta taman belajar**\n\nPeta menggunakan koordinat Kartesius. Satu satuan pada setiap sumbu mewakili 2,5 meter. Pos A berada di (−4, −1) dan pos B di (2, 7).",
    "options": ["1 m","2 m","3 m","5 m"],
    "key": [2],
    "explanation": "Selisih koordinat A dan B adalah 6 satuan pada sumbu x dan 8 satuan pada sumbu y. Jarak lurusnya `√(6²+8²) = 10` satuan, atau 25 m. Dengan dua tambahan masing-masing 1 m, panjang yang dibutuhkan 27 m. Sisa kabel `30−27 = 3` m."
  },
  {
    "number": 18,
    "type": "category",
    "topic": "Teorema Pythagoras",
    "prompt": "Pengelola ingin memasang lampu di sumbu y. Jarak lurus lampu ke A harus sama dengan jarak lurus lampu ke B.",
    "stimulus": "**Peta taman belajar**\n\nPeta menggunakan koordinat Kartesius. Satu satuan pada setiap sumbu mewakili 2,5 meter. Pos A berada di (−4, −1) dan pos B di (2, 7).",
    "options": ["Titik (0, 3) memenuhi syarat.","Hanya ada satu titik pada sumbu y yang memenuhi syarat.","Titik yang memenuhi syarat berjarak lebih dari 5 m dari titik asal."],
    "key": [1,0,0],
    "explanation": "Untuk posisi `(0,y)`, kuadrat jarak pada peta ke A dan B masing-masing `16 + (y+1)²` dan `4 + (y−7)²`. Menyamakan keduanya memberi `16y = 36`, jadi `y = 2,25` adalah satu-satunya solusi dan `(0,3)` tidak memenuhi syarat. Jaraknya dari titik asal adalah `2,25 × 2,5 = 5,625` m, lebih dari 5 m."
  },
  {
    "number": 19,
    "type": "single",
    "topic": "Operasi bilangan dan estimasi biaya",
    "prompt": "Tiga gulungan kain berbobot 0,60 kg, 0,75 kg, dan 1,20 kg akan dikirim ke alamat yang sama. Satu paket boleh berisi lebih dari satu gulungan, tetapi gulungan tidak boleh dipotong. Kemasan menambah 0,20 kg pada setiap paket. Batas berat tiap paket termasuk kemasan adalah 2 kg. Tarif per paket Rp12.000 untuk 1 kg pertama, ditambah Rp5.000 untuk setiap tambahan 0,5 kg atau bagian dari 0,5 kg. Berapa biaya pengiriman paling kecil?",
    "options": ["Rp29.000","Rp34.000","Rp39.000","Rp41.000"],
    "key": [1],
    "explanation": "Ketiga gulungan tidak muat dalam satu paket. Berat pasangan 0,60 dan 1,20 kg setelah dikemas tepat 2 kg; tarifnya Rp22.000. Gulungan lain menjadi paket 0,95 kg dengan tarif Rp12.000, sehingga totalnya **Rp34.000**. Pasangan 0,60 dan 0,75 kg akan menjadi 1,55 kg dan berbiaya Rp22.000, ditambah Rp17.000 untuk paket 1,40 kg, total Rp39.000. Pasangan 0,75 dan 1,20 kg melebihi batas jika dikemas bersama. Tiga paket terpisah berbiaya `12.000 + 12.000 + 17.000 = 41.000` rupiah."
  },
  {
    "number": 20,
    "type": "multiple",
    "topic": "Luas dan keliling bangun datar",
    "prompt": "Panggung persegi panjang berukuran 16 m × 10 m. Sebuah potongan persegi panjang 6 m × 4 m diambil dari salah satu sudut untuk menyediakan ruang bagi hidran. Potongan mengikuti tepi panggung pada kedua sisi sudut itu, dengan sisi 6 m searah sisi panggung yang panjangnya 16 m. Pilih semua pernyataan yang benar.",
    "options": ["Luas panggung yang tersisa adalah 136 m².","Setelah dipotong, keliling panggung berkurang 20 m.","Jika sisi potongan yang semula 6 m diperpanjang menjadi 7 m dan sisi lainnya tetap, luas panggung yang tersisa berkurang lagi 4 m².","Jika sisi potongan yang semula 6 m diperpanjang menjadi 7 m dan sisi lainnya tetap, keliling panggung yang tersisa adalah 52 m."],
    "key": [0,2,3],
    "explanation": "Luas sisa `16 × 10 − 6 × 4 = 136 m²` (A). Potongan di sudut mengganti dua ruas tepi lama sepanjang 6 m dan 4 m dengan dua ruas baru dengan panjang yang sama. Karena itu keliling tidak berkurang (B salah). Memperpanjang sisi potongan dari 6 ke 7 m mengambil `1 × 4 = 4 m²` lagi (C). Keliling tetap sama dengan keliling persegi panjang semula, `2(16+10) = 52` m (D)."
  },
  {
    "number": 21,
    "type": "category",
    "topic": "Luas permukaan bangun ruang",
    "prompt": "Sebuah kubus padat berusuk 8 cm. Sebuah kubus kecil berusuk 2 cm dipotong dari salah satu sudutnya, dengan tiga sisi kubus kecil berimpit dengan tiga sisi luar kubus besar.",
    "options": ["Luas permukaan benda yang tersisa sama dengan luas permukaan kubus besar sebelum dipotong.","Luas seluruh bidang baru yang terbuka akibat potongan di sudut adalah 12 cm².","Jika potongan yang sama dibuat di tengah salah satu sisi kubus besar tanpa menyentuh rusuk, bukan di sudut, luas permukaan benda yang tersisa akan bertambah 12 cm² dari luas semula."],
    "key": [0,0,1],
    "explanation": "Di sudut, tiga bidang luar 2 cm × 2 cm hilang dan digantikan tiga bidang baru dengan ukuran yang sama. Bidang baru luasnya `3 × 4 = 12 cm²`, sehingga luas total tidak berubah. Potongan di tengah sisi menghilangkan satu bidang luar dan membuka lima bidang baru, maka penambahan luas adalah `(5−1) × 4 = 16 cm²`, bukan 12 cm²."
  },
  {
    "number": 22,
    "type": "multiple",
    "topic": "Transformasi geometri",
    "prompt": "Pos A dan B diputar 90° searah jarum jam dengan pusat di titik asal. Hasil putaran lalu didilatasi dengan faktor skala 2, juga berpusat di titik asal. Pilih semua pernyataan yang benar.",
    "stimulus": "**Peta taman belajar**\n\nPeta menggunakan koordinat Kartesius. Satu satuan pada setiap sumbu mewakili 2,5 meter. Pos A berada di (−4, −1) dan pos B di (2, 7).",
    "options": ["Bayangan akhir A adalah (−2, 8).","Bayangan akhir B berada di kuadran IV.","Bayangan akhir titik tengah AB adalah (6, −2).","Jarak lurus antara kedua bayangan akhir adalah 50 m."],
    "key": [0,1,3],
    "explanation": "Rotasi memberi `(x,y) → (y,−x)`, lalu dilatasi menghasilkan `(2y,−2x)`. Bayangan A adalah `(−2,8)` (A), dan bayangan B `(14,−4)` berada di kuadran IV (B). Titik tengah semula `(−1,3)` berubah menjadi `(6,2)`, bukan `(6,−2)` (C salah). Jarak semula 10 satuan atau 25 m. Rotasi tidak mengubah jarak dan dilatasi menjadikannya dua kali semula, yaitu 50 m (D)."
  },
  {
    "number": 23,
    "type": "single",
    "topic": "Luas permukaan bangun ruang",
    "prompt": "Wadah berbentuk tabung tanpa tutup memiliki diameter 14 cm dan tinggi 10 cm. Sisi luar selimut dan sisi luar alas akan dicat, kecuali pita selebar 2 cm yang melingkari selimut tepat di bawah bibir wadah. Luas bagian dalam dan ketebalan dinding diabaikan. Berapa luas bidang yang dicat?",
    "options": ["112π cm²","189π cm²","210π cm²","161π cm²"],
    "key": [3],
    "explanation": "Bagian selimut yang dicat tingginya `10−2 = 8` cm. Keliling tabung adalah `π × 14 = 14π` cm, jadi selimut yang dicat luasnya `14π × 8 = 112π cm²`. Alas berjari-jari 7 cm menambah luas `π × 7² = 49π cm²`. Total luas yang dicat `112π + 49π = 161π cm²`."
  },
  {
    "number": 24,
    "type": "single",
    "topic": "Volume bangun ruang",
    "prompt": "Wadah tegak berbentuk balok memiliki dasar 50 cm × 40 cm. Mula-mula kedalaman air 18 cm. Setelah dua benda dicelupkan seluruhnya, kedalaman air menjadi 23 cm dan tidak ada air yang tumpah. Kedua benda padat dan tidak menyerap air. Salah satu benda berbentuk kubus dengan panjang rusuk 10 cm. Berapa volume benda yang lain?",
    "options": ["5 liter","9 liter","10 liter","11 liter"],
    "key": [1],
    "explanation": "Kenaikan permukaan air 5 cm berarti kedua benda memindahkan `50 × 40 × 5 = 10.000 cm³` air, sama dengan jumlah volume kedua benda. Kubus mempunyai volume `10³ = 1.000 cm³`. Benda lainnya bervolume `10.000−1.000 = 9.000 cm³ = 9` liter."
  },
  {
    "number": 25,
    "type": "category",
    "topic": "Volume bangun ruang",
    "prompt": "Cetakan P berbentuk prisma tegak dengan alas segitiga siku-siku yang panjang kaki-kakinya 8 cm dan 6 cm. Tinggi prisma 15 cm. Cetakan Q berbentuk limas dengan alas persegi bersisi 12 cm dan tinggi limas 9 cm.",
    "options": ["Cetakan P menampung lebih banyak daripada cetakan Q.","Jika tinggi prisma P ditambah 3 cm tanpa mengubah alasnya, kedua cetakan menampung volume yang sama.","Jika sisi alas cetakan Q dibuat separuh panjang semula dan tingginya tetap, volumenya menjadi separuh volume awal."],
    "key": [1,0,1],
    "explanation": "Luas alas P `½ × 8 × 6 = 24 cm²`; volumenya `24 × 15 = 360 cm³`. Volume Q `⅓ × 12² × 9 = 432 cm³`, lebih besar daripada P. Tinggi P sebesar 18 cm akan memberi `24 × 18 = 432 cm³`. Jika sisi alas Q dibuat separuh, luas alasnya menjadi seperempat, sehingga volumenya juga menjadi seperempat selama tingginya tetap."
  },
  {
    "number": 26,
    "type": "category",
    "topic": "Volume bangun ruang",
    "prompt": "Di dalam kotak balok berukuran 30 cm × 20 cm × 20 cm (tinggi 20 cm), enam kaleng tabung tertutup diletakkan tegak di dasar kotak. Setiap kaleng berdiameter 10 cm dan tinggi 16 cm. Kaleng disusun tanpa tumpang tindih dalam dua baris, masing-masing tiga kaleng. Jika diperlukan, gunakan π ≈ 3,14.",
    "options": ["Lapisan kosong dari tinggi puncak kaleng hingga bagian atas kotak memiliki volume 2.400 cm³.","Total volume ruang dalam kotak yang tidak ditempati kaleng kurang dari 4 liter.","Jika keenam kaleng diganti dengan kaleng berdiameter sama dan masing-masing 2 cm lebih pendek, total volume ruang kosong bertambah 300π cm³."],
    "key": [0,1,0],
    "explanation": "Di atas kaleng terdapat lapisan kosong setinggi `20−16 = 4` cm, bervolume `30 × 20 × 4 = 2.400 cm³`. Volume ruang kosong seluruhnya `30 × 20 × 20 − 6 × π × 5² × 16 = 12.000 − 2.400π cm³`, sekitar 4.464 cm³ atau 4,464 liter, lebih dari 4 liter. Kaleng yang lebih pendek membebaskan `6 × π × 5² × 2 = 300π cm³` lagi."
  },
  {
    "number": 27,
    "type": "multiple",
    "topic": "Rata-rata, median, modus, dan jangkauan",
    "prompt": "Pilih semua pernyataan yang benar tentang data pengumpulan kertas.",
    "stimulus": "**Pengumpulan kertas untuk didaur ulang**\n\nTabel menunjukkan catatan awal berat kertas yang dikumpulkan per kelas. Setiap kelas seharusnya dicatat satu kali.\n\n| Berat (kg) | 4 | 6 | 8 | 10 | 12 |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: |\n| Banyak catatan | 2 | 5 | 4 | 3 | 2 |",
    "options": ["Jika semua nilai berat dikalikan dua, jangkauan juga menjadi dua kali semula.","Modus berat pada data awal adalah 8 kg.","Jika hanya kelas yang mengumpulkan sedikitnya 8 kg yang diperhitungkan, median kelompok tersebut adalah 10 kg.","Rata-rata berat pada data awal adalah 7,75 kg."],
    "key": [0,2,3],
    "explanation": "Jika semua nilai dikali dua, selisih maksimum dan minimum juga dikali dua (A). Berat 6 kg memiliki frekuensi tertinggi, 5, jadi modusnya 6 kg (B salah). Di antara sembilan data yang bernilai minimal 8 kg, data kelima adalah 10 kg, sehingga mediannya 10 kg (C). Jumlah berat `2×4 + 5×6 + 4×8 + 3×10 + 2×12 = 124` kg untuk 16 data. Rata-rata `124/16 = 7,75` kg (D)."
  },
  {
    "number": 28,
    "type": "category",
    "topic": "Rata-rata, median, modus, dan jangkauan",
    "prompt": "Dua kelas terlambat melaporkan hasil dan ternyata mengumpulkan berat kertas yang sama. Setelah kedua catatan ditambahkan ke data awal, rata-rata untuk seluruh kelas menjadi tepat 8 kg.",
    "stimulus": "**Pengumpulan kertas untuk didaur ulang**\n\nTabel menunjukkan catatan awal berat kertas yang dikumpulkan per kelas. Setiap kelas seharusnya dicatat satu kali.\n\n| Berat (kg) | 4 | 6 | 8 | 10 | 12 |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: |\n| Banyak catatan | 2 | 5 | 4 | 3 | 2 |",
    "options": ["Kedua kelas yang terlambat masing-masing mengumpulkan 10 kg.","Berat 10 kg menjadi satu-satunya modus data gabungan.","Pada data gabungan, tepat tujuh kelas mengumpulkan lebih banyak daripada median."],
    "key": [0,1,0],
    "explanation": "Data awal berisi 16 kelas dengan jumlah 124 kg. Jumlah baru `18 × 8 = 144` kg, sehingga dua kelas tambahan menyumbang 20 kg, masing-masing 10 kg. Berat 10 kg kini memiliki frekuensi 5, sama dengan 6 kg, sehingga keduanya menjadi modus. Data ke-9 dan ke-10 sama-sama 8 kg, jadi median 8 kg. Ada 5 kelas pada 10 kg dan 2 pada 12 kg, sehingga 7 kelas berada di atas median."
  },
  {
    "number": 29,
    "type": "single",
    "topic": "Rata-rata, median, modus, dan jangkauan",
    "prompt": "Gunakan kembali data awal. Dua catatan 6 kg ternyata berasal dari kelas yang sama. Keduanya diganti dengan satu catatan 12 kg untuk kelas itu. Bagaimana perubahan modus dan rata-rata?",
    "stimulus": "**Pengumpulan kertas untuk didaur ulang**\n\nTabel menunjukkan catatan awal berat kertas yang dikumpulkan per kelas. Setiap kelas seharusnya dicatat satu kali.\n\n| Berat (kg) | 4 | 6 | 8 | 10 | 12 |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: |\n| Banyak catatan | 2 | 5 | 4 | 3 | 2 |",
    "options": ["Modus tetap 6 kg dan rata-rata meningkat.","Modus menjadi 8 kg dan rata-rata tetap.","Modus menjadi 12 kg dan rata-rata menurun.","Modus menjadi 8 kg dan rata-rata meningkat."],
    "key": [3],
    "explanation": "Setelah koreksi, frekuensi untuk berat 4, 6, 8, 10, dan 12 kg berturut-turut adalah 2, 3, 4, 3, dan 3. Maka modus berubah dari 6 menjadi 8 kg. Jumlah berat tetap 124 kg, tetapi banyak catatan turun dari 16 ke 15, sehingga rata-rata meningkat."
  },
  {
    "number": 30,
    "type": "multiple",
    "topic": "Interpretasi dan perbandingan data",
    "prompt": "Pusat belajar membandingkan kehadiran sesi pagi dan siang sebelum dan setelah jadwal baru. Tabel menunjukkan jumlah yang hadir dan jumlah pendaftar pada tiap sesi. Pilih semua pernyataan yang benar.\n\n| Sesi | Sebelum: hadir / terdaftar | Sesudah: hadir / terdaftar |\n| --- | ---: | ---: |\n| Pagi | 72 / 80 | 19 / 20 |\n| Siang | 12 / 20 | 56 / 80 |",
    "options": ["Tingkat kehadiran sesi pagi naik 5 poin persentase.","Kenaikan tingkat kehadiran pada sesi siang lebih besar daripada pada sesi pagi, dalam poin persentase.","Tingkat kehadiran gabungan setelah perubahan adalah rata-rata sederhana dari 95% dan 70%.","Tingkat kehadiran gabungan turun 9 poin persentase meskipun tingkat kehadiran setiap sesi naik."],
    "key": [0,1,3],
    "explanation": "Sesi pagi naik dari `72/80 = 90%` ke `19/20 = 95%`; sesi siang dari `12/20 = 60%` ke `56/80 = 70%`. Jadi kenaikan pagi 5 poin persentase dan siang 10 poin (A dan B). Setelah perubahan, pendaftar pagi dan siang tidak sama banyak, sehingga tingkat gabungan adalah dari jumlah hadir dibagi jumlah pendaftar, bukan rata-rata sederhana kedua persentase (C salah). Gabungan turun dari `84/100 = 84%` ke `75/100 = 75%`, yaitu 9 poin persentase (D)."
  }
]
  $package$::jsonb
)
on conflict (id) do nothing;
