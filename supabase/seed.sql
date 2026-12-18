-- Paket asli: soal/tryout-matematika-smp-01.md dan naskah kunci pasangannya.
insert into public.packages (id, title, subject, duration_minutes, published, items)
values (
  'matematika-smp-01', 'Matematika — Paket 01', 'Matematika', 75, true,
  $package$
[
  {
    "number": 1,
    "type": "single",
    "topic": "Pecahan dan persentase",
    "prompt": "Setelah kebocoran ditutup, tangki harus berisi sekurang-kurangnya 5/6 kapasitasnya. Berapa liter air paling sedikit yang harus ditambahkan?",
    "options": [
      "10 liter",
      "11 liter",
      "21 liter",
      "30 liter"
    ],
    "key": [
      1
    ],
    "explanation": "Sesi pertama memakai `240 × 3/8 = 90` liter. Isi setelah penambahan adalah `240 − 90 + 60 = 210` liter. Setelah bocor tersisa `210 × 0,9 = 189` liter. Targetnya `240 × 5/6 = 200` liter, jadi perlu **11 liter**.",
    "stimulus": "**Persediaan air di stasiun pengisian**\n\nPagi hari, tangki berkapasitas 240 liter terisi penuh. Pada sesi pertama terpakai 3/8 dari isi awal. Sebelum sesi kedua, petugas menambah 60 liter. Selama sesi kedua belum ada pengambilan oleh pengunjung, tetapi kebocoran mengurangi 10% dari isi tangki tepat setelah penambahan. Petugas kemudian menutup kebocoran."
  },
  {
    "number": 2,
    "type": "multiple",
    "topic": "Pecahan dan persentase",
    "prompt": "Pilih semua pernyataan yang benar.",
    "options": [
      "Volume air yang bocor adalah 1/10 dari kapasitas tangki.",
      "Sebelum ditutup, kebocoran menghilangkan 8,75% dari volume awal pagi.",
      "Jika penambahan 60 liter dilakukan setelah kebocoran, dengan kebocoran tetap sebesar 10% dari isi saat itu, volume akhirnya menjadi 195 liter.",
      "Tanpa penambahan 60 liter, volume setelah kebocoran menjadi 129 liter."
    ],
    "key": [
      1,
      2
    ],
    "explanation": "Kebocoran mengurangi `10% × 210 = 21` liter, bukan 24 liter (A salah). Terhadap isi awal, `21/240 = 8,75%` (B benar). Jika penambahan ditunda sampai setelah kebocoran, hasilnya `150 × 0,9 + 60 = 195` liter (C benar). Jika tidak ditambah sama sekali, hasilnya `150 × 0,9 = 135` liter (D salah).",
    "stimulus": "**Persediaan air di stasiun pengisian**\n\nPagi hari, tangki berkapasitas 240 liter terisi penuh. Pada sesi pertama terpakai 3/8 dari isi awal. Sebelum sesi kedua, petugas menambah 60 liter. Selama sesi kedua belum ada pengambilan oleh pengunjung, tetapi kebocoran mengurangi 10% dari isi tangki tepat setelah penambahan. Petugas kemudian menutup kebocoran."
  },
  {
    "number": 3,
    "type": "category",
    "topic": "Persamaan dan pertidaksamaan linear",
    "prompt": "Sebuah alat sudah menghasilkan 6 rekaman sebelum mulai dipakai dalam sesi uji, lalu menghasilkan 4 rekaman baru per menit. Alat pembanding belum menghasilkan rekaman saat sesi dimulai, lalu menghasilkan 5 rekaman per menit. Untuk soal ini, waktu dihitung dalam menit bulat.",
    "options": [
      "Kedua alat mempunyai jumlah rekaman yang sama pada menit ke-6.",
      "Alat pembanding sudah unggul pada menit ke-5.",
      "Jika alat pertama memulai sesi dengan 9 rekaman dan lajunya tetap, waktu untuk menyamai jumlah rekamannya bertambah 3 menit."
    ],
    "key": [
      0,
      1,
      0
    ],
    "explanation": "Pada menit ke-t, jumlah rekaman adalah `6 + 4t` dan `5t`. Keduanya sama saat `t = 6`. Pada menit ke-5, alat pertama memiliki 26 rekaman dan pembanding hanya 25. Jika alat pertama mulai dengan 9 rekaman, kesamaan baru terjadi saat `9 + 4t = 5t`, yaitu menit ke-9, tiga menit lebih lambat."
  },
  {
    "number": 4,
    "type": "multiple",
    "topic": "Barisan dan deret",
    "prompt": "Robot memeriksa pipa selama beberapa giliran. Pada giliran ke-4 robot menempuh 19 m, dan pada giliran ke-9 menempuh 34 m. Jarak per giliran bertambah dengan selisih tetap. Pilih semua pernyataan yang benar.",
    "options": [
      "Jarak pada giliran pertama 10 m.",
      "Total jarak sampai akhir giliran ke-10 adalah 235 m.",
      "Total jarak dari giliran ke-4 sampai akhir giliran ke-9 adalah 159 m.",
      "Tepat pada akhir giliran ke-11, total jarak mencapai 300 m."
    ],
    "key": [
      0,
      1,
      2
    ],
    "explanation": "Beda barisan `(34 − 19)/5 = 3`, sehingga suku pertama `19 − 3×3 = 10` (A). Suku ke-10 adalah 37, jadi jumlah sepuluh suku `10(10+37)/2 = 235` (B). Suku ke-4 sampai ke-9 berjumlah `6(19+34)/2 = 159` (C). Suku ke-11 adalah 40; total menjadi 275, bukan 300 (D salah)."
  },
  {
    "number": 5,
    "type": "category",
    "topic": "Barisan dan deret",
    "prompt": "Empat kompartemen penyimpanan disusun dari yang terkecil ke terbesar. Kapasitas tiap kompartemen adalah dua kali kapasitas kompartemen sebelumnya. Jumlah kapasitas dua kompartemen terbesar 96 liter.",
    "options": [
      "Kapasitas kompartemen terkecil adalah 8 liter.",
      "Pelepasan kompartemen terbesar menyisakan lebih dari separuh kapasitas awal.",
      "Isi 72 liter dapat ditampung dalam tepat dua kompartemen tanpa ruang kosong."
    ],
    "key": [
      0,
      1,
      0
    ],
    "explanation": "Kapasitasnya x, 2x, 4x, 8x. Dari `12x = 96` diperoleh x = 8, sehingga kapasitasnya 8, 16, 32, dan 64 liter. Tanpa yang terbesar tersisa 56 liter, kurang dari separuh 120 liter. Kompartemen 8 dan 64 liter dapat menampung tepat 72 liter."
  },
  {
    "number": 6,
    "type": "single",
    "topic": "Bentuk aljabar",
    "prompt": "Sebuah bengkel menyiapkan dua papan persegi. Sisi papan besar `(x + 5)` cm dan sisi papan kecil `(x − 2)` cm, dengan `x > 2`. Luas papan besar melebihi luas papan kecil sebesar 161 cm². Berapa luas papan kecil?",
    "options": [
      "36 cm²",
      "49 cm²",
      "81 cm²",
      "64 cm²"
    ],
    "key": [
      3
    ],
    "explanation": "Selisih luas `((x+5) − (x−2))((x+5) + (x−2)) = 7(2x+3) = 161`. Maka `2x+3 = 23` dan `x = 10`. Luas papan kecil adalah `(10−2)² = 64 cm²`."
  },
  {
    "number": 7,
    "type": "category",
    "topic": "Fungsi linear",
    "prompt": "Pembacaan alat ukur y mengikuti fungsi linear terhadap panjang sebenarnya x, dengan satuan yang sama. Saat x = 10, alat membaca 13. Saat x = 30, alat membaca 37.",
    "options": [
      "Jika panjang sebenarnya naik 5 satuan, pembacaan alat naik 6 satuan.",
      "Selisih pembacaan alat dan panjang sebenarnya bertambah saat x bertambah.",
      "Pembacaan 61 berarti panjang sebenarnya 50 satuan."
    ],
    "key": [
      0,
      0,
      0
    ],
    "explanation": "Gradien `(37−13)/(30−10) = 1,2`. Fungsi ukurnya `y = 1,2x + 1`, sehingga kenaikan x sebesar 5 menaikkan y sebesar 6. Selisih `y − x = 0,2x + 1` bertambah saat x bertambah. Untuk pembacaan 61, `x = (61−1)/1,2 = 50`."
  },
  {
    "number": 8,
    "type": "single",
    "topic": "Persamaan dan pertidaksamaan linear",
    "prompt": "Paket peminjaman harus lebih murah di B daripada di A, dan biaya di B tidak boleh melebihi Rp52.000. Berapa lama peminjaman paling banyak yang memenuhi kedua syarat?",
    "options": [
      "12 hari",
      "13 hari",
      "14 hari",
      "15 hari"
    ],
    "key": [
      2
    ],
    "explanation": "B lebih murah ketika `30.000 + 1.500n < 18.000 + 2.500n`, jadi `n > 12`. Syarat biaya B memberi `1.500n ≤ 22.000`, atau maksimal 14 hari. Biaya pada 14 hari Rp51.000; pada 15 hari Rp52.500. Jadi **14 hari** adalah maksimum.",
    "stimulus": "**Meminjam alat rekam**\n\nUntuk peminjaman selama n hari (n bilangan bulat positif), Studio A memungut Rp18.000 ditambah Rp2.500 per hari. Studio B memungut Rp30.000 ditambah Rp1.500 per hari. Tidak ada potongan atau biaya lain, kecuali jika soal menyatakan sebaliknya."
  },
  {
    "number": 9,
    "type": "single",
    "topic": "Sistem persamaan linear",
    "prompt": "Panitia membeli 26 kartu masuk museum: kartu pelajar Rp12.000 dan kartu umum Rp20.000. Sebelum membayar, tiga kartu pelajar ditukar menjadi kartu umum. Setelah penukaran, total tagihan Rp432.000. Berapa kartu umum yang dipesan sebelum penukaran?",
    "options": [
      "9",
      "12",
      "15",
      "18"
    ],
    "key": [
      1
    ],
    "explanation": "Jika semua 26 kartu bertarif pelajar, biayanya Rp312.000. Setiap kartu umum menambah Rp8.000 terhadap patokan ini. Selisih Rp120.000 menunjukkan 15 kartu umum **setelah** penukaran. Sebelumnya ada `15 − 3 = 12` kartu umum."
  },
  {
    "number": 10,
    "type": "category",
    "topic": "Fungsi linear",
    "prompt": "Gunakan stimulus **Meminjam alat rekam**.",
    "options": [
      "Untuk tepat 12 hari, kedua studio mengenakan biaya yang sama.",
      "Pada anggaran Rp50.000, A dapat dipakai paling banyak 13 hari.",
      "Untuk 16 hari, biaya di A lebih mahal Rp4.000 daripada di B."
    ],
    "key": [
      0,
      1,
      0
    ],
    "explanation": "Untuk 12 hari kedua tarif Rp48.000. Di A, 13 hari berbiaya Rp50.500, jadi anggaran Rp50.000 hanya cukup untuk paling banyak 12 hari. Untuk 16 hari, tarif A Rp58.000 dan B Rp54.000, selisih Rp4.000.",
    "stimulus": "**Meminjam alat rekam**\n\nUntuk peminjaman selama n hari (n bilangan bulat positif), Studio A memungut Rp18.000 ditambah Rp2.500 per hari. Studio B memungut Rp30.000 ditambah Rp1.500 per hari. Tidak ada potongan atau biaya lain, kecuali jika soal menyatakan sebaliknya."
  },
  {
    "number": 11,
    "type": "multiple",
    "topic": "Fungsi linear",
    "prompt": "Gunakan stimulus **Meminjam alat rekam**.\n\nKhusus pekan promosi, A memberi potongan tetap Rp5.000 jika peminjaman minimal 10 hari. B tidak mengubah tarif. Pilih semua pernyataan yang benar.",
    "options": [
      "Biaya di A untuk 10 hari lebih rendah daripada untuk 9 hari.",
      "Biaya kedua studio sama untuk peminjaman 16 hari.",
      "B mulai lebih murah daripada A pada lama peminjaman 17 hari.",
      "Dengan anggaran Rp55.000, lama maksimum di kedua studio sama."
    ],
    "key": [
      0,
      3
    ],
    "explanation": "Tarif A untuk 9 hari Rp40.500, sementara 10 hari dengan diskon Rp38.000 (A benar). Untuk n ≥ 10, tarif A menjadi `13.000 + 2.500n`; disamakan dengan tarif B, hasilnya n = 17. Jadi tarif tidak sama di hari ke-16 dan B baru lebih murah mulai 18 hari (B dan C salah). Dengan Rp55.000, di A maupun B maksimal 16 hari; 17 hari berbiaya Rp55.500 di keduanya (D benar).",
    "stimulus": "**Meminjam alat rekam**\n\nUntuk peminjaman selama n hari (n bilangan bulat positif), Studio A memungut Rp18.000 ditambah Rp2.500 per hari. Studio B memungut Rp30.000 ditambah Rp1.500 per hari. Tidak ada potongan atau biaya lain, kecuali jika soal menyatakan sebaliknya."
  },
  {
    "number": 12,
    "type": "single",
    "topic": "Sudut segitiga",
    "prompt": "Pada segitiga ABC, ∠ABC = 52° dan ∠ACB = 74°. Titik D terletak di sisi BC sehingga ruas AD membagi ∠BAC menjadi dua sama besar. Berapa besar ∠ADC?",
    "options": [
      "74°",
      "79°",
      "83°",
      "101°"
    ],
    "key": [
      1
    ],
    "explanation": "Sudut A adalah `180° − 52° − 74° = 54°`. Karena AD membaginya dua, ∠DAC = 27°. Pada segitiga ADC, ∠ADC = `180° − 27° − 74° = 79°`."
  },
  {
    "number": 13,
    "type": "single",
    "topic": "Kelipatan persekutuan terkecil",
    "prompt": "Di awal lintasan, roda A dan B sama-sama menyentuh tanah pada tanda cat di tepi masing-masing. Keliling roda A 84 cm dan roda B 126 cm. Keduanya menggelinding tanpa selip di lintasan lurus. Tanda cat masing-masing dihitung menyentuh tanah kembali setiap roda menyelesaikan satu atau lebih putaran penuh. Berapa posisi pertama setelah 10 m tempat kedua tanda dapat menyentuh tanah pada jarak yang sama dari garis awal?",
    "options": [
      "10,08 m",
      "10,26 m",
      "10,50 m",
      "12,60 m"
    ],
    "key": [
      0
    ],
    "explanation": "Kedua roda kembali ke posisi tanda cat pada kelipatan KPK(84, 126) = 252 cm dari garis awal. Kelipatan berurutan yang mengapit 1.000 cm adalah 756 cm dan 1.008 cm. Jadi posisi pertama yang memenuhi adalah **10,08 m**."
  },
  {
    "number": 14,
    "type": "multiple",
    "topic": "Rasio dan perbandingan",
    "prompt": "Larutan A mengandung 25% bahan aktif; larutan B mengandung 40%. Volume dapat dijumlahkan tanpa perubahan. Suatu campuran hanya terdiri dari A dan B dan harus mengandung tepat 34% bahan aktif. Pilih semua pernyataan yang benar.",
    "options": [
      "Untuk 500 mL campuran diperlukan 300 mL B.",
      "Rasio volume A terhadap B adalah 3 : 2.",
      "Jika tersedia 240 mL A dan B tidak terbatas, campuran terbanyak yang dapat dibuat adalah 600 mL.",
      "Jika A dan B masing-masing tersedia 250 mL, campuran 500 mL dengan kadar yang diminta dapat dibuat."
    ],
    "key": [
      0,
      2
    ],
    "explanation": "Bila volume A dan B masing-masing a dan b, persamaan kadarnya `0,25a + 0,40b = 0,34(a+b)`. Maka `0,06b = 0,09a` dan `a:b = 2:3`. B menyusun 3/5 dari 500 mL, yaitu 300 mL. Jika a = 240 mL, totalnya `240 × 5/2 = 600 mL`. Persediaan B sebesar 250 mL tidak cukup untuk menghasilkan 500 mL."
  },
  {
    "number": 15,
    "type": "single",
    "topic": "Kesebangunan dan kekongruenan",
    "prompt": "Pada waktu yang sama di permukaan datar, papan tegak setinggi 1,8 m menghasilkan bayangan 1,2 m. Sebuah menara tegak menghasilkan bayangan 9 m, diukur dari kaki menara. Sebuah sensor terpasang 0,75 m di bawah puncak menara. Berapa tinggi sensor dari tanah?",
    "options": [
      "11,25 m",
      "12,00 m",
      "12,75 m",
      "14,25 m"
    ],
    "key": [
      2
    ],
    "explanation": "Perbandingan tinggi terhadap panjang bayangan adalah `1,8/1,2 = 1,5`. Tinggi menara `9 × 1,5 = 13,5` m. Sensor berada `13,5 − 0,75 = 12,75` m dari tanah."
  },
  {
    "number": 16,
    "type": "multiple",
    "topic": "Kesebangunan dan kekongruenan",
    "prompt": "Panel acuan berbentuk segitiga siku-siku dengan kedua kaki 5 cm dan 12 cm. Panel pengganti boleh diputar atau dibalik, tetapi tidak boleh dipotong. Pilih semua panel yang pasti kongruen dengan panel acuan.",
    "options": [
      "Segitiga dengan panjang sisi 5 cm, 12 cm, dan 13 cm.",
      "Segitiga dengan sisi 5 cm dan 12 cm yang mengapit sudut 60°.",
      "Segitiga siku-siku yang mempunyai sisi miring 13 cm dan salah satu kaki 12 cm.",
      "Segitiga dengan panjang sisi 10 cm, 24 cm, dan 26 cm."
    ],
    "key": [
      0,
      2
    ],
    "explanation": "Sisi miring panel acuan adalah `√(5²+12²) = 13` cm. Panel A punya tiga sisi yang sama sehingga kongruen. Pada C, kaki yang belum diketahui adalah `√(13²−12²) = 5` cm. Panel B mempunyai sudut apit 60°, bukan 90°. Panel D sebangun dengan skala 2, tetapi tidak kongruen."
  },
  {
    "number": 17,
    "type": "single",
    "topic": "Teorema Pythagoras",
    "prompt": "Berapa meter penghematan jarak jika robot mengambil lintasan lurus dari A ke B, dibandingkan dengan jalur kisi terpendek?",
    "options": [
      "4 m",
      "6 m",
      "8 m",
      "10 m"
    ],
    "key": [
      2
    ],
    "explanation": "Perubahan koordinat adalah 8 satuan horizontal dan 6 vertikal. Jalur kisi terpendek panjangnya `(8+6) × 2 = 28` m. Jarak lurus `√(8²+6²) × 2 = 20` m. Hemat **8 m**.",
    "stimulus": "**Denah robot inspeksi**\n\nDenah memakai koordinat Kartesius; satu satuan pada kedua sumbu berarti 2 meter. Pos pemeriksaan A berada di (−3, 2) dan pos B di (5, 8). Robot bisa bergerak lurus antartitik jika tidak ada pembatas. Jika bergerak di jalur kisi, robot hanya boleh melangkah sejajar sumbu x atau sumbu y."
  },
  {
    "number": 18,
    "type": "category",
    "topic": "Teorema Pythagoras",
    "prompt": "Pos C akan dipasang di salah satu titik pada baris y = 2. Jarak lurus dari C ke B harus 20 m.",
    "options": [
      "C = (13, 2) memenuhi syarat jarak.",
      "Ada tiga posisi berbeda yang memenuhi syarat pada baris tersebut.",
      "Jika C harus berada di sebelah kanan A dan tidak boleh berimpit dengan A, hanya ada satu posisi yang memenuhi syarat."
    ],
    "key": [
      0,
      1,
      0
    ],
    "explanation": "Jarak 20 m berarti 10 satuan pada denah. Selisih y dari B ke baris y = 2 adalah 6 satuan. Selisih x harus `√(10²−6²) = 8`, sehingga posisi yang mungkin `(−3,2)` dan `(13,2)`. Posisi pertama adalah A; hanya posisi kedua berada di kanan A.",
    "stimulus": "**Denah robot inspeksi**\n\nDenah memakai koordinat Kartesius; satu satuan pada kedua sumbu berarti 2 meter. Pos pemeriksaan A berada di (−3, 2) dan pos B di (5, 8). Robot bisa bergerak lurus antartitik jika tidak ada pembatas. Jika bergerak di jalur kisi, robot hanya boleh melangkah sejajar sumbu x atau sumbu y."
  },
  {
    "number": 19,
    "type": "single",
    "topic": "Operasi bilangan dan estimasi biaya",
    "prompt": "Laboratorium membutuhkan sedikitnya 43 wadah steril. Toko P menjual kotak isi 8 seharga Rp36.000 dan memotong Rp15.000 jika pembelian minimal enam kotak. Toko Q menjual kotak isi 5 seharga Rp24.000 tanpa potongan. Boleh membeli dari kedua toko, tetapi hanya per kotak utuh. Berapa biaya minimum?",
    "options": [
      "Rp192.000",
      "Rp201.000",
      "Rp204.000",
      "Rp216.000"
    ],
    "key": [
      1
    ],
    "explanation": "Untuk setiap jumlah kotak P, ambil jumlah kotak Q minimum agar mencapai 43 wadah. Biaya untuk 0–6 kotak P berturut-turut adalah Rp216.000, Rp204.000, Rp216.000, Rp204.000, Rp216.000, Rp204.000, dan **Rp201.000**. Lebih dari enam kotak P sudah memenuhi kebutuhan tanpa Q dan lebih mahal daripada enam kotak P. Pilihan terbaik: enam kotak P dengan potongan Rp15.000."
  },
  {
    "number": 20,
    "type": "multiple",
    "topic": "Luas dan keliling bangun datar",
    "prompt": "Area kebun berbentuk persegi panjang berukuran 18 m × 14 m. Jalur selebar 2 m dibuat di bagian dalam sepanjang keempat sisi, sehingga bagian tanam di tengah tetap persegi panjang. Pilih semua pernyataan yang benar.",
    "options": [
      "Luas jalur adalah 112 m².",
      "Keliling bagian tanam adalah 56 m.",
      "Luas bagian tanam adalah 5/9 dari luas kebun semula.",
      "Menjumlahkan luas empat jalur sisi sebagai dua persegi panjang 18 m × 2 m dan dua persegi panjang 14 m × 2 m menghitung bagian sudut dua kali."
    ],
    "key": [
      0,
      2,
      3
    ],
    "explanation": "Bagian tanam berukuran `(18−4) × (14−4) = 14 × 10 m`. Luas jalur `252 − 140 = 112 m²` (A), sedangkan keliling bagian tanam `2(14+10) = 48 m` (B salah). Pecahan luas bagian tanam `140/252 = 5/9` (C). Menjumlahkan keempat persegi panjang sisi tanpa koreksi menghitung masing-masing sudut dua kali (D)."
  },
  {
    "number": 21,
    "type": "category",
    "topic": "Luas permukaan bangun ruang",
    "prompt": "Sebuah kotak tertutup dibuat dari enam panel persegi panjang. Tersedia tepat dua panel 10 cm × 6 cm, dua panel 10 cm × 4 cm, dan dua panel 6 cm × 4 cm. Ketebalan panel diabaikan.",
    "options": [
      "Dua panel 10 cm × 6 cm dapat dijadikan sisi berhadapan.",
      "Luas permukaan kotak adalah 244 cm².",
      "Kubus rusuk 5 cm bisa masuk seluruhnya tanpa memotong kubus atau kotak."
    ],
    "key": [
      0,
      1,
      1
    ],
    "explanation": "Kotaknya berukuran 10 cm × 6 cm × 4 cm; panel 10 × 6 menjadi dua sisi berhadapan. Luas permukaan `2(60+40+24) = 248 cm²`, bukan 244 cm². Kubus rusuk 5 cm tidak muat: kubus itu memuat bola berdiameter 5 cm, yang tidak dapat masuk ke ruang setebal 4 cm dalam orientasi apa pun."
  },
  {
    "number": 22,
    "type": "multiple",
    "topic": "Transformasi geometri",
    "prompt": "Gunakan stimulus **Denah robot inspeksi**.\n\nKoordinat baru dihitung dengan mencerminkan A dan B terhadap sumbu y, lalu menggeser masing-masing hasilnya dengan vektor (2, −3). Pilih semua pernyataan yang benar.",
    "options": [
      "Bayangan A adalah (5, −1).",
      "Bayangan B berada di kuadran I.",
      "Jarak lurus antara kedua bayangan tetap 20 m.",
      "Titik tengah kedua bayangan adalah (1, 2)."
    ],
    "key": [
      0,
      2,
      3
    ],
    "explanation": "Refleksi dilanjutkan translasi menghasilkan aturan `(x,y) → (−x+2,y−3)`. Bayangan A adalah `(5,−1)` dan bayangan B `(−3,5)`, yang berada di kuadran II. Refleksi dan translasi tidak mengubah jarak, sehingga jarak tetap 20 m. Rata-rata koordinat kedua bayangan menghasilkan titik tengah `(1,2)`.",
    "stimulus": "**Denah robot inspeksi**\n\nDenah memakai koordinat Kartesius; satu satuan pada kedua sumbu berarti 2 meter. Pos pemeriksaan A berada di (−3, 2) dan pos B di (5, 8). Robot bisa bergerak lurus antartitik jika tidak ada pembatas. Jika bergerak di jalur kisi, robot hanya boleh melangkah sejajar sumbu x atau sumbu y."
  },
  {
    "number": 23,
    "type": "single",
    "topic": "Luas permukaan bangun ruang",
    "prompt": "Sebuah rumah lampu terbuat dari selimut kerucut berjari-jari 5 cm dan tinggi 12 cm serta sebuah penutup berbentuk lingkaran yang menutupi seluruh alasnya. Kebutuhan bahan ditetapkan 20% lebih besar dari luas kedua bagian itu untuk sambungan dan sisa potong. Berapa luas bahan yang dibutuhkan?",
    "options": [
      "90π cm²",
      "96π cm²",
      "108π cm²",
      "120π cm²"
    ],
    "key": [
      2
    ],
    "explanation": "Garis pelukisnya `√(5²+12²) = 13` cm. Luas selimut `π × 5 × 13 = 65π cm²` dan luas penutup alas `π × 5² = 25π cm²`. Setelah tambahan 20%, kebutuhan bahan adalah `(65π+25π) × 1,2 = 108π cm²`."
  },
  {
    "number": 24,
    "type": "single",
    "topic": "Volume bangun ruang",
    "prompt": "Bak dengan penampang ujung segitiga memiliki panjang 2 m. Penampangnya berbentuk V dengan puncak di bawah, lebar atas 1,2 m dan tinggi 0,8 m. Saat diisi, permukaan air mendatar, sehingga penampang air sebangun dengan penampang penuh. Berapa volume air saat kedalamannya 0,6 m, diukur dari puncak bawah?",
    "options": [
      "540 liter",
      "360 liter",
      "480 liter",
      "720 liter"
    ],
    "key": [
      0
    ],
    "explanation": "Skala kedalaman air terhadap bak penuh `0,6/0,8 = 3/4`. Lebar air di permukaan `1,2 × 3/4 = 0,9` m. Volume air `½ × 0,9 × 0,6 × 2 = 0,54 m³ = 540 liter`."
  },
  {
    "number": 25,
    "type": "category",
    "topic": "Volume bangun ruang",
    "prompt": "Dua prototipe penampung debu mempunyai badan tabung yang sama: jari-jari dalam 3 cm dan tinggi 8 cm. Pada satu ujung, penampung P disambung ke kerucut beralas sama dengan tinggi 6 cm; penampung Q disambung ke setengah bola berjari-jari 3 cm. Tidak ada sekat di sambungan dan bagian-bagian tersebut tidak saling tumpang tindih.",
    "options": [
      "Volume ruang tambahan pada P sama dengan volume ruang tambahan pada Q.",
      "Badan tabung menyumbang tepat 80% dari volume masing-masing penampung.",
      "Jika tinggi kerucut dikurangi 1 cm, volume P masih lebih besar daripada volume Q."
    ],
    "key": [
      0,
      0,
      1
    ],
    "explanation": "Volume badan tabung adalah `π × 3² × 8 = 72π cm³`. Kerucut menambah `π × 3² × 6/3 = 18π cm³`, sama dengan volume setengah bola `2π × 3³/3 = 18π cm³`. Bagian tabung menyumbang `72/90 = 80%`. Memendekkan kerucut mengurangi volume P, sehingga P justru lebih kecil daripada Q."
  },
  {
    "number": 26,
    "type": "category",
    "topic": "Volume bangun ruang",
    "prompt": "Sebuah pelampung tertutup terdiri atas tabung dan dua tutup berbentuk setengah bola. Jari-jari semua bagian 3 cm. Panjang ujung ke ujung 16 cm. Ketiga bagian bersambung tanpa tumpang tindih.",
    "options": [
      "Panjang bagian tabung adalah 10 cm.",
      "Volume gabungan kedua tutup adalah 72π cm³.",
      "Balok berukuran 6 cm × 6 cm × 16 cm mempunyai volume lebih besar daripada pelampung."
    ],
    "key": [
      0,
      1,
      0
    ],
    "explanation": "Dua tutup bersama-sama memakai panjang 6 cm, sehingga panjang tabung 10 cm. Kedua tutup membentuk satu bola dengan volume `4π × 3³/3 = 36π cm³`. Volume pelampung `90π + 36π = 126π cm³`, sekitar 396 cm³, lebih kecil dari volume balok `6 × 6 × 16 = 576 cm³`."
  },
  {
    "number": 27,
    "type": "multiple",
    "topic": "Rata-rata, median, modus, dan jangkauan",
    "prompt": "Pilih semua pernyataan yang benar.",
    "options": [
      "Median lebih besar daripada rata-rata.",
      "Menghapus kedua catatan 10 detik membuat jangkauan menjadi 6 detik.",
      "Menambah dua catatan baru masing-masing berdurasi 4 detik membuat 4 detik menjadi satu-satunya modus.",
      "Menambah empat catatan baru masing-masing berdurasi 2 detik tidak mengubah median."
    ],
    "key": [
      0,
      1,
      2
    ],
    "explanation": "Median 6 detik, sedangkan rata-rata `114/20 = 5,7` detik (A). Tanpa dua catatan 10 detik, jangkauan `8−2 = 6` detik (B). Menambah dua catatan 4 detik menaikkan frekuensinya menjadi 7, melebihi frekuensi 6 detik yang hanya 6 (C). Setelah menambah empat catatan 2 detik, dua nilai tengah adalah 4 dan 6, sehingga median turun menjadi 5 detik (D salah).",
    "stimulus": "**Waktu sambungan jaringan**\n\nTim mencatat lama sambungan ulang perangkat, dalam detik. Setiap percobaan dicatat satu kali.\n\n| Lama (detik) | 2 | 4 | 6 | 8 | 10 |\n| --- | ---: | ---: | ---: | ---: | ---: |\n| Frekuensi | 3 | 5 | 6 | 4 | 2 |"
  },
  {
    "number": 28,
    "type": "category",
    "topic": "Rata-rata, median, modus, dan jangkauan",
    "prompt": "Kembali ke data awal. Tim menambah lima percobaan baru. Rata-rata untuk kelima percobaan baru adalah 8 detik.",
    "options": [
      "Rata-rata gabungan persis 7 detik.",
      "Jika kelima percobaan baru masing-masing 8 detik, modus gabungan menjadi 8 detik.",
      "Jika kelima percobaan baru masing-masing 8 detik, median gabungan tetap 6 detik."
    ],
    "key": [
      1,
      0,
      0
    ],
    "explanation": "Rata-rata gabungan `(114+5×8)/25 = 6,16` detik, bukan 7. Jika kelimanya 8 detik, frekuensi 8 detik menjadi 9, yang tertinggi. Dari 25 data, median adalah data ke-13; urutan ke-9 sampai ke-14 masih 6 detik.",
    "stimulus": "**Waktu sambungan jaringan**\n\nTim mencatat lama sambungan ulang perangkat, dalam detik. Setiap percobaan dicatat satu kali.\n\n| Lama (detik) | 2 | 4 | 6 | 8 | 10 |\n| --- | ---: | ---: | ---: | ---: | ---: |\n| Frekuensi | 3 | 5 | 6 | 4 | 2 |"
  },
  {
    "number": 29,
    "type": "single",
    "topic": "Rata-rata, median, modus, dan jangkauan",
    "prompt": "Pada data awal, satu catatan 10 detik ternyata harus dikoreksi menjadi 4 detik. Bagaimana perubahan rata-rata dan median?",
    "options": [
      "Rata-rata turun 0,2 detik, median tetap.",
      "Rata-rata turun 0,3 detik, median tetap.",
      "Rata-rata turun 0,3 detik, median turun 1 detik.",
      "Rata-rata tetap, median turun 2 detik."
    ],
    "key": [
      1
    ],
    "explanation": "Koreksi dari 10 ke 4 mengurangi jumlah waktu 6 detik, tanpa mengubah banyak data (20). Rata-rata turun `6/20 = 0,3` detik. Setelah koreksi, sembilan data berada di bawah 6 detik, sehingga data urutan ke-10 dan ke-11 tetap sama-sama 6 detik. Median tetap.",
    "stimulus": "**Waktu sambungan jaringan**\n\nTim mencatat lama sambungan ulang perangkat, dalam detik. Setiap percobaan dicatat satu kali.\n\n| Lama (detik) | 2 | 4 | 6 | 8 | 10 |\n| --- | ---: | ---: | ---: | ---: | ---: |\n| Frekuensi | 3 | 5 | 6 | 4 | 2 |"
  },
  {
    "number": 30,
    "type": "multiple",
    "topic": "Interpretasi dan perbandingan data",
    "prompt": "Dua sensor diuji untuk mendeteksi sinyal yang sama. Sensor A berhasil 38 kali dari 50 percobaan; sensor B berhasil 60 kali dari 80 percobaan. Pilih semua kesimpulan yang benar tentang persentase keberhasilan dalam data tersebut.",
    "options": [
      "Persentase keberhasilan A lebih tinggi satu poin persentase daripada B.",
      "Proporsi keberhasilan gabungan adalah 98/130.",
      "Persentase keberhasilan gabungan tepat sama dengan rata-rata sederhana persentase kedua sensor.",
      "Jika B berhasil pada 10 percobaan tambahan berturut-turut dan data A tetap, persentase keberhasilan B melampaui A."
    ],
    "key": [
      0,
      1,
      3
    ],
    "explanation": "A berhasil pada `38/50 = 76%` percobaan dan B `60/80 = 75%`, selisih satu poin persentase (A). Gabungannya `98/130`, sekitar 75,38% (B), bukan `(76%+75%)/2 = 75,5%` karena jumlah percobaannya berbeda (C salah). Jika B berhasil 10 kali berturut-turut, angkanya menjadi `70/90`, sekitar 77,78%, melampaui A (D)."
  }
]
  $package$::jsonb
)
on conflict (id) do nothing;
