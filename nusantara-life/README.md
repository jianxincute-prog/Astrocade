# Nusantara Life

Game simulasi kehidupan teks HTML5 bergaya Indonesia, mode portrait 720x1280. Pemain hidup dari bayi sampai tua di kota acak (Jakarta sampai Jayapura). Tiap tahun ada kejadian khas Indonesia (mudik, arisan, kondangan, ronda, banjir, "kapan nikah?"), lalu pemain memilih pendidikan, karier, dan aset, sampai hidupnya berakhir dan mendapat skor.

Cukup buka `index.html` di browser. Semuanya dalam satu file, tanpa aset eksternal, tanpa CDN, dan bisa dimainkan offline.

## Pembeda (hook orisinal)
- **Meteran "Omongan Tetangga" 🗣️.** Meteran ini naik kalau pemain menganggur, belum menikah di atas 27 tahun, pamer mobil, atau curhat di grup chat RT. Meteran turun lewat kerja bakti, ronda, kondangan, dan menikah. Begitu mencapai 100, muncul drama "satu kampung ngomongin kamu" (bahagia -15, nama baik -5), lalu meteran kembali ke 45.
- **Mini-game di dalam alur hidup:** Panjat Pinang (ketuk cepat 8 detik melawan licinnya tiang) serta Ujian SD/SMP/SMA dan Tes CPNS (3 soal hitung, 6 detik per soal).
- **Lomba Makan Kerupuk** (khusus build Astrocade): kerupuk berayun di tali, ketuk untuk loncat dan menggigit saat kerupuk lewat di atas kepala; 5 gigitan dalam 12 detik untuk menang. Ayunan makin lebar dan cepat tiap gigitan.
- **Konten tambahan build Astrocade:** 17 kejadian baru (odong-odong, pramuka, olimpiade sains, tukang bakso, mati lampu, THR, reuni, simulasi gempa, dan lainnya) dan 3 pekerjaan baru (chef, atlet bulu tangkis dengan syarat sehat dan batas umur, insinyur), sehingga totalnya 51 kejadian, 13 pekerjaan, dan 16 gelar album.
- **Album 15 gelar hidup** (Sultan Kampung, Juragan Kos, Juara 17-an, Kebal Gosip, dst.) sebagai target koleksi lintas kehidupan.

## Loop dan tahapan sesi
| Waktu | Yang terjadi |
|---|---|
| 0-2 dtk | Menu langsung bergerak (layangan, angkot, umbul-umbul). Satu tombol besar "Mulai Hidup Baru" |
| 2-10 dtk | Ketukan pertama +1 Tahun, langsung muncul kejadian "Kata pertamamu…" (dijamin di umur 1) |
| 10-30 dtk | Pilihan pertama memunculkan angka statistik melayang plus bunyi gamelan. Tangan 👆 menunjuk tombol +1 sampai umur 3 |
| Menit 1-2 | Tab Aktivitas berdenyut (umur 4+), Panjat Pinang dibuka di umur 8, Ujian SD di umur 12 |
| Menit 3-7 | Umur 18: pilih kuliah, kerja, atau merantau. Lalu karier, aset, menikah, anak. Tab Karier berdenyut saat pemain dewasa belum kerja |
| Akhir | Layar wafat: skor hidup, gelar baru (BARU), tombol Hidup lagi, Tantang teman (share), skor terkirim ke leaderboard |
| Besok | Berkah harian beruntun (bonus awal +2 per hari, maksimal +14) dan "Lanjutkan" hidup yang tersimpan |

Tiap tahun pemain mendapat 3 ⚡. Setiap aktivitas, lamaran kerja, dan mini-game memakai 1 ⚡, dan tiap aktivitas maksimal sekali per tahun. Peluang muncul kejadian per tahun 78%. Satu kehidupan kira-kira 70-90 ketukan +1 ditambah pilihan, sekitar 5-8 menit.

