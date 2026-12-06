# Room 404: Hold Till Sunrise — Dokumen Rancangan

> Judul kerja. Genre: tower defense ringan + manajemen siang/malam, tanpa batas hari (endless).
> Platform: Astrocade, portrait 720x1280, canvas 2D prosedural (gaya visual Survive Until Payday).

## 1. Satu kalimat (hook)

**Siang hari kamu kerja cari uang untuk memperkuat kamar asrama; malam hari roh-roh nakal menyusuri lorong panjang dan mencoba menjebol pintu, jendela, dan dinding kamarmu — bertahanlah sampai matahari terbit, setiap malam.**

Apa yang membedakannya: layar dibelah dua. Kiri = bagian dalam kamar (tempat kerja, totem, kasur), kanan = lorong terbuka (tempat turret dan roh). Pemain melihat ancaman berjalan mendekat di kanan dan pertahanannya retak di dinding tengah, sambil memutuskan uang dipakai untuk turret (luar), totem (dalam), atau memperbaiki dinding.

## 2. Kalibrasi pasar dari akun (terukur, `list_my_games` 2026-12-06)

| Kelompok | Game (plays) | Catatan |
|---|---|---|
| Horor/misteri dengan latar sehari-hari | Ghost Line Express 98.603, Forbidden Dorm 58.214, Survive Until Payday 11.910 (sim kos), Midnight Hollow 5.278, HUSH 3.789 | Latar yang dikenal (bus malam, asrama, kos) unggul |
| Pertahanan/survival generik | Last Fence Standing 1.137, Midnight Breach 401, Don't Touch Water 427, MALL NIGHTMARE 290, Haunted Haven 202 | Pertahanan tanpa latar relatable lemah |

Ringkasan 5 baris:
1. **Pola pemenang (terukur):** horor ringan + latar sehari-hari Indonesia (asrama, kos, bus malam) — 3 game di atas 10 ribu plays.
2. **Pola lemah (terukur):** game pertahanan/survival dengan latar generik (pagar zombie, mall) tertahan di 200–1.200 plays.
3. **Hipotesis A:** menggabungkan visual Survive Until Payday (11,9 ribu) dengan tegangan pertahanan pintu ala Forbidden Dorm (58 ribu) memberi loop yang lebih panjang daripada keduanya.
4. **Hipotesis B:** layar terbelah (kamar vs lorong) membuat ancaman terlihat sejak jauh = tegangan yang bisa dihitung (jarak roh ke pintu).
5. **Yang diukur:** plays 72 jam dan 7 hari vs Forbidden Dorm & Survive Until Payday pada umur yang sama; posisi terhadap 200 / 5.000 / 10.000 plays.

**Risiko duplikat (wajib diperhatikan):** Forbidden Dorm (asrama + pertahanan pintu, 58 ribu) adalah game akun yang paling mirip. Karena itu:
- Judul **tidak** memakai kata "Dorm" maupun "Survive Until" (terlalu dekat dengan dua game akun).
- Mekanik inti berbeda (tower defense real-time, bukan memeriksa tamu).
- **Jangan remix** Survive Until Payday (masuk "keluarga remix"). Buat game baru dan tulis ulang gaya gambarnya (helper `rr`, `ell`, `outlinedText`, `btn3d` boleh ditulis ulang dengan pola yang sama).
- Rilis minimal 3 slot jarak dari game horor akun terakhir.

## 3. Analisis aturan plays (data mining pengguna, 2026-11-22)

