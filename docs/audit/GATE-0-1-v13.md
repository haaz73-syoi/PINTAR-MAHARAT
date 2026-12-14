# Laporan GATE 0 + GATE 1: Audit RAWI v13

- **Tarikh:** 14 Disember 2026
- **Folder:** `~/Downloads/RAWI-v13-Laptop` di laptop thes-air
- **Saiz:** 51 MB, 40 fail
- **Cara audit:** baca sahaja. Tiada fail asal yang diubah, dipindah atau dipadam.
- Arahan gate: `docs/GATES.md`.

## Status ringkas

| Gate | Status | Sebab |
|---|---|---|
| GATE 0: Audit v13 | **PASS (bersyarat)** | Semua 40 fail disemak dan struktur difahami. v13 belum dimainkan di skrin, jadi aliran sebenar belum dilihat (lihat 0.5). |
| GATE 1: Inventori aset + peta rujukan | **PASS** | 4 percanggahan rujukan sudah diputuskan pemilik pada 14 Dis (lihat 1.5). |

---

## GATE 0

### 0.1 Semua fail yang ditemui

| Kumpulan | Fail |
|---|---|
| Pelancar | `BACA-DAHULU.txt`, `start.py`, `START-RAWI.command`, `START-RAWI-Windows.bat`, `index.html` |
| Kod (bundle) | `assets/rawi.js` (1.08 MB), `assets/style.css` (260 KB) |
| Fon | `_next/static/_vinext_fonts/geist-*`, `geist-mono-*` |
| Jenama | `branding/rawi-opening.mp4` (7.1 MB), `branding/rawi-splash.jpeg`, `og.png`, `favicon.svg` |
| Watak (gambar) | `characters/{hamzah,idris,umar,asiah}-sheet.png` (sekitar 4 MB setiap satu) |
| Watak (video) | `characters/{hamzah,idris,umar,asiah}.mp4` (sekitar 1.7 MB setiap satu) |
| Watak (3D) | `characters/models/{nama}/{nama}-v1.glb` (2.7–2.9 MB), `characters/models/manifest.json` |
| Dunia / UI | `images/rawi-home.webp`, `materials/scholarly-atlas.png`, `sanad-template.png` |

### 0.2 Fungsi setiap kumpulan fail

- **Pelancar:** `start.py` membuka pelayan Python di `127.0.0.1:8765` dan membuka pelayar. `index.html` memaparkan mesej bantuan jika fail dibuka terus dengan `file:`.
- **Kod:** satu fail besar React + Three.js r186, dibina dengan vinext/Next export.
  - Tiada React Three Fiber.
  - Tiada Firebase, tiada log masuk, tiada pangkalan data.
  - Kemajuan disimpan dalam `localStorage`, pada kunci `rawi-madinah-progress` dan `rawi-rpg-settings`.
- **Kandungan dalam kod:**
  - 6 bab: Madinah → Kufah, Makkah, Basrah, Damsyik → cabaran akhir di Mesir ("Six cities · 48 records").
  - Rekod rawi, kuiz dan NPC: pemandu, ulama biografi, jurutulis pasar, penjaga halaqah, tuan karavan, arkivis Kufah.
  - Atlas ilmu, koleksi "My Hifz", cabaran sanad dan sijil.
  - Tetapan, termasuk mod kualiti rendah.
- **Mikrofon:** `getUserMedia` + `MediaRecorder` untuk latihan bacaan.
  - Murid rakam suara sendiri, maksimum 2 minit.
  - Bacaan **tidak dinilai automatik**, dan suara kekal dalam peranti.
  - Ada mesej bila mikrofon ditolak.
- **3D:** `EffectComposer` + SSAO. Ada mesej bila WebGL gagal ("Your browser could not start the 3D world…").
- **Model GLB:** setiap satu sekitar 31–35 ribu segi tiga dan berangka (skinned). Animasi: Idle, Walk, Run, Read, Listen, Collect, Map, Sanad. `manifest.json` menyatakan "prototype, reviewed: false".

### 0.3 Aset yang perlu dikekalkan (sebagai rujukan)

