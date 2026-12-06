# Pixel Landlord: Rent Day Rush — rancangan game

Status: rancangan, belum dibangun. Game baru (bukan remix), pixel art penuh, tema apartemen universal.
Inspirasi: genre manajemen gedung ala Kairosoft (Dream House Days) dan gaya kamar Survive Until Payday.
Tidak memakai nama, karakter, sprite, palet, atau tata letak UI milik Kairosoft; semua aset digambar sendiri lewat kode.

## 1. Inti dalam satu kalimat
Kamu pemilik apartemen piksel: seret penghuni lucu ke kamar yang cocok, beresi keluhan mereka sebelum Hari Sewa tiba, dan naikkan gedungmu sampai bintang 5.

Judul galeri (English): **Pixel Landlord: Rent Day Rush**
Cadangan: *Rent Day Tower*, *Pixel Apartment Boss*.
Deskripsi galeri (English): "Run a tiny pixel apartment! Match quirky tenants to the right rooms, fix leaks and noisy neighbors, collect rent before Rent Day and grow your building to 5 stars."

Yang membedakannya: tiap penghuni punya keinginan dan tetangga yang ia suka atau benci, jadi menyusun siapa tinggal di sebelah siapa adalah teka-teki yang terus berubah, ditekan oleh hitungan mundur Hari Sewa.

## 2. Gerbang hook test (bagian 1b skill)
| Syarat | Jawaban |
|---|---|
| Satu kalimat + hook di judul | "Landlord" (peran) + "Rent Day Rush" (tegangan waktu) |
| Satu tegangan dengan angka di config | Hari Sewa tiap 90 dtk; keluhan kedaluwarsa 20 dtk; mood ≤ 1 heart saat Hari Sewa = penghuni pindah |
| Satu mekanik utama di v1 | Cocokkan penghuni ke kamar + urus keluhan. Pacaran/menikah, gedung kedua, event musiman ditunda |
| Kepuasan pertama 10-30 dtk | Detik ~5: penghuni pertama masuk kamar, koin pertama terbang |
| Retensi tidak menunda rilis | Save + leaderboard + album masuk v1, sisanya update 3-4 hari sekali |

## 3. Loop inti (angka awal, semua di game_config.json)
- **Gedung:** potongan melintang, 3 kamar per lantai, mulai 1 lantai (2 kamar terbuka), maksimal 8 lantai. Lantai baru dibeli dengan koin, syarat bintang gedung.
- **Penghuni datang** di trotoar depan gedung tiap `arrivalEvery` 15 dtk (maks 3 antre). Tiap penghuni: anggaran sewa, 1-2 tag keinginan (Quiet, Pet, Kitchen, Music, Green, Cozy), 1 tetangga favorit dan 1 yang dihindari.
- **Cocokkan:** seret penghuni ke kamar kosong; kamar yang cocok menyala hijau, kurang cocok kuning, tidak bisa (anggaran) merah. Masuk kamar → +koin sambutan `welcomeCoins` 5.
- **Furnitur:** 4 slot per kamar (kasur, meja, tanaman, AC, dapur kecil, TV, rak buku, piano...). Tiap barang memberi daya tarik (+appeal) dan tag. Appeal menaikkan sewa: `rent = rentBase 8 + appeal × rentPerAppeal 2`.
- **Koin sewa harian:** tiap kamar terisi memunculkan koin tiap `coinEvery` 12 dtk; ketuk untuk ambil penuh, dibiarkan 8 dtk terambil otomatis 50%.
- **Keluhan:** tiap penghuni memunculkan gelembung tiap 10-18 dtk acak: bocor (ketuk 3×), berisik (ketuk tetangga yang ribut), kecoa (ketuk cepat, 3 kena dalam 4 dtk), lampu mati (ketuk), minta barang (buka toko). Selesai = +1 heart (maks 5) dan koin kecil; kedaluwarsa `complaintTimeout` 20 dtk = -1 heart.
- **Tetangga:** tetangga favorit bersebelahan = +1 heart tiap Hari Sewa; yang dihindari bersebelahan = keluhan berisik 2× lebih sering.
- **Hari Sewa (tegangan utama):** hitung mundur `rentDayEvery` 90 dtk di HUD. Saat tiba: sewa = rent × pengali mood (5 heart ×1.5, 4 ×1.2, 3 ×1.0, 2 ×0.7). Penghuni ≤ 1 heart pindah sambil meninggalkan ulasan jelek (−appeal gedung sementara). Layar ringkas 2 dtk, langsung lanjut tanpa tombol.
- **Bintang gedung 1-5:** dari total heart + jumlah kamar terisi + nilai furnitur. Naik bintang = lantai baru, tipe penghuni baru, kartu share.
- **Kegagalan lembut:** tidak ada game over. Gedung kosong tetap bisa diisi lagi.