| Aturan | Jawaban game ini | Status |
|---|---|---|
| Mati: < 200 plays atau median sesi < 40 dtk | Siang 1 dipersingkat 30 dtk, malam 1 mulai di dtk ~30 dan selesai di dtk ~60: pemain yang menekan MAIN hampir pasti melewati 40 dtk | Hipotesis, cek plays via `list_my_games` |
| Cold-start: ≥ 75 plays + median ≥ 40 dtk | Sama dengan di atas; thumbnail lorong + roh + pintu retak | Hipotesis |
| Skor galeri: median sesi ×1 + sesi signifikan ×1 + CTR ×0,2 | Satu siklus siang+malam ≈ 2 menit; malam 3 tercapai ≈ menit 5–6 | Hipotesis |
| Boost update: waktu paruh 3 hari | Rencana 6 update konten (bagian 13), tiap ±3 hari | Rencana |
| Boost game baru: ×1,2 s/d 5.000 plays, habis 10.000 / 30 hari | Semua polesan (loading, menu, 5 bahasa, tier) selesai sebelum rilis | Rencana |
| Players' Choice: ≥ 50.000 plays, retensi ×15, sesi > 5 menit ×10 | Run tersimpan tiap fajar (lanjut besok), leaderboard malam terbanyak, endless; sesi > 5 menit = bertahan ≥ 3 malam | Hipotesis |
| Rata-rata platform: 27% signifikan, 53% main lagi, 18% kembali | Target: "lanjutkan run" di menu + rekor pribadi → lewati 18% kembali | Tidak terukur lewat tool |
| Duplikat | Lihat risiko di bagian 2 | Wajib |
| Kuota gratis: 2 game baru, 5 republish/hari | Build per prompt memakai republish; rencanakan maks 5 per hari | Rencana |
| Pendapatan $1/1.000 plays, maks $200 | Bukan tujuan desain; tanpa iklan/tekanan beli | — |

Catatan jujur: data sesi/retensi tidak tersedia dari tool; hanya plays yang bisa diukur.

## 4. Tata letak layar (720x1280, portrait)

```
 x: 0                    360|376                    720
 y:0 ┌──────────────────────────────────────────────┐
     │ HUD: [☀ Hari 3 / 🌙 Malam 3] [🪙 245] [⏱ 0:42] [⚙]│  0–110
 110 ├─────────────────────┬┬─────────────────────────┤
     │ KAMAR (dalam)        ││ LORONG TERBUKA  ▓ tangga │ 110–180 ujung lorong (spawn)
     │  [meja kerja]  (S1)  ││                    [T1]  │
     │                      ▐▌ JENDELA  y 250–370       │
     │                      ││                          │
     │        (S2)          ▐▌ DINDING  y 480–600 [T2]  │
     │                      ││                          │
     │  [kasur]             ▐▌ PINTU    y 700–840       │
     │        (S3)          ││                    [T3]  │
 990 ├─────────────────────┴┴─────────────────────────┤
     │ Panel bawah: SIANG = [KERJA] besar + [MULAI MALAM]│ 990–1280
     │              MALAM = baterai senter + 3 item      │
     └──────────────────────────────────────────────┘
```

- **HUD (y 0–110):** panel bulat kiri atas (ikon matahari/bulan + "Hari N"/"Malam N"), koin di tengah, timer siang / sisa roh malam di kanan, ikon ⚙ 96x96 di pojok kanan atas (x 612–708, y 8–104).
- **Kamar (x 0–352, y 110–990):** lantai papan kayu, dinding belakang dengan jendela kecil, rak buku, poster. Meja kerja kiri atas (x 30–200, y 150–260), kasur kiri bawah (x 20–200, y 820–970), karakter anak asrama. Tiga **slot dukungan** berupa lingkaran putus-putus diameter 110: S1 (260, 220), S2 (180, 540), S3 (270, 860).
- **Dinding tengah (x 352–376):** tiga titik serang yang terlihat jelas: **Jendela** (y 250–370), **Dinding retak** (y 480–600, tertutup poster), **Pintu** (y 700–840). Masing-masing punya bar HP kecil di sisi lorong.
- **Lorong (x 376–720, y 110–990):** lantai keramik kotak-kotak, pagar besi di tepi kanan (x 690–720) dengan langit di baliknya (siang: biru + jemuran baju; malam: ungu tua + bulan + bintang). Ujung atas (y 110–180) = tangga gelap tempat roh muncul. Tiga **slot turret** di sisi pagar: T1 (640, 300), T2 (640, 560), T3 (640, 820), lingkaran putus-putus diameter 110.
- **Panel bawah (y 990–1280):** semua kontrol utama di bawah y 640 sesuai panduan; tombol minimal 96x96.