## Standar wajib yang sudah ada
- **Loading screen** bertema, dengan bar progres yang mengikuti 5 langkah nyata: font, load save, uji FPS, prerender latar, mulai loop.
- **Main menu bertema** kampung saat senja (gunung, sawah, rumah, pohon kelapa, umbul-umbul merah putih, layangan, angkot, ojol). Ikon ⚙️ 🔊 ❓ 🏆 berukuran 104 px.
- **PC dan mobile:** sentuh atau mouse, ditambah keyboard (Spasi = +1 Tahun, 1-3 = pilih, A/C/S/B = Aktivitas/Karier/Aset/Album, Esc = kembali/pengaturan). Panggung 720x1280 diskalakan di tengah layar.
- **Tier performa Auto/Low/Mid/High:** deteksi otomatis dari rata-rata frame selama loading. Tier rendah menurunkan DPR (1 / 1,5 / 2), jumlah confetti (24 / 60 / 120), dan dekorasi menu. Latar statis di-prerender ke offscreen canvas, partikel memakai pool, delta time dibatasi 0,11 dtk.
- **Lima bahasa** (en/id/ar/es/fr) dideteksi otomatis dari `navigator.languages` (`in` menjadi `id`, fallback `en`). Ada ikon 🌐 di Pengaturan, pilihan manual disimpan, dan semua teks berganti langsung tanpa reload. Bahasa Arab memakai RTL, sedangkan angka/uang diisolasi LTR dan tombol +1 tidak dicerminkan.
- **Aman semua umur:** tanpa kekerasan, judi, atau konten dewasa. Investasi bodong ditampilkan sebagai pelajaran (90% rugi). Kematian ditulis dengan lembut, dan kesehatan anak di bawah 16 tahun dijaga minimal 12.

## Analisis terhadap data mining distribusi Astrocade (Des 2026)
Status: semua angka di bawah ini **hipotesis**. p50/p75, retensi, hadInput, dan fps tidak bisa diukur dari tool, jadi harus diuji di HP sungguhan setelah rilis.

| Ambang | Jawaban di desain |
|---|---|
| Cold start p50 ≥ 40 dtk | Kejadian pertama terjamin di ketukan pertama, dan tiap tahun ada pilihan. 40 dtk ≈ umur 10 |
| Rak tema p75 ≥ 75 dtk, 120/300 dtk | Ujian umur 12, pilihan hidup umur 18, karier dan aset: tujuan baru terus berganti sampai menit 5+ |
| hadInput tiap 5 dtk | Tidak ada animasi pasif. Setiap langkah butuh ketukan (rata-rata tiap 2-4 dtk) |
| Retensi D1-D7 | Berkah harian beruntun, simpan hidup yang sedang berjalan (Lanjutkan), album 15 gelar |
| Sesi > 5 menit (×10 di Players' Choice) | Satu kehidupan ±5-8 menit, ditambah tombol "Hidup lagi" langsung di layar wafat |
| polish_level | Juice (confetti, angka melayang, bunyi slendro, getar), leaderboard, muat < 2 dtk |
| Rak/tema | Simulation/Life-sim. Judul dan deskripsi galeri English: "Nusantara Life: Indonesian Life Simulator" |

Bentrokan aturan yang perlu dicatat: panduan Desember menyarankan langsung main tanpa layar "PLAY", sedangkan standar wajib meminta main menu bertema. Untuk saat ini yang dipakai adalah menu ringan dengan satu tombol besar, dan menunya muncul kurang dari 2 dtk setelah game dibuka.

## Catatan untuk porting ke Astrocade (belum dikirim)
- Penyimpanan memakai `lib.getUserGameState` / `lib.saveUserGameState` bila tersedia, dengan fallback `localStorage` (hanya untuk tes lokal, karena sandbox Astrocade memblokir localStorage). Skor dikirim lewat `lib.addPlayerScoreToLeaderboard`, share lewat `lib.share`, dan getar lewat `lib.haptics`. **Nama dan bentuk fungsi `lib` harus dicek ulang dengan `get_game_dev_guide`** sebelum porting.
- Saat porting: pecah ke file wajib (index.html, game.js dengan `run(mode)`, game_config.json berisi tabel `strings` dan parameter seperti peluang kejadian 0.78, gaji, harga aset, dan laju licin pinang; README.md; asset_map.json), lalu deklarasikan leaderboard `sort_ascending: false`.
- Semua audio dibuat secara prosedural (WebAudio), jadi tidak ada file aset.
