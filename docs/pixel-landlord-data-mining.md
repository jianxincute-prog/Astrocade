# Pixel Landlord: Rent Day Rush — analisis data mining sebelum publish

Tanggal: 2026-12-07. Game id `01M95B3M4B56PCS31KQYVZCE7J`, status: draft privat, 0 plays, belum pernah dipublikasikan.

Sumber aturan: "Panduan Algoritma & Strategi Distribusi Astrocade, Edisi Kreator" (Desember 2026), dari pengguna.
Angka platform di sana berasal dari pengamatan konfigurasi dan perilaku publik platform, dan bisa berubah.

Setiap klaim diberi label:
- **[akun]**: terukur dari `list_my_games` / `list_versions`.
- **[bot]**: terukur dari simulasi bot di browser pada draft ini.
- **[hipotesis]**: belum terukur.

p50, p75, SPR, retensi, hadInput dan fps pemain sungguhan tidak tersedia dari tool. Semua angka [bot] adalah perkiraan perilaku game, bukan perilaku pemain.

## 1. Ringkasan

Game ini **siap dipublikasikan setelah perubahan tahap 11**, dengan dua syarat jadwal:
1. Publikasikan sendirian, tanpa game baru lain di hari yang sama.
2. Beri jarak minimal 3-5 hari dari game baru berikutnya.

Tiga masalah yang ditemukan bot sudah diperbaiki lewat parameter config (masih bisa disetel di `lib.showGameParameters`):
- Celah 12 detik tanpa aksi di dalam tutorial.
- Hari Sewa pertama yang baru tiba di detik 149.
- Jeda tanpa sentuhan lebih dari 5 detik yang muncul 8-14 kali per 10 menit.

## 2. Kalibrasi akun [akun]

- 86 game publik. Median 1.594 plays; rata-rata 11.580 (ditarik naik oleh beberapa hit).
- **21 game publik yang dibuat sejak 15 Nov punya median hanya 210 plays.** Kebanyakan berhenti di sekitar gerbang cold start 200 plays.
  Yang tembus hanya Forbidden Dorm (58.692), Kitty Fix-It (18.560), Kitty Paths (9.551), CCTV Anomaly (2.333) dan Splat The Dude (1.685).
- **Rilis sering bertumpuk:** 3 game dibuat 16/11, 3 game 21/11, 2 game 2/12, dan 2 game 4/12.
  Panduan menyebut penalti 0,25× untuk game kedua yang dirilis di hari yang sama. Ini korelasi, bukan bukti sebab-akibat.
- **Tema serupa:**
  - Survive Until Payday (kost, chibi 2D) mencapai 12.104 plays.
  - Game manajemen rumah dengan hook kabur lemah: Momo's Cheerful House 499, Sukamaju Village 3D 451, Dusty Museum 191.
  - Pixel Landlord memakai hook waktu yang jelas di judul ("Rent Day Rush") untuk keluar dari pola yang lemah itu [hipotesis].
- **Antrean draft:**
  - Room 404: Hold Till Sunrise dan Home Renovator 3D, keduanya dibuat 6/12.
  - Home Renovator 3D bertema dekat (rumah), sehingga bisa jadi tetangga i2i sekaligus pesaing. Jangan dirilis berdekatan.
- **Publikasi terakhir:**
  - Find the Impostor menerima update pada 6/12 02:45 UTC. Ini update, bukan rilis game baru.
  - Quick Cashier dipublikasikan 5/12.
  - Kedua game dibuat 4/12.

## 3. Metode bot [bot]

Bot berjalan di dalam halaman draft (Playwright, Chromium) dengan input keyboard yang memakai jalur kode game yang sama.

Perilaku bot:
- Bereaksi 1,2 detik setelah sesuatu bisa disentuh.
- Mengikuti petunjuk tutorial, mengambil koin, membereskan keluhan perbaikan, dan menempatkan penghuni.
- Membuka kamar dan membangun lantai bila koin cukup.
- Ikut Rent Day (Space) dan menutup kartu.