## 4. Tangga waktu bermain (bagian 1c-B)
| Waktu | Yang terjadi |
|---|---|
| 0-2 dtk | Gedung sudah bergerak di balik menu; tekan MAIN, penghuni pertama melambai di trotoar dengan panah |
| ~5 dtk | Seret ke kamar → koin terbang + bunyi + partikel |
| ~15 dtk | Keluhan pertama (lampu mati, 1 ketukan) |
| ~30 dtk | Beli kasur pertama (toko terbuka, satu kartu disorot) |
| ~90 dtk | Hari Sewa pertama, panen besar |
| 2 mnt | Lantai 2 terbuka, penghuni dengan tetangga favorit muncul |
| 3-7 mnt | Album penghuni halaman 1, bintang 2, furnitur set pertama |
| 15 mnt | Lantai 4, tipe penghuni langka |
| Besok | Sewa saat tidak main menumpuk maks 2 Hari Sewa, tamu spesial harian, hadiah beruntun hari 1/3/7 |

## 5. Jawaban per ambang platform (sumber: Panduan Algoritma & Strategi Distribusi Astrocade, Des 2026)
Semua di bawah hipotesis; p50, p75, SPR, retensi, hadInput, fps tidak tersedia dari tool, harus diukur lewat tes nyata.
| Ambang | Bagaimana game ini melewatinya |
|---|---|
| Juri AI 14 label, polish_level high | Judul/deskripsi lugas (pixel, apartment, tenants, rent), juice di tiap ketukan, leaderboard, muat cepat |
| Cold start p50 ≥ 40 dtk | Koin pertama di 5 dtk, keluhan di 15 dtk, toko di 30 dtk, Hari Sewa di 90 dtk: alasan bertahan sebelum 40 dtk |
| hadInput tiap 5 dtk | Koin sewa (12 dtk/kamar), keluhan (10-18 dtk/penghuni), antrean penghuni (15 dtk): dengan 3+ penghuni selalu ada yang bisa diketuk tiap 3-4 dtk. Tidak ada cutscene; ringkasan Hari Sewa 2 dtk |
| Rak tema p50 ≥ 40 dan p75 ≥ 75 dtk | Hari Sewa pertama di 90 dtk memaksa pemain melewati 75 dtk |
| Jatah keragaman 120/300 dtk | Lantai 2 di 2 mnt, album dan bintang 2 di 3-7 mnt |
| Players' Choice (15×retensi + 10×sesi>5m) | Save, sewa offline 2 Hari Sewa, tamu harian, hadiah beruntun, leaderboard mingguan nilai gedung |
| Penalti rilis berbarengan 0,25× | Rilis minimal 3-5 hari setelah game lain dari akun ini |
| Boost update +12% (30 hari) | Rencana update tiap 3-4 hari: tipe penghuni baru, set furnitur, event mingguan |
| Rak tema padat | Simulation termasuk padat; kompensasi dengan thumbnail yang terbaca 1 detik (gedung piksel berwarna dengan wajah penghuni) |
| Audit moderasi > 1.000 plays | Tidak ada IP orang lain; konten semua umur |

Kalibrasi akun (terukur dari `list_my_games`, 2026-12-06): Survive Until Payday 11.939 plays (tema kost, gaya chibi 2D); game santai bertema jelas tembus 20K+ (Coco's Dream Closet 27K, Style Spectrum Salon 24K, Squeaky Clean 20,7K); game manajemen berhook kabur lemah (Momo's Cheerful House 498, Sukamaju Village 3D 451, Dusty Museum 189). Korelasi, bukan sebab-akibat.

## 6. Gaya visual: pixel penuh
- **Dunia digambar di buffer 240×427 piksel**, diperbesar 3× ke 720×1280 dengan `imageSmoothingEnabled = false`. Semua posisi dibulatkan ke piksel buffer (tanpa sub-piksel) agar tidak berkedip.
- **Palet terbatas 32 warna** yang dirancang sendiri (hangat: bata, kayu, krem, hijau tanaman, langit senja), disimpan di config. Tidak memakai palet Kairosoft.
- **Ukuran sprite (dalam piksel buffer):** penghuni 12×16, kamar 72×44, satu lantai 48 tinggi, furnitur 8-16. Penghuni berproporsi chibi kepala besar (warisan gaya Payday), animasi 2-4 frame (jalan, duduk, tidur, senang, marah).
- **Semua sprite digambar lewat kode** (array piksel / fungsi gambar) dan di-cache ke canvas offscreen saat loading; tanpa aset eksternal.
- **UI tajam di 720×1280:** panel berbingkai piksel 9-slice, ikon piksel diperbesar, tapi TEKS memakai font biasa (sans-serif / Noto untuk Arab) karena font piksel tidak mendukung huruf Arab dan aksen dengan baik.
- **Kamera:** gedung di tengah, geser vertikal untuk lantai atas (maks 8 lantai).

