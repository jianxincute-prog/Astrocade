# Room 404: Hold Till Sunrise — Prompt Wish Astrocade (dipecah)

Kirim satu per satu, berurutan. Tunggu satu wish selesai dan cek di draft sebelum mengirim yang berikutnya.
Angka lengkap ada di `DESIGN.md`. Buat sebagai **game baru** (bukan remix Survive Until Payday, agar tidak masuk keluarga remix).

---

## Wish 1 — Kerangka layar + gaya visual (tanpa gameplay)

Buat game baru portrait 720x1280 bernama "Room 404: Hold Till Sunrise", semua grafis digambar prosedural dengan canvas 2D (tanpa file gambar). Gaya: kartun hangat dengan garis luar tebal warna #2b2235 (2-3 px), sudut membulat (radius 6-16), gradien linear lembut, highlight putih transparan, font "Trebuchet MS","Segoe UI",system-ui,sans-serif.
Bagi layar menjadi:
- HUD y 0-110: panel bulat kiri atas (ikon matahari + "Day 1"), koin di tengah, timer di kanan, ikon pengaturan 96x96 di x 612-708 y 8-104.
- Kamar asrama x 0-352, y 110-990 (tampak atas 3/4): lantai papan kayu acak deterministik tinggi papan 30 px dengan serat, dinding belakang ungu muda #efe4ff dengan rak buku dan poster, meja kerja x 30-200 y 150-260, kasur x 20-200 y 820-970, satu karakter anak asrama kartun berdiri di tengah kamar.
- Dinding pemisah x 352-376 dengan 3 titik serang: jendela y 250-370, dinding retak tertutup poster y 480-600, pintu kayu y 700-840.
- Lorong terbuka x 376-720, y 110-990: lantai keramik kotak-kotak, pagar besi di x 690-720 dengan langit biru dan jemuran baju di baliknya, ujung atas y 110-180 berupa tangga gelap.
- Lingkaran putus-putus diameter 110 untuk 3 slot turret di lorong (640,300), (640,560), (640,820) dan 3 slot dukungan di kamar (260,220), (180,540), (270,860).
- Panel bawah y 990-1280 dengan tombol 3D besar "WORK" (x 160-560, y 1020-1150) dan "START NIGHT" (x 160-560, y 1170-1260). Tombol 3D: tepi bawah gelap 6 px, turun 4 px saat ditekan.
Cache gambar kamar dan lorong ke canvas terpisah; hanya karakter dan UI yang digambar ulang tiap frame. Mode edit menampilkan layar ini saja.

## Wish 2 — Siklus siang: kerja dan koin

Tambahkan fase SIANG 60 detik (config `dayLength`). Timer di HUD menghitung mundur.
- Tekan WORK, meja kerja, atau Spasi: karakter berjalan ke meja (kecepatan 430 px/dtk) lalu duduk. Di atas meja muncul lingkaran target yang mengecil setiap 1,4 dtk (`workBeat`). Tap saat lingkaran pas: Perfect +12, Great +8, Good +5 koin. Teks kecil "Perfect!" melayang, koin terbang ke HUD.
- Kombo: +1% koin per hit beruntun, maksimum +50%; tampilkan "x12" kecil di samping meja. Tap meleset hanya memutus kombo.
- Tombol START NIGHT bisa ditekan kapan saja: sisa detik siang menjadi bonus 1 koin/dtk. Saat timer 0, malam mulai otomatis.
- Kasus tepi: tab kehilangan fokus = game dijeda; tap ganda dalam 80 ms dihitung satu kali.

## Wish 3 — Fase malam: roh, titik serang, Berani