Batas bot:
- Bot tidak membeli furnitur setelah tutorial dan tidak mengetuk acara acak. Jadi progres dan jumlah sentuhan adalah **batas bawah**.
- Penghuni dengan keluhan "wish/rent" akhirnya pindah karena bot tidak membeli barang. Pemain sungguhan akan menanganinya.

Setiap 0,1 detik waktu game, bot mencatat apakah ada hal yang bisa disentuh: koin, keluhan, penghuni yang menunggu ditambah kamar kosong, acara, kartu atau hasil, langkah tutorial, atau Hari Sewa.
Hasilnya diulang dengan 3 seed selama 600 detik.

## 4. Hasil bot: sebelum dan sesudah tahap 11

| Metrik | Sebelum | Sesudah | Kenapa penting |
|---|---|---|---|
| Menu siap (lokal / CPU 6× lambat) | 0,43 / ~1,0 dtk | sama | Muat < 2 dtk, layar pertama bergerak |
| Penghuni pertama masuk | 4,4 dtk | 4,4 dtk | Aksi pertama cepat |
| Koin pertama | 17,9 dtk | **8,8 dtk** | Kepuasan pertama 10-30 dtk |
| Tutorial selesai | 25,6 dtk | **16,9 dtk** | FTUE singkat |
| Bintang 2 (kartu share) | 27 dtk | 18 dtk | Hadiah mikro awal |
| Keluhan pertama | 59 dtk | 50 dtk | Variasi sebelum 75 dtk |
| **Hari Sewa pertama** | **149 dtk** | **70,5 dtk** | Puncak tegangan sebelum garis p75 75 dtk |
| Hasil Hari Sewa pertama | ~160 dtk | ~80 dtk | Alasan bertahan melewati 75 dtk |
| Jeda terlama tanpa sesuatu untuk disentuh | 9,4-10,7 dtk | **5,0-5,5 dtk** | hadInput dicek tiap 5 dtk |
| Jeda > 5 dtk per 10 menit | 8-14 | **0-2** | Waktu main aktif |
| Sentuhan bot dalam 120 dtk | 81-91 | 112-114 | Target sentuhan tiap 3-4 dtk |
| Di 300 dtk | 2-3 bintang, 2-3 lantai, album 4-6/12 | 3 bintang, 2-3 lantai, album 3-7/12 | Target menit 3-7 dan sesi > 5 menit |

Satu-satunya jeda >5 detik yang tersisa di awal ada di sekitar detik 58, yaitu di antara keluhan pertama dan peringatan Hari Sewa (10 detik terakhir hitung mundur yang berdetak merah).

### Perubahan yang dibuat (game_config.json → `cfg`)

| Parameter | Lama | Baru | Efek |
|---|---|---|---|
| `firstCoinAfter` (baru) | 12 (sama dengan `coinEvery`) | 3 | Setiap penempatan langsung berbuah koin; celah 12 dtk di tutorial hilang |
| `coinEvery` | 12 | 8 | Ketukan koin lebih sering |
| `coinShare` | 0,25 | 0,17 | Pendapatan per detik hampir sama (0,0208 → 0,0213 × sewa per detik, +2%) |
| `firstRentDay` (baru) | 120 | 50 | Hari Sewa pertama 50 dtk setelah tutorial (sekitar detik ke-70); berikutnya tetap tiap 120 dtk |

## 5. Performa [bot]

Diukur dengan CPU 6× lebih lambat. Angkanya adalah waktu update + render per frame selama 440 frame, termasuk satu Hari Sewa.

| Kualitas | p50 | p95 | p99 | Satu frame terburuk |
|---|---|---|---|---|
| Low (540×960) | 6,0 ms | 11,8 ms | 13,3 ms | 42,8 ms |
| Medium | 7,8-8,7 ms | 15-17,6 ms | 19-22 ms | 46-53 ms |
| High | 8,8 ms | 19,8 ms | 26,9 ms | 61,5 ms |