| Aset | Guna dalam rebuild |
|---|---|
| `rawi-splash.jpeg` (logo emas, masjid dalam huruf A) | Sudah dipakai sebagai logo menu. Kekal. |
| `rawi-home.webp` (4 watak berjalan melalui gerbang) | Rujukan utama suasana: senja keemasan, gerbang, kota berkubah. |
| `og.png` | Rujukan gambar kongsi (Open Graph). |
| `sanad-template.png` | Rujukan susun atur Sijil Sanad (Langkah 9). Teks mesti ditukar kepada "pencapaian permainan, bukan ijazah". Ia kini menyebut "earned permission to continue", yang boleh disalah faham sebagai ijazah. |
| `scholarly-atlas.png` (16 tekstur) | Batu, bata, kayu, linen, kulit, kertas dan corak geometri biru-emas, untuk bahan dunia 3D. Lesen perlu disahkan (lihat 0.5). |
| `*-sheet.png` dan `*.mp4` watak | Rujukan rupa watak versi v13. Bercanggah dengan lakaran baharu (lihat 1.5). |
| `rawi-opening.mp4` | Video pembuka (zarah emas atas biru gelap). Boleh dipakai semula untuk skrin muat. |
| Model `*-v1.glb` | **Tidak dipakai.** Pemilik menolaknya ("macam Minecraft"). Disimpan hanya sebagai rujukan nama animasi. |

### 0.4 Fungsi yang perlu dibina semula

| Fungsi v13 | Status dalam rebuild |
|---|---|
| Menu + logo + latar | ✅ Sudah hidup |
| Log masuk | ✅ Baharu (Google, emel, tetamu). v13 tiada log masuk. |
| Pilih watak | ✅ Ada, tetapi masih guna model pengganti |
| Prolog | ✅ Teks sahaja |
| Dunia Madinah 3D + kawalan | ⏳ Langkah 6 |
| 8 rekod Madinah + NPC | ⏳ Langkah 7. Fakta v13 mesti disemak semula dengan kitab 01/02. |
| Kuiz | ⏳ Langkah 8 |
| Cabaran sanad + sijil | ⏳ Langkah 9 |
| Rakaman bacaan (mikrofon) | ⏳ Belum dalam pelan Peringkat 1 (ditangguh). Perlu keputusan pemilik. |
| Atlas, "My Hifz", tetapan kualiti | ⏳ Belum dirancang |
| 5 kota lain | Ditangguh (bukan Peringkat 1) |
| Mesej WebGL gagal / aset gagal | ⏳ Perlu dibina (GATE 2) |

### 0.5 Perkara yang belum dapat disahkan

1. **v13 belum dimainkan di skrin.** Analisis dibuat daripada kod yang dimampatkan (minified) dan senarai 307 teks, jadi aliran sebenar setiap skrin belum dilihat. Jika pemilik mahu, buka `START-RAWI.command` dan hantar tangkapan skrin setiap skrin.
2. **Lesen dan sumber aset:**
   - Gambar watak, latar dan tekstur kelihatan dijana AI.
   - Siapa yang jana, dan dengan alat apa? (Saya anggap pemilik, dengan ChatGPT/Codex.)
   - `scholarly-atlas.png`: dijana atau dimuat turun?
3. **Fakta kandungan v13.** Contohnya Qalun lahir 120 H dan wafat 220 H, dan Warsy ke Madinah 155 H. Semuanya belum disemak dengan kitab 01/02, jadi dianggap draf.
4. **Bunyi/muzik:** tiada fail audio dalam v13, selain audio dalam video, yang belum didengar.
5. **Kotak `asiah.mp4` dan video lain:** hanya bingkai pertama yang dilihat.

---

## GATE 1: Peta rujukan

### 1.1 Warna

| Peranan | v13 | Rebuild sekarang |
|---|---|---|
| Latar | `#102a2b` (hijau-teal gelap) | `#16213d` / `#0d1428` (biru lazuardi) |
| Emas utama | `#dfbf7e` | `#d4ad55` / `#f0d48c` |
| Teks | `#f2e9d5` / `#f3ead8` (gading) | `#f1e6c8` (vellum) |
| Aksen | `#335655` / `#294444` (teal) | `#2c7a6c` (oasis), `#c98f4e` (dune) |
| Gambar jenama (logo, sijil, splash) | **biru gelap + emas** | biru gelap + emas ✅ |

UI v13 berwarna teal, tetapi semua gambar jenamanya berwarna biru gelap + emas. Rebuild mengikut gambar jenama.

### 1.2 Tipografi

- **v13:** Georgia (tajuk) dan Geist (teks). Tiada fon Arab khas.
- **Rebuild:** Reem Kufi (tajuk), Alegreya (teks) dan Amiri (Arab). Lebih sesuai untuk 3 bahasa. **Cadangan: kekal.**

### 1.3 Susun atur, kamera, gerakan