Tambahkan fase MALAM setelah siang. Lorong ditutup overlay biru-ungu rgba(30,20,70,.55), langit berbintang dengan bulan, lampu lorong berkedip lembut (maks 2 kali per detik).
- Roh kartun lucu "Wisp" (gumpalan cahaya bermata besar, HP 20, kecepatan 60 px/dtk) muncul dari tangga atas lorong, melayang turun, lalu berhenti di depan target: pintu 50%, jendela 30%, dinding 20%, dan menyerang 4 HP/dtk.
- HP titik serang: pintu 100, jendela 60, dinding 150; bar HP kecil di sisi lorong. Retak bertambah di 66% dan 33%.
- Jumlah roh malam N = min(6 + 3N, 60), jeda muncul max(0,6, 2,5 - 0,1N) dtk, HP dikali 1 + 0,12(N-1).
- Senter: tap/klik roh = 5 damage, jeda 0,4 dtk, -4% baterai per tap, isi ulang 6%/dtk; Spasi = senter ke roh terdekat dengan pintu. Roh kalah berubah jadi kilau "poof" dan memberi 3 koin.
- Titik serang HP 0 = jebol: roh masuk kamar menuju kasur. Bar "Courage" 100 di atas kasur, berkurang 5/dtk per roh di dalam. Tap roh di dalam 2 kali untuk mengusirnya.
- Malam selesai saat semua roh kalah: animasi matahari terbit 2 dtk, kartu ringkasan fajar (malam selamat, roh diusir, koin, kerusakan) dengan tombol CONTINUE, lalu siang berikutnya. Titik yang jebol ditambal otomatis ke 30% HP.
- Courage 0 = run selesai: karakter bersembunyi di bawah selimut (lucu), layar hasil dengan tombol PLAY AGAIN (run baru < 1 dtk).

## Wish 4 — Turret di 3 slot lorong (level 1-10)

Tap slot turret lorong saat siang → panel bawah menampilkan 3 pilihan (timer siang berhenti selama panel terbuka):
- Salt Lantern: 6 dmg, 1 tembakan/dtk, jangkauan 180 px. Lv5 jangkauan +20%, Lv10 peluru menembus 2 roh.
- Wind Chime: denyut area tiap 3 dtk, radius 120, 4 dmg, dorong mundur 30 px. Lv5 radius +20%, Lv10 stun 0,5 dtk.
- Moon Torch: sinar 3 dps + lambat 30% (+2%/level, maks 48%). Lv5 jangkauan +20%, Lv10 sinar memantul ke roh kedua.
Damage x1,18 per level. Biaya bangun 50, upgrade ke level L = round(40 x 1,35^(L-2)). Jual = kembali 50% total biaya. Tampilkan bintang level di bawah turret; bentuk dan warna cahaya berubah di Lv1, Lv5, Lv10. Slot T1 terbuka di hari 1, T2 di hari 2, T3 di hari 3 (slot terkunci bergambar gembok). Keyboard: Q/W/E memilih slot.

## Wish 5 — Upgrade pintu/jendela/dinding + bangunan dukungan dalam kamar

- Tap pintu/jendela/dinding saat siang → panel: Upgrade (level 1-10; HP +40 pintu, +25 jendela, +50 dinding per level; biaya round(30 x 1,3^(L-2))) dan Perbaiki (1 koin per 2 HP) + tombol "Repair all". Papan kayu tambahan muncul di gambar saat level naik.
- Malam: tap titik yang rusak = tambal darurat +10 HP, biaya 5 koin, jeda 2 dtk.
- 3 slot dukungan di kamar (S1 terbuka hari 2, S2 hari 4, S3 hari 6), level 1-5, bangun 80 koin, upgrade round(60 x 1,5^(L-2)). Pilihan (masing-masing hanya sekali):
  - Frost Fridge (kulkas biru berembun): serangan roh ke pintu/jendela/dinding -12%, -6% per level (Lv5 -36%).
  - Lucky Cat: koin kerja +10%, +5% per level.
  - Lullaby Radio: kecepatan tembak semua turret +8%, +4% per level.
  - Night Lamp: semua titik serang pulih 1 HP/dtk saat malam, +0,5 per level.
  - Salt Circle: roh yang masuk kamar terdiam 3 dtk, +0,5 dtk per level.

## Wish 6 — Variasi roh, bos, toko perlengkapan

- Roh baru: Floating Sheet (malam 3+, HP 70, 35 px/dtk, 8/dtk, 8 koin), Giggler (malam 5+, HP 12, 120 px/dtk, 3/dtk, 4 koin), Shadow Bat (malam 4+, HP 25, 80 px/dtk, terbang dari langit melewati pagar langsung ke jendela, 5 koin). Semua kartun lucu.
- Bos "Giant Gloom" tiap malam ke-5: HP 400, 25 px/dtk, 20/dtk, bar HP besar di atas lorong, saat kalah pecah jadi 3 Wisp, 100 koin, getar kuat.
- Ikon tas di panel bawah (x 590-700) membuka toko siang: Salt Bag 30 (area lambat 50% 5 dtk), Paper Charm 40 (satu titik kebal 5 dtk), Wood Plank 25 (+40 HP), Spare Battery 15 (senter penuh). Maks 3 item dibawa. Malam: 3 tombol 110x110 di y 1100-1210 atau tombol 1/2/3. Item yang butuh target: tap item lalu tap target; tap di luar membatalkan.