## 7. Standar wajib
- **Loading:** logo piksel + bar progres nyata (cache sprite), tips 1 baris.
- **Menu:** latar gedung hidup (penghuni berjalan), tombol MAIN besar di bawah 640 px; ikon pengaturan, suara, leaderboard, album. Ringan: dari buka sampai aksi pertama ≤ 3 dtk. (Catatan benturan: panduan Des menyarankan tanpa layar PLAY; aturan menu wajib tetap dipakai dengan menu seringan ini.)
- **Kontrol:** sentuh (ketuk, seret penghuni, seret vertikal untuk lantai) dan PC (klik, seret mouse, roda untuk lantai, angka 1-3 pilih kamar di lantai aktif, Esc tutup panel). Ctrl/Cmd/Alt tidak dibajak; panel terbuka memblokir dunia.
- **Tier performa:** Low/Mid/High (FPS probe saat loading + pilihan manual): partikel 30/80/160, penghuni animasi di luar layar dihentikan, awan/latar parallax mati di Low. Target ≥ 40 FPS di HP murah.
- **Bahasa:** auto-detect en/id/ar/es/fr (fallback en), ikon globe di pengaturan, pilihan manual disimpan di `saveUserGameState` kunci `language`, Arab RTL hanya di UI (dunia tidak dicerminkan).
- **Semua umur:** tanpa kekerasan, tanpa judi/loot box, keluhan bergaya lucu.
- **Simpan:** `lib.saveUserGameState` (gedung, penghuni, koin, album, streak, bahasa, kualitas). Leaderboard `sort_ascending: false` (nilai gedung). `lib.share` saat bintang naik.

## 8. Urutan wish prompt (kecil, satu sistem per prompt)
Tiap prompt boleh ditempel ke kotak Wish astrocade.com satu per satu, tunggu selesai, cek, baru lanjut.

### Prompt 1 — Gedung piksel dan loop inti
Create a portrait 720x1280 pixel-art apartment management game. Draw the whole world into an offscreen 240x427 canvas and scale it 3x to the screen with imageSmoothingEnabled = false; round every world position to whole buffer pixels. Use one 32-color warm palette stored in game_config.json. The building is a side cross-section centered horizontally: each floor is 48 px tall and holds 3 rooms of 72x44 px; start with 1 floor where 2 rooms are open and 1 is locked (padlock). Tenants are 12x16 px chibi sprites drawn in code with 2-frame walk and idle animations, cached at load. A new tenant walks onto the sidewalk in front of the building every 15 s (max 3 waiting; when full, no more arrive). Each tenant shows a small icon bubble with a rent budget (coins) and one wish tag (Quiet, Pet, Kitchen, Music, Green, Cozy). Dragging a tenant over an empty room highlights it green (wish met and budget ok), yellow (budget ok, wish missing) or red (rent above budget, drop refused and tenant snaps back). Dropping on green/yellow moves the tenant in with a +5 coin burst. Every occupied room pops a rent coin every 12 s; tapping it collects 100%, untouched for 8 s it auto-collects 50%. Show coins top-left. Mouse drag must work the same as touch. Put all numbers (15, 3, 12, 8, 5, rent values) in game_config.json and expose them with lib.showGameParameters.

### Prompt 2 — Furnitur dan sewa
Add a furniture shop opened by a 96x96 SHOP button bottom-right (y > 1100). Each room has 4 furniture slots drawn inside the room sprite. Offer 8 pixel items: Bed (10 coins, +2 appeal, Cozy), Desk (12, +2), Plant (8, +1, Green), Air Conditioner (25, +4, Quiet), Mini Kitchen (30, +4, Kitchen), TV (20, +3), Bookshelf (15, +2, Quiet), Piano (40, +5, Music). Buying: tap item, then tap a room (highlight rooms with a free slot; tapping outside cancels). Room rent = 8 + appeal x 2, shown as a small coin number above the door. A room's wish tags come from its furniture; a tenant's wish is met if the room has that tag. Not enough coins: shake the price and play a soft error sound, never go negative. Selling furniture returns 50%.