## 5. Gaya visual (tiru Survive Until Payday)

Diambil dari kode Survive Until Payday (`drawStaticRoom`, `drawBackWall`, `drawHUD`):
- Canvas 2D prosedural, **tanpa file aset gambar** (cepat dimuat, konsisten).
- Garis luar tebal warna `#2b2235` (2–3 px), sudut membulat (`roundRect` r 6–16), gradien linear lembut pada perabot, highlight putih transparan (`rgba(255,255,255,.15–.45)`).
- Lantai papan kayu acak deterministik (hue kayu, tinggi papan 30 px, serat bezier), bayangan lantai di tepi dinding.
- Font `"Trebuchet MS","Segoe UI",system-ui,sans-serif`, teks HUD bergaris luar tebal (outlined text).
- Tombol 3D (`btn3d`): badan berwarna + tepi bawah gelap 6 px, menekan turun 4 px saat ditekan.
- Lapisan statis (kamar, lorong) di-cache ke canvas terpisah; hanya karakter, roh, partikel, bar HP yang digambar tiap frame.
- **Siang:** palet hangat (dinding `#efe4ff`, kayu, langit biru), jemuran di pagar lorong.
- **Malam:** overlay biru-ungu `rgba(30,20,70,.55)` di lorong, lampu lorong berkedip lembut (maks 2x per detik), cahaya hangat dari lampu kamar, roh bercahaya.
- Roh bergaya kartun lucu (bentuk tetesan/kain, mata besar, tanpa darah), saat dikalahkan berubah jadi kilau "poof".

## 6. Loop inti

```
SIANG (persiapan, 60 dtk) → MALAM (bertahan, sampai semua roh habis) → FAJAR (ringkasan + simpan) → SIANG berikutnya ...
```
Tanpa batas hari. Run berakhir hanya jika **Berani (Courage)** si penghuni habis.

### 6.1 Siang (60 dtk, `dayLength`)
- **Kerja (aksi yang memakan waktu):** tekan tombol KERJA besar (x 160–560, y 1020–1150) atau meja di kamar, atau Spasi. Karakter duduk di meja; lingkaran target mengecil tiap 1,4 dtk. Tap tepat waktu: Perfect +12, Great +8, Good +5 koin. Kombo +1% per hit beruntun (maks +50%). Tap meleset memutus kombo, tanpa hukuman lain.
- **Membangun/upgrade (tidak memakan waktu):** tap slot turret, slot dukungan, atau titik serang → panel muncul dan **timer siang berhenti** selama panel terbuka (ramah anak).
- **Toko perlengkapan:** ikon tas di panel bawah (x 590–700). Item sekali pakai, maks 3 slot.
- **MULAI MALAM** (x 160–560, y 1170–1260): bisa ditekan kapan saja; sisa detik siang diubah jadi bonus 1 koin/dtk.
- Di fajar, titik serang yang jebol otomatis ditambal ke 30% HP; sisanya tetap seperti akhir malam (perbaikan penuh harus dibeli).

### 6.2 Malam (bertahan)
- Roh muncul dari tangga (atas lorong), melayang turun menyusuri lorong, lalu berhenti di depan target dan menyerang. Pilihan target: Pintu 50%, Jendela 30%, Dinding 20%.
- Turret menembak otomatis roh dalam jangkauan.
- **Senter (aksi aktif pemain):** tap/klik roh → 5 damage, jeda 0,4 dtk, tiap tap −4% baterai, isi ulang 6%/dtk. Spasi = senter ke roh terdekat dengan pintu.
- **Tambal darurat:** tap titik serang yang rusak → +10 HP, biaya 5 koin, jeda 2 dtk.
- **Jebol:** titik serang dengan HP 0 terbuka; roh masuk ke kamar dan menuju kasur. Tiap roh di dalam mengurangi Berani 5/dtk. Tap roh di dalam 2x untuk mengusirnya.
- **Berani** 100 (bar di atas kasur). Habis → run selesai.
- Malam berakhir saat semua roh malam itu kalah → animasi matahari terbit 2 dtk → ringkasan fajar.