- Frame terburuk selalu frame **pertama setelah PLAY**, saat cache gedung dibangun ulang. Ini terjadi sekali per sesi.
- Frame awal Hari Sewa 23 ms, masih di bawah 33 ms.
- Auto memilih Medium di CPU yang diperlambat, lalu turun satu tingkat bila 5 detik rata-rata di bawah 35 FPS.
- Belum diuji di HP sungguhan; khususnya chip PowerVR belum dicek.

## 6. Jawaban per ambang platform

| Ambang (panduan Desember 2026) | Status | Bukti / catatan |
|---|---|---|
| Juri AI 14 label, polish_level high | [hipotesis] siap | Juice di setiap ketukan, leaderboard, muat < 2 dtk, 5 bahasa, kualitas Auto/Low/Med/High, kode modular dengan 50 unit test |
| Cold start p50 ≥ 40 dtk (200 plays pertama) | [bot] dirancang untuk lolos | Di detik 40 pemain sudah punya 2 penghuni, ~39 koin, bintang 2, dan hitung mundur Hari Sewa yang berjalan. Hari Sewa tiba di detik ~70 |
| cold_list ≥ 75 plays | [hipotesis] | Bergantung pada klik dari thumbnail dan judul |
| Rak tema p50 ≥ 40, p75 ≥ 75 dtk | [bot] | Hari Sewa (70 dtk) dan hasilnya (~80 dtk) berada tepat di sekitar garis p75 |
| Jatah keragaman 120 / 300 dtk | [bot] | Di 120 dtk: 4 kamar terbuka dan lantai 2 bisa dibangun. Di 300 dtk: 2-3 lantai, bintang 3, album 3-7/12 |
| hadInput tiap 5 dtk | [bot] | Jeda terlama 5,0-5,5 dtk (sebelumnya 10,7). Tidak ada cutscene; kartu dan banner bisa ditutup |
| Skor p50 + SPR + CTR×0,2 | [hipotesis] | SPR (persen sesi panjang) didorong oleh tangga 2 → 5 → 15 menit: lantai, album 12 tipe, bintang 5 |
| Players' Choice: 15×retensi + 10×sesi>5m | [hipotesis] siap secara fitur | Save otomatis, sewa saat pergi (maks 2 Hari Sewa), tamu spesial harian, streak 7 hari (20/10/40/15/20/25/80), leaderboard nilai gedung, share saat bintang naik |
| Penalti rilis berbarengan 0,25× | [akun] **perlu disiplin** | Pola akun sering merilis 2-3 game sehari. Lihat jadwal di bagian 7 |
| Boost update +12% / +6% / +3% (paruh waktu 3 hari) | rencana | Lihat jadwal update di bagian 7 |
| Boost plays (+20% di 5.000, habis di 10.000 / hari ke-30) | rencana | Semua polesan sudah masuk sebelum rilis |
| Rak tema padat (Simulation) | [hipotesis] risiko | Kompensasinya thumbnail yang terbaca dalam 1 detik (gedung cerah, penghuni bersorak, koin besar) dan judul dengan hook peran + waktu |
| Peringkat per bahasa HP | [bot] | 5 bahasa (EN/ID/AR/ES/FR); audit teks muat di 720×1280 lolos tanpa masalah. Judul dan deskripsi English |
| Pencarian (≥ 500 plays) | [hipotesis] | Kata judul lugas: pixel, landlord, rent |
| Filter duplikat / dedup-description | [akun] aman | Tidak ada judul akun yang memakai "Landlord" atau "Rent Day". "Rush" dipakai 3 game lain, tapi tidak sebagai inti |
| Audit moderasi > 1.000 plays | aman | Semua aset digambar lewat kode, tidak ada IP orang lain, konten untuk semua umur |
| Play-without-reload / tanpa layar PLAY tambahan | **benturan aturan** | Panduan Desember menyarankan tanpa layar PLAY; aturan pengguna mewajibkan menu bertema. Yang dipakai: menu bertema dengan gedung yang sudah bergerak, PLAY satu ketukan, menu siap ~0,4 dtk |