- **Susun atur v13:** panel gelap berbingkai emas, dan kad bucu bersudut geometri (lihat helaian watak).
- **Kamera v13:** orang ketiga dengan "Drag to look", dan penanda emas bergerak.
- **Gerakan v13 (CSS):** guna `cubic-bezier(.22,1,.36,1)` dan beberapa yang lain.
  - `linear` muncul 55 kali, tetapi kebanyakannya `linear-gradient` (bukan gerakan).
  - `prefers-reduced-motion` hanya muncul sekali.
  - Rebuild mesti lulus GATE 4: tiada easing linear pada gerakan utama, dan hormat reduced-motion.

### 1.4 Watak dalam v13

| Watak | Gelaran v13 | Kota v13 | Rupa v13 |
|---|---|---|---|
| Hamzah | The Sanad Hunter | **Kufah** | Serban putih, skarf teal, jubah krim bercorak, beg kulit, gulungan sanad |
| Idris | The Archivist | **Madinah** | Sama seperti Hamzah, tetapi tanpa serban, dan memegang kitab |
| Umar | The Rawi Explorer | **Basrah** | Sama, dengan rambut kusut dan skarf kelabu-biru |
| Asiah | The Scholar | **Mesir** | Tudung krim berjalur merah, dan pakaian pengembara yang sama |

Keempat-empat watak v13 memakai **pakaian seragam pengembara-pelajar** (skarf, beg kulit, kompas, bekas sanad), dengan gaya animasi 3D (seperti Pixar).

### 1.5 Percanggahan rujukan (HARD STOP: perlu keputusan pemilik)

1. **Kota asal watak.**
   - `docs/cerita/watak.md` (diluluskan 10 Dis): Hamzah Kufah, Idris **Damsyik**, Umar Basrah, Asiah **Makkah**.
   - v13: Idris **Madinah**, Asiah **Mesir**.
   - Cadangan saya: ikut `watak.md`, kerana ia versi terbaru yang pemilik luluskan.
2. **Rupa watak.** Terdapat 3 rujukan yang berbeza:
   - (a) helaian v13: seragam pengembara, skarf teal, gaya Pixar;
   - (b) lakaran ChatGPT 10 Dis: setiap watak berbeza, gaya lukisan;
   - (c) `depan.png` / `belakang.png` Hamzah: gaya kartun 3D, ikut lakaran (b).

   Satu gaya mesti dipilih untuk keempat-empat watak. Cadangan saya: **rupa (b) dengan gaya rendering (c)**, kerana (c) paling mudah dijadikan 3D.
3. **Rakaman bacaan (mikrofon).** v13 ada fungsi ini, tetapi pelan rebuild menangguhkannya. Perlu dimasukkan dalam Peringkat 1?
4. **Teks sijil v13:** "earned permission to continue" dan "Verified by Sheikh / Mentor" boleh disalah faham sebagai ijazah. Cadangan saya: tukar kepada teks "pencapaian permainan" yang jelas.

### Keputusan pemilik (14 Dis 2026)
1. **Kota:** ikut `watak.md`. Hamzah dari Kufah, Idris dari Damsyik, Umar dari Basrah, Asiah dari Makkah.
2. **Rupa:** ikut lakaran (b), dengan gaya kartun 3D seperti (c) `depan.png` Hamzah. Gaya ini dipakai untuk keempat-empat watak.
3. **Mikrofon:** ditangguh, bukan dalam Peringkat 1.
4. **Sijil:** reka letak v13 dikekalkan sebagai rujukan. Teks sijil akan ditulis oleh pemilik, dan tetap mesti menyatakan ia pencapaian permainan, bukan ijazah.

### 1.6 Apa yang mesti kekal vs boleh berubah

- **Mesti kekal:**
  - logo RAWI dan subtajuk;
  - biru gelap + emas + gading;
  - suasana senja keemasan, gerbang dan kota berkubah;
  - 4 nama watak;
  - aliran Madinah → rekod → kuiz → sanad → sijil;
  - sijil bukan ijazah;
  - suara murid kekal dalam peranti (jika mikrofon dibina).
- **Boleh berubah:**
  - fon (sudah ditukar);
  - UI teal kepada lazuardi;
  - model 3D (dibina semula sepenuhnya);
  - log masuk dan simpanan awan (baharu);
  - 3 bahasa dan RTL (baharu);
  - cerita watak (versi 2).

### 1.7 Peranan Three.js dan Blender

- **Three.js** (melalui React Three Fiber) menjalankan dunia dalam pelayar: memaparkan model, cahaya, kamera, kawalan, animasi semasa main, dan kesan seperti bloom.
- **Blender** ialah bengkel di luar permainan. Di situ model watak dibentuk, diberi tulang (rig) dan animasi, kemudian dieksport sebagai fail `.glb`. Fail `.glb` itulah yang dimuatkan oleh Three.js.

Ringkasnya, Blender membuat patung, dan Three.js meletakkannya di pentas.