### 6.3 Fajar (ringkasan, ≤ 5 dtk)
Kartu: malam ke-N selamat, roh diusir, koin didapat, kerusakan tiap titik. Tombol LANJUT. Run disimpan otomatis.

### 6.4 Kegagalan lembut
Saat Berani habis: karakter bersembunyi di bawah selimut (lucu, bukan seram), layar hasil: malam bertahan, rekor, posisi leaderboard. Satu kali per run: **"Coba lagi dari fajar terakhir"** (memulihkan snapshot fajar, Berani penuh). Tombol MAIN LAGI langsung memulai run baru (≤ 1 dtk).

## 7. Turret (3 slot lorong, level 1–10)

Slot T1 terbuka sejak awal, T2 terbuka di Hari 2, T3 di Hari 3. Setiap slot bisa diisi salah satu dari 3 tipe; menjual mengembalikan 50% total biaya.

| Turret | Peran | Lv1 | Per level | Lv5 bonus | Lv10 bonus |
|---|---|---|---|---|---|
| Lentera Garam | satu target | 6 dmg, 1 tembakan/dtk, jangkauan 180 px | dmg ×1,18 | jangkauan +20% | peluru menembus 2 roh |
| Lonceng Angin | area | denyut tiap 3 dtk, radius 120, 4 dmg, dorong mundur 30 px | dmg ×1,18, jeda −4% | radius +20% | stun 0,5 dtk |
| Obor Bulan | pelambat | sinar 3 dps + lambat 30% | dps ×1,18, lambat +2% (maks 48%) | jangkauan +20% | sinar memantul ke roh kedua |

- Biaya bangun 50 koin. Biaya upgrade ke level L: `round(40 × 1,35^(L−2))` → Lv2 40, Lv5 98, Lv10 ≈ 440. Total satu turret Lv10 ≈ 1.640 koin.
- Visual berubah di Lv1, Lv5, Lv10 (ukuran + warna cahaya + bintang level di bawahnya).

## 8. Bangunan dukungan (3 slot dalam kamar, level 1–5)

S1 terbuka Hari 2, S2 Hari 4, S3 Hari 6. Biaya bangun 80; upgrade ke level L: `round(60 × 1,5^(L−2))`.

| Bangunan | Efek Lv1 | Per level |
|---|---|---|
| **Kulkas Beku** | serangan roh ke pintu/jendela/dinding −12% | −6% (Lv5: −36%) |
| Kucing Keberuntungan | penghasilan kerja +10% | +5% |
| Radio Ninabobo | kecepatan tembak semua turret +8% | +4% |
| Lampu Tidur | semua titik serang pulih 1 HP/dtk saat malam | +0,5 HP/dtk |
| Lingkar Garam | roh yang masuk kamar terdiam 3 dtk | +0,5 dtk |

Satu jenis bangunan hanya boleh dibangun sekali (tidak menumpuk).

## 9. Titik serang (pintu, jendela, dinding; level 1–10)

| Titik | HP Lv1 | Per level | Biaya upgrade ke L |
|---|---|---|---|
| Pintu | 100 | +40 | `round(30 × 1,3^(L−2))` |
| Jendela | 60 | +25 | sama |
| Dinding retak | 150 | +50 | sama |

Perbaikan siang: 1 koin per 2 HP, tombol "Perbaiki semua" di panel. Visual: retakan bertambah di 66% dan 33% HP; papan kayu menempel saat upgrade.

## 10. Roh (kartun, aman semua umur)

HP dikali `1 + 0,12 × (N−1)` (N = nomor malam). Jumlah roh malam N: `min(6 + 3N, 60)`; malam 1 = 4 roh (FTUE). Jeda muncul: `max(0,6, 2,5 − 0,1N)` dtk.