### Prompt 3 — Keluhan dan hati
Give every tenant a mood of 0-5 hearts (start 3) shown as a tiny heart row when the room is tapped. Every 10-18 s (random per tenant) a tenant shows a complaint bubble: Leak (tap the bubble 3 times), Lights Out (tap once), Cockroach (a bug runs around the room, tap it 3 times within 4 s), Noise (tap the noisy neighbor's room), Wants Item (opens the shop filtered to the wanted item). Solving gives +1 heart (max 5) and 2 coins with a sparkle. A bubble shows a shrinking ring; after 20 s it expires: -1 heart and a grumpy face. Only one complaint per tenant at a time; max 4 complaints on screen at once. All timings in game_config.json.

### Prompt 4 — Hari Sewa (tegangan utama)
Add a Rent Day countdown of 90 s shown as a pixel calendar chip at the top center. When it reaches 0: every tenant pays rent x mood multiplier (5 hearts x1.5, 4 x1.2, 3 x1.0, 2 x0.7, 1 or 0 hearts pays 0 and moves out walking away with a thundercloud). Coins fly from each room to the coin counter. Show a 2-second summary banner (total rent, tenants who left) that disappears by itself; gameplay never pauses longer than 2 s. A tenant who moves out leaves a "bad review" that lowers all rents by 10% until the next Rent Day. If the building is empty nothing breaks: new tenants keep arriving.

### Prompt 5 — Tetangga
Give each tenant type one favorite tenant type and one disliked tenant type (e.g. Musician dislikes Bookworm, Chef likes Student). On Rent Day, each tenant with a favorite directly left or right gets +1 heart. A disliked neighbor directly left or right makes Noise complaints appear twice as often. While dragging a tenant, show small heart / lightning icons over the rooms whose neighbors they like / dislike. Add 12 tenant types to start (Student, Chef, Musician, Bookworm, Nurse, Gamer, Grandma, Painter, Baker, Gardener, Office Worker, Pet Lover), each with its own colors and budget range.

### Prompt 6 — Bintang gedung, lantai, album
Add a building rating of 1-5 stars computed from total hearts, occupied rooms and furniture value (thresholds in config). Rating up: a 2-second fanfare, unlock the next floor purchase (floor 2: 60 coins, then +50% each, max 8 floors) and 2 new tenant types (12 more, 24 total). Vertical drag (or mouse wheel) scrolls floors when the building is taller than the screen. Add a Tenant Album (icon button top-right) with 24 slots: a type is collected the first time it moves in; empty slots show a silhouette. On rating up call lib.share with the building's rating.

### Prompt 7 — Loading, menu, bahasa
Add a themed loading screen (pixel logo "Pixel Landlord", real progress bar while sprites are cached, one rotating tip line) and a light main menu whose background is the live building with tenants walking. One big PLAY button below y=640; icon buttons (min 96x96): settings, sound, leaderboard, album. From opening the game to the first action must take 3 s or less. Text detects the device language from navigator.languages (en, id, ar, es, fr; "in" maps to id; fallback en). Settings has a small globe icon opening a 5-option panel (English, Indonesia, العربية, Español, Français); a manual choice is saved with lib.saveUserGameState under "language" and beats auto-detect. All strings live in game_config.json strings.{en,id,ar,es,fr}. Arabic mirrors only UI text and menus (dir rtl), never the building, drag directions or controls. UI text uses sans-serif (pixel fonts break Arabic and accents); panels keep a pixel 9-slice frame.

### Prompt 8 — Simpan, retensi, leaderboard
Save everything with lib.saveUserGameState: floors, rooms, furniture, tenants (type, mood, room), coins, rating, album, streak, language, quality. On return, pay rent for the time away capped at 2 Rent Days and show a "While you were away" card (one tap to collect). Add a daily Special Guest (a rare tenant with double budget, changes every calendar day) and a daily login streak paying 20 / 40 / 80 coins on days 1 / 3 / 7. Submit building value (sum of rents) to the leaderboard (sort_ascending false) on every Rent Day.

### Prompt 9 — Juice, audio, kontrol PC, performa
Add juice: coin bursts, dust puffs on move-in, squash on tap, screen-safe flashes (never more than 3 per second). 8-bit WebAudio sounds for tap, coin, complaint, solve, Rent Day, error, and a cozy chiptune loop (mute in settings). lib.haptics on move-in, cockroach hit and Rent Day (app only). PC: click and mouse drag like touch, mouse wheel scrolls floors, Esc closes panels, Ctrl/Cmd/Alt combinations are ignored, an open panel blocks the world. Quality Auto/Low/Mid/High from an FPS probe during loading plus manual choice: particles 30/80/160, parallax clouds off on Low, off-screen tenants stop animating. Keep delta time capped at 0.11 s and target 40+ FPS on low-end phones.

### Prompt 10 — Polesan dan rilis
Write README.md, check every string in 5 languages fits at 720x1280, make a 2:3 thumbnail of a bright pixel apartment cross-section with happy tenants and a big coin, title "Pixel Landlord: Rent Day Rush", English description from section 1. Do not publish automatically.

## 9. Ukur setelah rilis
24-72 jam dan 7 hari setelah rilis: plays vs median akun, sudah lewat 75 plays (cold_list) dan 200 plays (gerbang cold start)? Jadwalkan update nyata tiap 3-4 hari selama 30 hari (tipe penghuni baru, set furnitur bertema, event mingguan).