## 7. Jadwal

### Rilis
- **Realisasi: dipublikasikan 2026-12-07** atas keputusan pengguna (masuk antrean review). Room 404 juga sedang menunggu review, jadi pantau apakah ada penalti rilis berbarengan di baris beta. Jadwal update di bawah dihitung dari 7/12.
- Rekomendasi awal: paling cepat 2026-12-08, yaitu ≥ 4 hari setelah Find the Impostor dan Quick Cashier dibuat (4/12).
- Jangan merilis Room 404 atau Home Renovator 3D di hari yang sama. Beri jarak 3-5 hari: rilis game baru berikutnya paling cepat 2026-12-10, dan sebaiknya bukan Home Renovator 3D, karena temanya paling dekat.
- Jangan merilis game baru di hari yang sama dengan update Pixel Landlord.

### Update nyata tiap 3-4 hari selama 30 hari
Tiap update adalah konten sungguhan yang dikirim sebagai republish, dan memakai kuota 5 republish per hari.

| Hari ke- | Kira-kira | Isi |
|---|---|---|
| 3 | 10/12 | Set furnitur bertema (3 barang + 1 tag) |
| 6-7 | 13/12 | 2 tipe penghuni baru (album 14) |
| 10 | 17/12 | Acara mingguan: "Building Inspection" (bonus bintang) |
| 13-14 | 20/12 | Lantai bertema (atap taman) |
| 17 | 25/12 | Acara musiman Desember (dekorasi dan tamu spesial) |
| 20-21 | 27/12 | 2 tipe penghuni baru (album 16) |
| 24 | 1/1 | Acara Tahun Baru |
| 27-28 | 3/1 | Penyetelan berdasarkan data plays |

Sebelum update pertama setelah rilis, tanyakan dulu apakah save pemain dan leaderboard dipertahankan.

## 8. Ukur setelah rilis

- **Jam ke-1:** status review keluar dari `pending_review`, dan play count mulai bergerak.
- **24-72 jam dan 7 hari:** `list_my_games`, bandingkan dengan median game akun yang dibuat sejak 15 Nov (210 plays).
  - < 75 plays dalam 72 jam: belum masuk cold_list. Periksa thumbnail dan judul lebih dulu (CTR), baru gameplay.
  - Macet di 100-200 plays: kemungkinan p50 < 40 dtk ("game mati"). Prioritas: buat langkah tutorial dan Hari Sewa lebih cepat (`firstRentDay` 50 → 35).
  - Leaderboard terisi tapi plays datar: retensi belum terlihat. Tonjolkan streak dan tamu harian.
- Data yang tidak bisa diambil dari tool: p50, p75, retensi, dan fps pemain. Uji dengan 5-10 orang di HP sungguhan (setidaknya 1 Android murah), dan catat:
  - detik sampai koin pertama (target < 15);
  - apakah mereka masih bermain di detik 75 (target ≥ 6/10);
  - apakah mereka bermain ≥ 5 menit (target ≥ 4/10).

## 9. Polesan wajah penghuni (bagian dari tahap 11)

- **Poni:** poni rambut short dan spiky tidak lagi menimpa mata, sehingga kilau putih mata selalu terlihat.
- **Urutan gambar:** mata dan mulut kini digambar sesudah rambut lewat satu tabel ekspresi:
  - diam: mata 2×2 dengan kilau, mulut kecil;
  - senang: mata tertutup ^ ^, mulut terbuka;
  - sedih: mata turun ke luar, cemberut, air mata.
- **Bug sedih lama:** lubang transparan di dagu dan piksel outline janggal di sudut mulut sudah hilang.
- **Kacamata:**
  - Bookworm memakai bingkai biru yang terbaca di semua warna kulit.
  - Kacamata ungu grandma yang terlihat seperti kantong mata dihapus. Grandma tetap dikenali dari sanggul abu-abu dan kalungnya.