| Roh | Mulai malam | HP | Kecepatan | Serangan | Koin |
|---|---|---|---|---|---|
| Wisp (gumpalan cahaya) | 1 | 20 | 60 px/dtk | 4/dtk | 3 |
| Selimut Melayang | 3 | 70 | 35 | 8/dtk | 8 |
| Si Cekikik (cepat) | 5 | 12 | 120 | 3/dtk | 4 |
| Kelelawar Bayang (terbang lewat pagar langsung ke jendela) | 4 | 25 | 80 | 5/dtk | 5 |
| **Gumpal Raksasa (bos)** | tiap malam ke-5 | 400 | 25 | 20/dtk, memecah 3 Wisp saat kalah | 100 |

## 11. Perlengkapan sekali pakai (toko, maks 3 dibawa)

| Item | Harga | Efek |
|---|---|---|
| Kantong Garam | 30 | lempar ke lorong: area lambat 50% selama 5 dtk |
| Jimat Kertas | 40 | satu titik serang kebal 5 dtk |
| Papan Kayu | 25 | +40 HP ke satu titik |
| Baterai Cadangan | 15 | senter penuh seketika |

Malam hari, item dipakai lewat 3 tombol 110x110 di panel bawah (y 1100–1210) atau tombol 1/2/3.

## 12. FTUE (disesuaikan untuk tower defense siang/malam)

| Waktu | Yang terjadi |
|---|---|
| dtk 0 | Setelah MAIN, langsung Hari 1 (siang 30 dtk khusus FTUE). Panah memantul di tombol KERJA. Tanpa teks panjang. |
| dtk 2–6 | Tap pertama → koin terbang ke HUD; Perfect pertama memberi ledakan koin + getar ringan (aha 1). |
| dtk ~10 | Koin ≥ 50 → slot T1 bersinar + panah. Tap → panel hanya menampilkan Lentera Garam (bangun pertama gratis). |
| dtk ~30 | Malam 1 otomatis: 4 Wisp lambat. Panah di Wisp pertama + ikon tangan "tap". Tap → Wisp jadi kilau + koin (aha 2). |
| dtk ~60 | Fajar 1: ringkasan singkat. Pintu menunjukkan retak kecil → panah ke pintu (upgrade/perbaikan diajarkan di Hari 2). |
| menit 2 | Hari 2: slot T2 dan S1 terbuka (Kulkas Beku disorot pertama kali). |
| menit 4–6 | Hari 3–4: T3, toko perlengkapan, Selimut Melayang muncul. |
| ± menit 10 | Malam 5: bos pertama. |

- Petunjuk berupa panah dan sorotan di dunia game, tidak ada jendela teks. Fitur dibuka bertahap.
- Pengaturan punya "Lewati petunjuk"; status FTUE disimpan (`ftueDone`) di `saveUserGameState`. Pemain lama langsung mendapat siang 60 dtk.
- Tanpa popup pilih bahasa di run pertama.

## 13. Retensi dan jadwal update

- **Simpanan:** setiap fajar, snapshot run (malam, koin, semua level, item, Berani) + rekor + pengaturan + bahasa + kualitas + `ftueDone`. Menu menampilkan tombol **LANJUTKAN (Malam N)** jika ada run tersimpan.
- **Leaderboard:** skor = `malam selamat × 1000 + roh diusir`, `sort_ascending: false`, dikirim saat run berakhir.
- **Update tiap ±3 hari setelah rilis** (setiap update mengubah konten nyata):
  1. Turret ke-4 (Kipas Dupa Wangi: dorong mundur beruntun)
  2. Roh baru (Bayangan Pemalu: tak terlihat sampai disenter)
  3. Malam Bulan Ungu (event: roh ×1,5, koin ×2) tiap malam ke-7
  4. Tema kamar kosmetik (dibuka di malam 5/10/15)
  5. Tantangan harian (seed tetap per tanggal)
  6. Bangunan dukungan ke-6 (Rak Buku Doa → turret +1 jangkauan)

## 14. Standar wajib