## Wish 7 — FTUE, simpanan, leaderboard

- FTUE run pertama: siang 1 hanya 30 dtk; panah memantul di tombol WORK; Perfect pertama memberi ledakan koin + getar ringan; saat koin >= 50 slot T1 bersinar dengan panah dan bangun pertama Salt Lantern gratis; malam 1 hanya 4 Wisp lambat dengan panah + ikon tangan di Wisp pertama; di hari 2 sorot Frost Fridge. Tanpa jendela teks. "Skip tips" di pengaturan. Simpan `ftueDone`.
- Simpan setiap fajar lewat lib.saveUserGameState: snapshot run (malam, koin, level semua slot/titik, item, courage), rekor, pengaturan. Menu menampilkan "CONTINUE (Night N)" bila ada simpanan. Sekali per run, saat kalah tampilkan "Retry from last dawn" (pulihkan snapshot, courage penuh).
- Leaderboard: skor = malam selamat x 1000 + roh diusir, kirim saat run berakhir, sort_ascending false. Tombol leaderboard 96x96 di menu.

## Wish 8 — Loading screen, menu utama, bahasa otomatis

- Loading: latar lorong malam + bulan + judul, bar progres nyata (string, cache layer siang/malam, sprite roh, audio, probe FPS 2 dtk). Tips 1 baris bergantian.
- Menu bertema: potongan kamar + lorong malam di belakang, 3 Wisp kecil melayang pelan, tombol PLAY besar x 160-560 y 900-1040 (CONTINUE di atasnya bila ada simpanan), rekor terlihat, ikon 96x96: leaderboard, suara, pengaturan. Musik menu WebAudio prosedural yang lembut misterius; musik siang ceria, musik malam tegang ringan.
- Bahasa: deteksi otomatis navigator.languages (dalam try/catch) ke en/id/ar/es/fr; awalan "in" = id; tidak cocok/kosong = en. Ikon globe 96x96 hanya di pengaturan, panel 5 pilihan dengan nama asli (English, Indonesia, العربية, Español, Français) + centang. Pilihan manual disimpan di kunci `language` dan menang atas auto-detect. Semua teks dari tabel `strings` di game_config.json dengan fungsi t(key), fallback en. Ganti bahasa langsung tanpa reload. Arab: HUD/menu/panel dicerminkan dan rata kanan, tetapi kamar tetap di kiri dan lorong tetap di kanan. Label tombol auto-fit untuk teks 30% lebih panjang.

## Wish 9 — Juice, getar, tier performa, uji lintas perangkat

- Juice: guncangan layar 4 px saat titik serang jebol, angka damage melayang, koin melompat, roh berkedip putih saat kena, turret bergetar saat menembak. Getar lib.haptics: Perfect kerja, turret selesai dibangun, titik jebol, bos kalah. Suara dan getar bisa dimatikan.
- Tier Auto/Low/Med/High di pengaturan (disimpan). Auto dari probe FPS saat loading. Low: devicePixelRatio maks 1, tanpa shadowBlur, partikel maks 40, kedip lampu mati. Mid: DPR 1,5, partikel 120. High: DPR 2, partikel 250, cahaya roh. Pooling roh/partikel/proyektil, delta time maks 0,11 dtk.
- Kontrol PC: Spasi kerja/senter, 1/2/3 item, Q/W/E slot turret, Enter mulai malam, Esc jeda. Tampilkan petunjuk tombol keyboard hanya jika lib.shouldUseTouchControls() false.
- Pastikan start, jeda, restart, continue, dan kembali ke menu berfungsi di sentuh dan keyboard+mouse.

## Wish 10 — Polesan + thumbnail

- Thumbnail 2:3 (English): potongan kamar terang di kiri dengan anak bersembunyi di balik selimut, lorong malam di kanan dengan roh lucu bercahaya mengetuk pintu yang retak, satu turret lentera menyala, judul "ROOM 404" besar dan "Hold Till Sunrise" kecil.
- Deskripsi galeri (English, 1-2 kalimat): "Work by day, defend by night. Build lanterns in the hallway and keep the giggling spirits out of Room 404 until sunrise!"