- **Loading screen:** latar lorong malam + bulan, judul, bar progres nyata (tahapan: string, cache layer kamar siang/malam, cache sprite roh, audio, probe FPS). Selesai → menu.
- **Menu utama bertema:** potongan kamar + lorong di belakang, roh kecil melayang lambat di lorong, tombol MAIN besar (x 160–560, y 900–1040), LANJUTKAN di atasnya bila ada simpanan, ikon 96x96: leaderboard, suara, pengaturan. Rekor terlihat. Musik menu lembut misterius (WebAudio prosedural).
- **Kontrol PC & mobile:** sentuh/klik untuk semua; keyboard: Spasi = kerja (siang) / senter (malam), 1/2/3 = item, Q/W/E = pilih slot turret, Enter = mulai malam, Esc = jeda. `lib.shouldUseTouchControls()` menentukan apakah petunjuk tombol keyboard ditampilkan.
- **Tier performa Auto/Low/Med/High:** probe FPS 2 dtk saat loading. Low: DPR ≤ 1, tanpa `shadowBlur`, partikel maks 40, kedip lampu mati. Mid: DPR 1,5, partikel 120. High: DPR 2, partikel 250, cahaya roh. Pooling roh/partikel/proyektil; delta time maks 0,11 dtk. Target 30 FPS (low), 60 FPS (mid/high).
- **Bahasa:** auto-detect `navigator.languages` → en/id/ar/es/fr (awalan `in` → `id`), fallback `en`. Ikon globe di pengaturan, pilihan manual disimpan di kunci `language`. Arab: HUD/menu dicerminkan, **dunia game tidak** (kamar tetap kiri, lorong tetap kanan).
- **Semua umur:** roh lucu, "diusir" bukan "dibunuh", tanpa darah/jumpscare keras, tanpa judi/loot box, tanpa iklan. Suara & getar bisa dimatikan. Kilatan maks 2 per detik.
- **Getar (`lib.haptics`):** Perfect kerja, turret selesai dibangun, titik serang jebol, bos kalah.

## 15. Parameter `game_config.json` (bisa disetel)

```json
{
  "cfg": {
    "dayLength": 60, "ftueDayLength": 30,
    "workBeat": 1.4, "workPay": { "perfect": 12, "great": 8, "good": 5 },
    "comboStep": 0.01, "comboMax": 0.5, "earlyBonusPerSec": 1,
    "courageMax": 100, "courageDrainPerSpirit": 5,
    "flash": { "damage": 5, "cooldown": 0.4, "cost": 4, "recharge": 6 },
    "emergencyRepair": { "hp": 10, "cost": 5, "cooldown": 2 },
    "targetWeights": { "door": 0.5, "window": 0.3, "wall": 0.2 },
    "spiritHpGrowth": 0.12, "spiritBaseCount": 6, "spiritPerNight": 3, "spiritMaxCount": 60,
    "turretBuildCost": 50, "turretUpgradeBase": 40, "turretUpgradeGrowth": 1.35, "turretDmgGrowth": 1.18,
    "supportBuildCost": 80, "supportUpgradeBase": 60, "supportUpgradeGrowth": 1.5,
    "defenseUpgradeBase": 30, "defenseUpgradeGrowth": 1.3,
    "bossEvery": 5
  },
  "persistent_storage_config": { "leaderboard": { "sort_ascending": false } }
}
```

Semua angka di atas adalah titik awal; setel lewat `lib.showGameParameters` setelah playtest.

## 16. Hook test

| Syarat | Jawaban |
|---|---|
| Satu kalimat + hook di judul | "Room 404" + "Hold Till Sunrise" = tahan sampai pagi |
| Satu tegangan terhitung | jarak roh ke pintu (lorong 700 px, kecepatan 35–120 px/dtk), HP pintu 100 |
| Satu mekanik utama | bertahan malam (turret + senter); kerja siang adalah sumber koin sederhana |
| Kepuasan pertama 10–30 dtk | Perfect pertama (dtk 2–6), Wisp pertama kalah (dtk ~30) |
| Retensi tidak menunda rilis | simpanan fajar + leaderboard masuk di prompt 5, sebelum konten tambahan |

Alternatif judul (semua tanpa "Dorm"/"Survive Until"): *Don't Let Them In: Room 404*, *Hallway Haunt*, *Sunrise Siege*.
