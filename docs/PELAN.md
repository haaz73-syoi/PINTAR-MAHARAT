# Pelan: RAWI dibina semula dari kosong (Peringkat 1: Madinah)

> Nama permainan: **RAWI**. Nama repo kekal `haaz73-syoi/PINTAR-MAHARAT` (pemilik memutuskan untuk tidak menukar nama repo).

## Konteks
- Awak (guru Tahfiz & Qiraat, SMKA Putrajaya) pernah bina **RAWI v13** dengan ChatGPT Codex dalam masa 3 hari. Fail itu ada di laptop, dalam `~/Downloads/RAWI-v13-Laptop`.
- v13 ada 6 kota, 48 rekod, kuiz, watak 3D dan sijil sanad. Tetapi semua teksnya dalam BI, tiada log masuk, tiada pangkalan data, dan ia hanya berjalan di localhost.
- Keputusan awak: **bina semula dari kosong, semua kod ditulis oleh Claude.** v13 dijadikan **rujukan sahaja** dan tidak disalin ke repo. Masa tidak menjadi isu, matlamatnya hasil yang "wow".
- Tambahan berbanding v13:
  - **Firebase** (log masuk + rekod murid)
  - **3 bahasa** (BM / EN / AR) yang boleh ditukar dalam permainan, dengan RTL penuh untuk Arab
  - Diterbitkan di internet
- **Kekangan peranti murid yang lemah diketepikan buat masa ini.** Utamakan kualiti visual.
- Peringkat 1 = **Madinah penuh**. Watak 3D guna **aset percuma CC0** (contohnya Quaternius atau Kenney), dengan lesen disemak semasa muat turun.

## Pilihan teknikal (keputusan Claude)
- **Vite + React + TypeScript.** React untuk menu dan HUD. Three.js melalui **@react-three/fiber + drei** untuk dunia 3D.
- **@react-three/rapier** untuk fizik dan perlanggaran. **@react-three/postprocessing** untuk kesan visual seperti bloom, vignette dan cahaya "golden hour".
- **i18next** untuk 3 bahasa. `dir="rtl"` ditukar secara automatik untuk Arab. Fon Amiri untuk teks Arab.
- **Firebase:**
  - Auth: Google + emel/kata laluan dengan pengesahan emel
  - Firestore: profil, kemajuan dan cubaan kuiz
  - Hosting
- **GitHub Actions** terbitkan laman ke Firebase Hosting secara automatik setiap kali ada push ke `main`.
- Seni bina Madinah (kubah, gerbang, menara, rumah, pasar, pokok kurma) **dibina secara prosedural dari kod**. Hanya watak, dan mungkin bunyi, diambil dari pek CC0.

## Struktur projek (repo `PINTAR-MAHARAT`)
```
arkib/lahn-index.html        ← index.html lama dipindah ke sini
src/
  app/        (routing skrin, state global)
  ui/         (menu, log masuk, pilih watak, HUD, kuiz, sijil, tetapan bahasa)
  world/      (scene Madinah, bangunan prosedural, pencahayaan, pemain, NPC, penanda)
  content/    madinah.ms.json, madinah.en.json, madinah.ar.json  (rekod, dialog, kuiz)
  i18n/       ms.json, en.json, ar.json  (teks antara muka)
  firebase/   (init, auth, progress, attempts)
public/models/  (watak CC0 + LICENSE)
firestore.rules, firebase.json, .github/workflows/deploy.yml
```

## Langkah 0: Pasang skill dari GitHub (sebelum mula kod)
Skill dipasang dalam repo `.claude/skills/` supaya kekal untuk setiap sesi. Fail LICENSE sumber turut disertakan.

**Cara memasang dengan selamat:** Sebelum memasang, saya baca setiap `SKILL.md` dan semua skrip di dalamnya. Skill yang mengandungi arahan mencurigakan tidak akan dipasang. Kemudian satu commit dan push ke `main`.

| Bidang | Skill | Sumber (★ GitHub) |
|---|---|---|
| Reka bentuk UI | `frontend-design` | anthropics/skills (rasmi, ★206k) |
| Semakan UI/UX | `web-design-guidelines` | vercel-labs/agent-skills |
| React | `react-best-practices` | vercel-labs/agent-skills |
| 3D | `three-best-practices`, `r3f-best-practices` | emalorenzo/three-agent-skills |
| Firebase | `firebase-basics`, `firebase-auth-basics`, `firebase-firestore`, `firestore-rules-creation`, `firebase-security-rules-auditor`, `firebase-hosting-basics` | firebase/agent-skills (rasmi Google) |
| Ujian | `webapp-testing` (Playwright + tangkapan skrin) | anthropics/skills |
| Kualiti kerja | `test-driven-development`, `systematic-debugging`, `verification-before-completion` | obra/superpowers (★335k) |

**Sudah ada:** `grilling` / `grill-me` (mattpocock/skills, ★343k).

**Sengaja tidak dipasang:**
- **hallmark (7 MB):** Skill ini direka untuk laman web biasa, dan bertindih dengan `frontend-design`.
- **Rangka kerja penuh superpowers / ECC:** Ia mengambil alih cara kerja keseluruhan dan akan bercanggah dengan aliran grill kita.
- **Skill enjin permainan lain** (Godot, Unity, Roblox): Tidak relevan, kerana kita guna Three.js.

## Langkah kerja (satu langkah = tangkapan skrin kepada awak, kemudian push ke `main`)
1. **Kemas rumah.**
   - Kemas kini `CLAUDE.md` dengan keputusan baharu: buang kekangan peranti lemah, tambah 3 bahasa, React/R3F, CC0, dan nyatakan v13 sebagai rujukan.
   - Pindah `index.html` lama ke `arkib/`.
   - Kemas kini memori: v13 hanya rujukan, kod sepenuhnya oleh Claude.
2. **Rangka projek.**
   - Vite + React + TS, ESLint, struktur folder dan token reka bentuk (biru gelap + emas + kertas lama, seperti gaya v13).
   - Sistem bahasa BM/EN/AR dengan RTL.
3. **Firebase (bersama awak).**
   - Saya pandu awak langkah demi langkah: cipta projek, hidupkan Auth (Google + Emel), Firestore dan Hosting, kemudian salin konfigurasi web.
   - Simpan *service account* sebagai GitHub Secret.
   - Saya tulis `firestore.rules`: murid hanya boleh baca dan tulis data sendiri.
4. **Log masuk / daftar.**
   - Google, atau emel dengan pengesahan.
   - Profil: **nama + kelas** (data minimum).
5. **Menu utama + pilih watak** (4 watak CC0, pakaian dan warna gaya Arab).
6. **Dunia Madinah 3D.**
   - Padang pasir, masjid berkubah, rumah ilmu, pasar dan pokok kurma.
   - Pencahayaan senja dan zarah debu.
   - Kawalan orang ketiga: WASD + seret tetikus, dan joystick sentuh.
   - Perlanggaran, prompt interaksi, penanda emas dan peta mini.
   - Idea: pandangan rumah "tanpa bumbung" (dari atas, lampu malam) untuk melihat ke dalam rumah ilmu / halaqah. Diilhamkan daripada tutorial three.js Meng To yang dikongsi pemilik.
   - **Keputusan grill 14 Dis 2026 (menggantikan butiran di atas jika bercanggah):**
     - Madinah zaman Imam Nafi', **tanpa kubah hijau**, ditanda "gambaran rekaan". Butiran seni bina dicatat bersama sumber dan disahkan pemilik.
     - Satu peta terbuka sekitar 400 × 400 m (boleh dibesarkan), **tanpa skrin muat dalam kota** (pintu bangunan dibuka terus dalam dunia). **Portal** hanya untuk pergi dari kota ke kota. Dalam Peringkat 1, satu portal berkunci di hujung utara ("akan datang").
     - Susun atur:
       - Ketibaan Kafilah di selatan (titik mula; dahulu "tempat karavan");
       - pasar;
       - Masjid Nabawi di tengah, dengan rumah ilmu di sebelahnya;
       - kebun kurma dan telaga di timur;
       - portal di utara.
       - Peta pandangan atas diluluskan pemilik dahulu (`docs/peta/`).
     - Hujrah tidak dimodel secara terperinci dan tidak boleh dimasuki. Dalam masjid, pemain berjalan perlahan. Syeikh tanpa muka.
     - Gaya visual sama dengan watak (separa realistik bergaya lukisan), dengan tekstur CC0.
     - Waktu ikut jam peranti, dan pemain boleh pilih siang, senja atau malam. Kualiti: Auto, Tinggi, Rendah.
     - Peta kecil, anak panah ke rekod, penanda emas dan butang E/ketik mesti cantik, ikut gaya menu RAWI (panel gelap, bingkai emas).
     - Hamzah v0 dipakai untuk semua watak buat sementara.
     - Kemudian: orang ramai dengan wajah dan pakaian berbeza (bukan watak utama), dan haiwan (unta, kambing, burung).
     - **Tunggangan (16 Dis 2026):** unta dan kuda dibina pemilik dalam Blender; dirangka dan dianimasi oleh Claude (`tools/blender/haiwan/`).
       - Empat unta (satu tunggangan, tiga unta muatan) dan dua kuda (putih dan Barq) di Ketibaan Kafilah. Sejak 25 Dis 2026 **semuanya boleh ditunggang**.
       - E atau butang Naik/Turun. Unta melutut ketika naik dan turun; kuda menjulang sekali bila penunggang duduk.
       - Laju: unta 2/7 m/s, kuda 2/11 m/s (jalan/lari).
       - Haiwan tidak boleh masuk masjid, rumah atau rumah ilmu.
       - Turun dalam 4.2 m dari tiang, haiwan diikat; jika tidak, ia merayau berdekatan.
     - Cara kerja:
       1. peta pandangan atas;
       2. rangka kasar seluruh peta;
       3. kemaskan setiap kawasan satu demi satu, dengan tangkapan skrin 6 saiz landscape sebelum push.
7. **Kandungan Madinah.**
   - 8 rekod: 4 Qalun + 4 Warsy (Imam Nafi'). NPC guru, jurutulis pengembara dan syeikh.
   - Rujuk BIOGRAFI IMAM QIRAAT (10 kitab, lihat `CLAUDE.md`), dengan kitab/jilid/halaman bagi setiap fakta. Teks v13 hanya sebagai panduan susunan.
   - Draf diambil dari teks v13. Setiap item ada rujukan dan status `semakan: belum`. **Awak semak dan sahkan** semua fakta dan teks Arab.
8. **Kuiz.**
   - Kuiz Qalun dan kuiz Warsy, setiap satu ada 3 tahap.
   - Penjelasan ditunjukkan bila jawapan salah.
   - Markah, tahap dan masa disimpan ke Firestore.
9. **Cabaran sanad syeikh + Sijil Sanad.**
   - Sijil memaparkan nama murid dan boleh dimuat turun sebagai PNG.
   - Sijil menyatakan dengan jelas bahawa ia *pencapaian permainan, bukan ijazah*.
10. **Kemasan "wow".**
    - Sinematik kamera pembukaan, muzik dan bunyi (CC0), peralihan skrin.
11. **Terbit.**
    - Aliran GitHub Actions ke Firebase Hosting. Awak dapat pautan sebenar.

## Perlu daripada awak
- Ikut panduan Firebase di komputer (sekitar 10 minit).
- Fail logo.
- Senarai kelas untuk borang profil.
- Rujukan visual (kalau ada).
- Semakan kandungan dan teks Arab sebelum murid guna.

## Ditangguh (bukan Peringkat 1)
- 5 kota lain
- Rakaman bacaan / audio qari
- Kuiz MediaPipe Hands
- Mod kelas live
- Papan pemuka guru dan eksport ke Google Sheet
- Pengoptimuman untuk peranti lemah
- Repo private (sebelum projek siap)
- **Video prolog dan cerita watak (sinematik 3D):** pemilik setuju (17 Dis) guna skill `cinematic-blender-shots` daripada repo `Prithvi-Web/cinematic-city-blender` (lesen MIT; dikongsi pemilik melalui Threads) bila sampai ke kerja ini. Skill itu membina syot Blender dari kod dan merender klip (Cycles) di komputer sendiri, jadi render dibuat di laptop pemilik (bekas Claude tiada GPU). Belum dipasang: baca dan semak isinya dahulu, salin folder `skill/` sahaja ke `.claude/skills/` dengan LICENSE dan catatan dalam `SUMBER.md`, grill dahulu (babak, panjang, resolusi, masa render). Idea kecil daripadanya untuk game: beza warna rawak kecil pada setiap bata/papan (warna bucu), tanpa menambah beban

## Pengesahan
- `npm run build` dan `tsc --noEmit` lulus tanpa ralat.
- Playwright: tangkapan skrin desktop (1440×900) dan telefon (iPhone) untuk setiap skrin, dan dalam setiap bahasa (BM/EN/AR, semak RTL). Tiada ralat konsol.
- Firebase Emulator: uji `firestore.rules`. Murid A tidak boleh baca data murid B.
- Main penuh Madinah: log masuk → pilih watak → kumpul 8 rekod → 2 kuiz → cabaran syeikh → sijil. Pastikan rekod muncul dalam Firestore.
- Selepas terbit: awak uji pautan sebenar di laptop dan telefon.

## Status terkini (17 Disember 2026)
- ✅ Langkah 0: 16 skill dipasang (`.claude/skills/SUMBER.md`)
- ✅ Langkah 1: kemas rumah
- ✅ Langkah 2: rangka projek. Menu utama 3 bahasa (BM/EN/AR, RTL) dengan dunia padang pasir 3D
- ✅ Langkah 3: Firebase
  - ✅ A1: projek dicipta, Project ID `rawi-d6fde` (dalam `.firebaserc`)
  - ✅ `firestore.rules` + 13 ujian lulus (`npm run test:rules`)
  - ✅ A2: aplikasi web `rawi-web`, config dalam `src/firebase/app.ts` (tanpa Analytics)
  - ✅ A3: log masuk Google + Emel/Kata laluan dihidupkan
  - ✅ A4: Firestore `(default)` dicipta (production mode)
  - ✅ A5: secret `FIREBASE_SERVICE_ACCOUNT` di GitHub
  - ✅ Bahagian B: robot penerbit `.github/workflows/deploy.yml` hijau. Laman hidup di https://rawi-d6fde.web.app (hosting + peraturan Firestore diterbitkan setiap push ke `main`)
- ✅ Skrin utama (sebahagian Langkah 5): logo pemilik, lukisan Madinah (ChatGPT, `public/brand/SUMBER.md`) dengan kesan hidup, butang mula berikon. Masjid 3D prosedural jadi latar ganti. Skrip render Blender dalam `tools/blender/`
- ✅ Langkah 4: log masuk Google / emel (dengan pengesahan), tetamu (Anonymous, Madinah sahaja, dipautkan bila mendaftar), profil nama penuh + Tingkatan 1–5 + nama kelas, cip nama di menu. Peraturan Firestore 18 ujian; E2E dengan emulator. Teks Arab menunggu semakan pemilik
- 🔄 Langkah 5, pilih watak:
  - ✅ 5A Panduan Cerita Watak (`docs/cerita/watak.md`), dengan prompt lakaran (A), klip Flow (B), gerakan Flow (C) dan helaian pose ChatGPT (D)
  - ✅ 5B data: `users/{uid}/heroes/{heroId}` dengan kemajuan dan cubaan di bawah setiap watak. Peraturan Firestore 27 ujian
  - ✅ 5C skrin pilih watak (halaman masjid senja, model sementara ikut lakaran) dan pemain prolog teks 3 bahasa. E2E BM/EN/AR lulus. Teks Arab menunggu semakan pemilik
  - ✅ Lakaran watak pemilik (ChatGPT) dalam `docs/cerita/lakaran/`
  - ⏳ 5D model 3D sebenar: **Laluan B dipilih (14 Dis 2026):** bentuk dari Hunyuan3D (Hugging Face, percuma, ~1 jana/hari), tekstur dan rangka dibuat di Blender (`tools/blender/watak/`). Hamzah v0 siap (Idle + Walk dalam three.js). Menunggu gambar pelbagai sisi daripada pemilik untuk keempat-empat watak. **22 Dis 2026:** Idris, Umar dan Asiah v1 siap dengan cara yang sama (rangka, jalan, lari dan tunggangan Hamzah); skrin pilih watak dan dunia guna model sebenar. Menunggu kelulusan pemilik.
- 🔄 Langkah 6, dunia Madinah:
  - ✅ Peta pandangan atas diluluskan (`docs/peta/`)
  - ✅ Rangka kasar seluruh peta (14 Dis 2026, diluluskan "OKAY PUSH"): karavan, pasar, Masjid Nabawi (zaman Imam Nafi', tanpa kubah), rumah ilmu, kebun kurma & telaga, portal berkunci di utara. Berjalan/berlari, perlanggaran, kamera, joystick sentuh, siang/senja/malam (ikut jam peranti atau pilihan pemain), kualiti Auto/Tinggi/Rendah, mesej "Sila pusingkan peranti". Hamzah v0 dipakai sementara. Diuji 6 saiz landscape + potret
  - ✅ Peta mini (berpusing ikut kamera) + peta penuh (kekunci M atau ketik). Sejak 24 Dis 2026: bulat berbingkai emas di bawah kiri (atas kanan di telefon), gaya kartografi lama atas perkamen (`tools/peta/madinah_peta.py --game`)
  - ✅ Bangunan realistik three.js (prosedural, tekstur CC0 Poly Haven dalam `public/textures/madinah/`): 4 jenis rumah kota (setingkat, dua tingkat, beranda bumbung, halaman) bercampur, tingkap berjeriji, alang kayu, pancur, tangga; Masjid Nabawi terperinci (serambi bertiang dan lengkung, menara, pintu gerbang barat, mihrab, minbar, tikar, Hujrah); hiasan (tempayan, karung, tikar, bangku). Satu draw call setiap bahan
  - ✅ Masjid Nabawi dibina semula ikut lakaran pemilik (`docs/rujukan/masjid/`): versi kubah hijau, 90 × 78 m, kiblat ke selatan. Gerbang utama utara + pintu barat, halaman berlaluan bersilang, dua serambi bertiang, dewan solat 3 pintu (tiang, lengkung runcing, siling kayu, permaidani hijau bersaf, lampu tembaga, mihrab berjubin, minbar), kubah hijau berusuk atas dram oktagon, Hujrah tertutup (tidak boleh dimasuki), bilik wuduk (paip, tempat duduk) dan tandas (3 bilik berpintu, mangkuk tandas, sinki, cermin). Tekstur jubin bintang, permaidani dan kekisi dijana oleh `tools/tekstur/masjid_tekstur.py`
  - ✅ Rumah kota lebih besar, bercantum dalam kelompok (berkongsi dinding) dengan lorong sempit; pintu menghadap lorong; ruang lapang di depan pintu masjid. Peta dikemas kini
  - ✅ Pintu: setiap pintu (gerbang dan dewan masjid, bilik wuduk berpintu separuh, tandas dan 3 biliknya, Rumah Ilmu, setiap rumah, pagar halaman, bilik atas) bermula tertutup dan pejal. Tekan E atau butang Buka; pintu berat berayun perlahan dan tertutup sendiri bila pemain jauh
  - ✅ Dalaman rumah ikut lakaran pemilik (`docs/rujukan/rumah/`): A setingkat kompak (71 rumah: majlis terakota berbentuk L, bilik tidur, stor-dapur), B setingkat keluarga (55: laman berturap dengan pokok zaitun dan serambi bertiang di depan, majlis zaitun, bilik 2 katil, dapur berdiang), C dua tingkat (33: majlis indigo, tangga kapur berpemegang kayu, pelantar, pintu ke bilik tidur di aras atas). Perabot dilukis hanya untuk rumah berhampiran pemain
  - ✅ Kelajuan: lari 7 m/s; dalam masjid jalan 2.2 m/s (Shift 3.0 m/s), tanpa berlari
  - ✅ Permaidani dewan solat ikut gambar pemilik (`docs/rujukan/karpet/`): 182 permaidani 2.4 × 3.2 m dalam baris saf menghadap kiblat, memenuhi dewan. Kaki pemain berpijak pada lantai, laluan, serambi dan permaidani (tidak lagi tenggelam)
  - ✅ Kamera boleh mendongak ke langit, kubah dan menara: seret tetikus atau jari ke bawah
  - ✅ Pokok kurma baharu dibina dalam Blender ikut lakaran pemilik (`docs/rujukan/kurma/`, `tools/blender/kurma/kurma.py`): batang bersisik, 46 pelepah, kira-kira 3 daripada 5 pokok bertandan kurma keemasan. Semua 68 pokok diganti
  - ✅ Tunggangan (commit 0c79178): unta dan kuda dari fail Blender pemilik, boleh dinaiki/turun, diikat, merayau
  - ✅ Masjid Nabawi diganti dengan model Blender pemilik `RAWI-Masjid-Nabawi-90x78.blend` (commit afaa59e): kubah hijau, 4 menara, payung halaman, dewan, karpet baharu, maqsurah (laluan pelawat boleh dilalui, kekisi tidak boleh ditembusi). Skrip `tools/blender/masjid/masjid.py`, data `src/world/madinah/masjid-data.json`, sumber `public/models/masjid/SUMBER.md`
  - ✅ Gerbang Bab al-Salam terbaru (`RAWI-Bab-Al-Salam.glb`) di 6 pintu, bermula tertutup, buka dengan E/butang, nama pintu pada papan dan prompt: Bab al-Salam, Bab al-Rahmah (barat), Bab al-Majidi, Bab Umar, Bab Uthman (utara), Bab al-Nisa' (timur, sayap timur dewan). Tiada pintu di sisi Hujrah
  - ✅ Pasar: satu lorong 7 kedai dari `RAWI-Pasar-Madinah-V2.blend` (Kurma & Buah, Minyak Wangi, Kain & Sulaman, Manuskrip, Daging, Sayur & Herba, Tembikar), jalan melalui tengah lorong, papan nama ikut bahasa (BM/EN/AR). Gerai lama dibuang. Skrip `tools/blender/pasar/pasar.py`
  - ✅ Skill pemilik `rawi-game-dev` dipasang (commit 6ca026d): panggil `/rawi-game-dev rancang|bina|semak|istilah …`
  - ✅ Diuji (16 Dis): 6 gerbang, sempadan maqsurah, pasar, 6 saiz landscape BM/AR, potret, telefon, tiada ralat konsol. Prestasi: Tinggi 1.7–2.3 juta segi tiga (≤539 draw call), Rendah 0.83–1.49 juta
  - ✅ Jawapan pemilik (17 Dis 2026):
    - Nama pintu: tiga pintu utara Bab Umar (باب عمر بن الخطاب), Bab al-Majidi (الباب المجيدي), Bab Uthman (باب عثمان بن عفان); Bab al-Nisa' (باب النساء) di timur, di utara kedudukan Bab Jibril. Model ialah gabungan yang diilhamkan, bukan replika tepat zaman Imam Nafi' (nota peta dikemas kini dalam 3 bahasa). Rujukan dalam `public/models/masjid/SUMBER.md`
    - Teks Arab: افتح / أغلق; اركب / انزل pada butang sentuh, اركب الحصان / انزل عن الحصان pada tag E; 7 papan kedai berawalan دكان dan dipadankan dengan barang sebenar. Jadual semakan BM ↔ Arab untuk Langkah 4, 5C dan dunia: `docs/semakan/teks-arab.md` (lulus 17 Dis, dengan pembetulan pemilik)
    - Lorong Bab al-Nisa' (4.1 m boleh jalan) dikekalkan: diuji dua arah dan belok masuk pintu pada laptop dan telefon; tiada tersangkut, kamera tidak terlindung
    - Nombor pintu: tiada pada papan. ID dalaman `GATE-01`…`GATE-06` (`GATE_CODE` dalam `masjid.ts`), bukan nombor rasmi masjid
    - Pasar: satu lorong sahaja; tambah lorong belum diluluskan
    - Syiling/ekonomi: ditangguh sehingga sesi grill. (Diganti oleh spesifikasi Bab 1 pemilik, 17 Dis: dinar.)
  - ✅ Lampu malam (17 Dis): candelier setiap pintu menyala dari senja dengan cahaya di depan pintu; 27 tiang lampu three.js mengelilingi masjid. Tinggi 225 draw call / 1.62 juta segi tiga, Rendah 100 / 0.84 juta (depan Bab al-Salam, malam)
  - ✅ Jawapan pemilik kedua (17 Dis): pembetulan Arab Langkah 4, 5C dan nota peta dimasukkan; jadual semakan dijana semula (semua lulus; `world.shopSign.*` baharu). Papan kedai: papan gantung dua muka menghadap sepanjang lorong, label pendek tanpa دكان (nama penuh kekal dalam menu), teks krim atas kayu gelap. "• 01" dibuang daripada papan asal Bab al-Salam (dalam `masjid.py`). Malam lebih gelap, lampu lebih lembut. Diuji dalam build: skrin Arab (log masuk, emel, profil, cip, pilih watak, prolog, peta), emel dan nama kelas Latin diasingkan arah (FSI/PDI); kad pilih watak dimuatkan pada telefon landskap
  - ✅ Bab 1 "Hari Pertama Seorang Musafir", fasa A (spesifikasi pemilik 17 Dis; push ke `main` 17 Dis atas kelulusan pemilik):
    - Keputusan pemilik 17 Dis: simpan di Firebase (satu dokumen setiap watak, `users/{uid}/heroes/{heroId}/bab/madinah1`, setiap tulisan rev + 1); mata wang **dinar**; rumah tetamu = rumah jenis A satu tingkat di barat pasar; kandungan Nafi'/Qalun/Warsy dan watak sampingan = **pengganti** sehingga pemilik beri teks (kitab rujukan) dan watak sebenar
    - Aliran: Kafilah (petunjuk percuma) → tuan rumah (kerja air: bekas di stor → telaga → palung kuda → pulangkan → 12 dinar) → sewa bilik 3 → tidur (tenaga 100, hari baharu) → beg 3, kitab kosong 3, pena + dakwat 2 (baki 1) → dengar 2 petunjuk di pasar → halaqah (pilihan) → catat di meja tulis Rumah Ilmu (1 dakwat). Kerja sampingan tanpa modal: karung kurma ke gerai kurma, 4 dinar sekali sehari. Bangku Kafilah percuma (tenaga hingga 60)
    - HUD: dinar, tenaga, hari, satu tugasan, barang di tangan; Petunjuk (H: kawasan, kemudian sasaran), Garis Masa (T), Kitab (K); panel dialog/kedai/halaqah/meja tulis dengan papan kekunci dan sentuh
    - Diuji 17 Dis: 18 ujian unit, 34 ujian peraturan, aliran penuh dalam pelayar (BM desktop, BI 1440×900, Arab telefon sentuh: 33/33 setiap satu), dua watak, 6 saiz × BM/AR, potret
    - Fasa B (belum): kasut dan pakaian (katil/peti), kosmetik, kerja penghantaran, sewa kuda, stok semula; model NPC sebenar; teks sebenar petunjuk/soalan/catatan
  - ✅ Prestasi (17 Dis, pemilik: "lag, berat sangat"): diukur dahulu (JS hampir 0%; GPU: ~2.2 juta segi tiga, 13 lampu titik, bayang ~40% bingkai). Rumah kota dipecah ikut petak 60 m (petak di luar pandangan/kotak bayang tidak dilukis); 12 lampu masjid + pintu diganti 4 lampu yang dipindah ke lampu terdekat pemain (`LampPool.tsx`); ketajaman maksimum 1.5× (bukan 2×) dan turun sendiri ke 1× bila FPS jatuh (`PerformanceMonitor`). SwiftShader 5 tempat malam: 4050 → 2825 ms (~30%); segi tiga 2.2 → 1.7 juta. Rupa sebelum/selepas hampir sama
  - ✅ Skrin loading masuk peta (17 Dis, pemilik: "berulang, lambat, nampak siluet"): punca, aset dimuat berperingkat (bar naik-turun) dan skrin hilang sebelum kota siap. Kini semua model dan tekstur dimuat serentak (pramuat kurma + Hamzah), skrin kekal sehingga tiga bahagian dunia (kota, pengembara, haiwan) dipasang dan shader dikompil (`ready.ts`, `Warmup`), bar bergerak ke depan sahaja, tajuk kawasan muncul selepas skrin hilang. Diuji: masuk pertama, masuk semula, model gagal (notis masalah mengambil alih), Bab 1 33/33 BM & AR
  - ✅ Lari + tunggangan (17 Dis, pemilik: "kenapa dah tak boleh lari? … naik lagi real … naik kuda walaupun bawak barang"): lari terhenti kerana tenaga Bab 1 habis (reka bentuk asal: pulih di bangku Kafilah atau tidur); kini mesej "Terlalu letih untuk berlari…" muncul bila cuba berlari tanpa tenaga. Naik: pengembara berjalan ke sisi pelana (unta melutut serentak), menghadap haiwan, kaki di sanggur, naik ke sisi pelana, kemudian kaki kanan melangkah ke atas dan duduk; turun terbalik dan berakhir di sisi pelana menghadap haiwan. Boleh naik sambil membawa bekas air atau karung kurma
  - ✅ NPC Salim (17 Dis, fail pemilik `RAWI_-_Salim_V7.blend`): penjual kurma di gerai Kurma & Buah, ganti patung sementara. Diringankan 813 ribu → 85 ribu segi tiga (~1 MB), warna bahan dibakar ke warna bucu, mata bertekstur. Skrip `tools/blender/npc/salim.py`, sumber `public/models/npc/SUMBER.md`
  - ✅ Masuk tangan kosong + tugasan kemas (21 Dis, pemilik: "dia baru masuk, tak perlulah bawa bekas air … First … cari rumah sewa dulu. Sebelum cari rumah sewa, bagi tahu lah kena cari duit"): bila masuk ke dunia, bekas air yang masih dipegang dikembalikan ke stor rumah tetamu (karung kurma dilepaskan), dengan mesej 6 saat; diambil semula dari stor bila menyambung kerja. Tugasan: "Cari rumah sewa" (tanya penjaga kafilah → ke rumah tetamu, tanya bilik) → tuan rumah sebut harga sewa 3 dinar dan suruh bekerja dahulu → "Cari wang sewa" (bekas, telaga, palung, pulangkan) → bayar sewa. Peraturan `arrive()` dalam `state.ts`, ujian unit 20/20, E2E Bab 1 34/34 (BM & AR)
  - ✅ Naik kuda/unta langkah demi langkah (21 Dis, pemilik: "pijak pelana dulu … naik sebelah kaki, lepas tu baru duduk"; rujukan video babytoons16 yang dimuat turun ke laptop pemilik): pose tulang STIRRUP (kaki kiri di sanggur, tangan di pelana) → STAND (berdiri di sanggur, condong ke pelana) → SWING (kaki kanan dihayun ke belakang melepasi punggung haiwan) → SIT. Kuda 2.6 s naik / 2.2 s turun; unta yang melutut tanpa sanggur (1.9 / 1.7 s). Naik dari kiri haiwan ikut adat; dari kanan pose dicerminkan. Turun ialah langkah yang sama secara terbalik. Kod `riderPose.ts` (pose bernama + `applyMix`) dan `MOUNT` dalam `Player.tsx`
  - ✅ Tempat-tempat Madinah dari fail Blender pemilik `RAWI-Aset-Madinah` (21 Dis; `public/models/aset-madinah/SUMBER.md`): Quba', Qiblatain, al-Ghamamah, Abu Bakar, Ali, Sayyid al-Syuhada' + Bukit Pemanah, al-Fath + Khandaq + Salman, Zul Hulaifah (Bir Ali); Uhud dan Jabal Sila' sebagai latar. Keputusan pemilik: era kini, arah sebenar dari Masjid Nabawi tetapi jarak dipendekkan. Peta dibesarkan ke 800 × 800 m, jalan luar baharu, portal dialih ke hujung utara (0, -388). Lantai dan perlanggaran diukur dari model (tangga al-Fath dan Bukit Pemanah boleh didaki). Model dekat sama dengan fail asal pemilik (corak kubah dikekalkan) dan dimuat selepas skrin loading hilang (loading +1–3 s, muat turun awal +3.3 MB). 150 kaktus. Lampu gaya lama three.js (pemilik: "oil lamps or a hanging type with little flames … fire like firewood on the wall"): obor dinding di setiap rumah, tiang pelita gantung sepanjang jalan, unggun api di hujung jalan setiap tempat dan di portal. Nama Arab tempat menunggu semakan pemilik
  - 🟡 Madinah V2, Masjid Quba' (21 Dis, pek pemilik `RAWI-Madinah-V2-Claude.zip`; `public/models/madinah-v2/SUMBER.md`): model saiz penuh pemilik ganti Quba' lama (skala 0.6). Model jauh/dekat (dekat dalam 140 m, jauh selepas 175 m, dilepas dari GPU selepas 320 m). Perlanggaran ikut kotak manifest (lantai, tangga, dinding, mihrab); 3 pintu berkembar (6 daun) dibuka/ditutup dengan E guna klip pemilik 0.75 s, daun pintu menolak pemain dan tidak tertutup bila pemain dalam ayunan. Tidak boleh menunggang di lantai masjid dan tangga. Lampu jalan moden dalam model disembunyikan; candelier dalam dewan menyala waktu malam. Ujian unit `npm run test:tapak`. Belum diuji di telefon sebenar
  - 🟡 Madinah V2, tempat 02–08 (21 Dis, saiz penuh, keputusan pemilik): Qiblatain, al-Ghamamah, Abu Bakar, Ali, Sayyid al-Syuhada', al-Fath, Bir Ali ganti model lama skala 0.6; konteks Salman dan Masjid Khandaq (dimuat bersama al-Fath), Bukit Pemanah boleh didaki (grid ketinggian), Uhud dan Sila sebagai latar; modul wuduk dan tandas di 4 masjid (pintu E). Laluan masuk pek diuji untuk setiap masjid (pintu terbuka lalu, tertutup sekat); kamera berhenti di pintu tertutup. Peta dan jalan dilukis semula. Tidak dipakai: Parit Khandaq (ilustrasi pilihan), Kejiranan. Belum diuji di telefon sebenar
  - 🟡 Madinah V2, Jannatul Baqi' (21 Dis, keputusan pemilik: saiz penuh, peta dibesarkan ke timur jadi 1240 × 800 m): pintu barat di timur kebun kurma, lorong melalui kebun; jalan di lorong sahaja, petak dihalang, tiada tunggangan di dalam sempadan, tiada misi atau nama kubur; tiang lampu moden di pintu diganti pelita gaya lama. Peta mini/besar ikut saiz baharu (pepijat skala peta mini dibaiki). Ujian unit `npm run test:tapak` (38). Belum diuji di telefon sebenar
  - 🟡 Tiada larian dalam semua masjid (pemilik, 22 Dis): masjid V2 1.7 m/s, Shift 2.2 m/s; Masjid Nabawi kekal 2.2 / 3.0 m/s. Berjalan dalam masjid tidak lagi menghabiskan tenaga
  - ✅ Tenaga 0 (pemilik, 29 Dis: "Baiki tenaga 0"): dahulu watak masih separuh berlari, kerana satu bingkai berjalan sudah memulihkan sedikit tenaga. Sekarang ia berjalan sahaja sehingga 5 mata pulih (10 saat; `outOfBreath` dalam `bab1/state.ts`), atau terus boleh lari selepas rehat di bangku atau tidur
  - 🟡 Rak kasut + buka kasut di Masjid Nabawi (23 Dis, keputusan pemilik): 12 rak tinggi di 6 pintu (rak 1–12), 8 rak rendah di tepi tiang (13–20). E di rak = buka/pakai kasut (tunduk 1.7 s); pintu masjid tidak dibuka dan tidak boleh dilalui jika berkasut; nombor rak dipaparkan di skrin; kasut diambil dari rak yang sama; peringatan bila keluar jauh tanpa kasut. Kaki tanpa kasut untuk Hamzah, Idris, Umar (fail badan tidak diubah); jubah Asiah sampai ke lantai, tiada model stokin. Tidak disimpan: setiap kali masuk dunia, kasut dipakai semula. Masjid lain hanya selepas pemilik puas hati. Teks Arab `world.shoes.*` menunggu semakan. Belum diuji di telefon sebenar
  - 🟡 Orang ramai + pekerja kebun (23 Dis, pemilik: "masukkan terus file baru ni dalam game … ramaikan orang", bukan cara Salim): empat watak daripada fail Blender pemilik (Imran, Maryam, Nabil, Sulaiman), bentuk, muka dan sulaman asal dikekalkan (dibakar ke tekstur), diberi rangka, cara jalan Hamzah dan jubah yang bergerak. 60 orang: 22 berjalan di jalan kota, 7 kumpulan berbual, penjual dan pembeli di pasar, 3 pekerja kebun (susun kurma, cangkul, bakul di tangga) dan 5 orang Bab 1 (ganti patung sementara). Pepejal, memberi laluan kepada pemain dan kuda; dimuat selepas dunia siap. `src/world/madinah/ramai.ts`, `Ramai.tsx`, `tools/blender/npc/warga*.py`. 24 Dis (pemilik): bahu watak wanita dikecilkan dan tudungnya jadi tudung labuh biasa, bukan kain yang dililit; kasut tidak lagi menembusi jubah semasa berjalan. 24 Dis (pemilik: "buat 3 karakter tu ikut … 3 reference", "buangkan maryam … masukkan cara bergerak hamzah", "cipta tulang pergerakan untuk semua gerak geri"): Maryam diganti tiga wanita baharu (selendang hitam, berpurdah, makcik tudung gading berkaftan corak sendiri); pakaian daripada simulasi kain, muka berlainan, rangka penuh + tulang jubah dan tulang kain, berjalan dan berlari dengan tetapan Hamzah. Belum: kanak-kanak (tiada fail), orang menunggang kuda, ujian peranti sebenar
  - 🟡 Cara jalan watak dan bahu Hamzah (24 Dis, pemilik: "baiki cara jalan karakter, NPC jalan lagi lawa, bahu hamzah nampak pelik. umar dengan idris lawa"): jubah bergantung dari pinggang seperti NPC, langkah lebih tenang (berjalan 1.7 → 1.3 m/s; dalam Masjid Nabawi 2.2/3.0 → 1.8/2.4; lari kekal 7), gerakan "jalan laju" untuk masjid. Muka tidak disentuh; lari dan tunggang kekal rupa asal. `<watak>-v3.glb`, `src/world/madinah/robe.ts`, `tools/blender/watak/v3/`. Percubaan muka v2 Hamzah/Idris/Umar ditolak pemilik. Belum: ujian peranti sebenar
  - ⏳ Kota Madinah lebih licin, HD dan realistik (pemilik, 24 Dis; fab.com sebagai rujukan rupa sahaja; "kalau kurang menarik dari asal, kekalkan yang lama"):
    - ✅ Bahagian 1, dinding rumah: semua 159 rumah + Rumah Ilmu dibalut satu lapisan lumpur (`adobe.ts`, `mud.ts`): bucu bulat, tingkap berlekuk, plaster gugur menampakkan bata, kesan hujan, debu di kaki dinding; perabot dilukis hanya bila dekat atau pintu terbuka. Di laman hidup (447be11)
    - ✅ Bahagian 2, seluruh peta sekali gus ("polish semua dalam map, jangan satu²"), di laman hidup (58edded): kerikil, batu, rumput kering dan semak di tanah lapang (`Serak.tsx`, muncul perlahan di hujung pandangan); kain teduh berjalur merentang lorong rumah (`teduh.ts`, `Teduh.tsx`); pokok kurma di celah rumah (`pokok-kota.json`, dijana `tools/peta/pokok_kota.ts`); plaster usang, debu dan pasir atas batu lantai pasar, plaster halus pada masjid-masjid V2 (`plaster.ts`); awan nipis bergerak (`DuskSky.tsx`); matahari rendah sedikit dengan bayang lebih jelas; daun kurma lebih lembut warnanya; bucu tembok halaman bulat; bayang jauh masjid batu tidak lagi hitam pekat
      - Kelajuan (24 Dis, mesin ujian tanpa kad grafik, 480×270, laman hidup 447be11 → cawangan, bingkai penuh berselang-seli, `tools/uji/laju.cjs`): pasar Rendah 352 → 310 ms, pasar Tinggi 933 → 979 ms, lorong Tinggi berpokok kurma 471 → 531 ms. Sebelum dibaiki, pasar Rendah 445 → 500 ms (dan 373 → 515 ms bila lukisan sahaja diukur): puncanya kod plaster membaca satu gambar tiga kali bagi setiap titik, termasuk satu bacaan yang diregang 11 kali. Kini dua bacaan pada Tinggi, satu pada Rendah, dan langit dilukis selepas semua benda pepejal supaya hanya langit yang nampak dikira
      - Pengajaran: `textureGrad` + `if` untuk "melangkau" bacaan menjadikan Tinggi 1.6× lebih perlahan; ukur bingkai penuh (dengan MSAA dan kesan), bukan lukisan terus sahaja
  - ✅ HUD baharu (pemilik, 24 Dis; `docs/HUD-spesifikasi.md`), di laman hidup (58edded). Dibina semula untuk meniru gambar rujukan pemilik ("HUD tiru gambar"): kepingan emas, enamel, kulit dan ikon dari Blender (`tools/blender/hud/`, `public/hud/`), potret watak dan kepala kuda daripada model sendiri, peta kecil perkamen dalam bingkai kompas (bawah kiri; atas kanan di telefon), kompas dengan nama tempat dan penunjuk destinasi (hanya selepas Petunjuk ditekan), syiling dinar, waktu, tugasan, akses pantas 1–5. `src/ui/world/Hud.tsx`, `src/ui/kit/`
  - ✅ Menu Tetapan skrin penuh (pemilik, 24 Dis; `docs/TETAPAN-spesifikasi.md`), di laman hidup (58edded): sembilan halaman, dibuka dari menu utama, butang gear atau Esc; dunia berhenti semasa dibuka. Muzik dan bunyi sebenar belum ada, jadi pelaras audio baru mengawal bunyi ketikan butang. `src/ui/settings/`, `src/app/settings.ts`, `src/audio/`
  - ✅ Pembetulan (pemilik, 24 Dis: "baiki cara jalan bagi laju sikit. unta jangan jalan tempang. baiki kenapa map bila tekan tengah game jadi blank"), di laman hidup (58edded):
    - berjalan 1.3 → 2.0 m/s (langkah pantas yang sedia ada, bukan langkah dipercepat); masjid 1.8 → 2.0, dalam rumah 1.15 → 1.35. Lari tidak berubah
    - unta: klip Walk dan Run dibina semula (`tools/haiwan/langkah-unta.mjs`). Punca tempang: model asal berdiri dalam pose melangkah, jadi langkah kiri dan kanan berbeza, dan langkahnya lebih panjang daripada capaian kaki. Unta perlahan kini melangkah pendek, bukan diseret
    - peta besar (M) jadi kosong: selepas Petunjuk ditekan, tanda petunjuk pada peta dilukis tanpa henti (`HintOnMap`, objek baharu setiap kali); kini dibanding ikut nilai (`useShallow`)
  - ✅ Bunyi, muzik, haiwan dan orang yang bekerja (pemilik, 25 Dis), di laman hidup (38be4a5), kecuali rakaman azan yang menunggu izin:
    - Bunyi dunia: tapak kaki ikut lantai (pasir, batu, karpet), kuda dan unta, pintu, angin, burung, cengkerik, air kebun, unggun, riuh pasar tanpa perkataan. Rakaman CC0 (`public/audio/SUMBER.md`), dimuat hanya bila diperlukan. Di semua masjid, Baqi' dan Rumah Ilmu tiada muzik, tinggal sedikit bunyi alam. Kod: `src/audio/`, `src/world/madinah/bunyi.ts`; rakam dan ukur dengan `tools/uji/dengar.cjs`
    - Bunyi butang diganti: lebih lembut (±14 dB lebih perlahan), tiada lagi bunyi "tok"
    - Lagu: "Senja di Madinah" yang pertama ditarik balik ("macam tak kena, tukar"). Keputusan pemilik: lagu hanya untuk skrin sebelum masuk ke dunia (menu utama, pilih watak, skrin memuat); di dalam dunia hanya bunyi tempat. Gantinya "Menuju Madinah", dengung lelaki berentak langkah unta (`tools/muzik/menuju.py`)
    - Pasar: peniaga memanggil dari belakang kaunter pada waktu siang, jauh dan lembut, tiada perkataan yang jelas
    - Azan ikut waktu solat sebenar di tempat pemain (pemilik, 25 Dis). Kad kecil semasa memuat dunia meminta lokasi, atau pemain memilih kawasan sendiri; boleh ditukar dalam Tetapan, Permainan. Apabila masuk waktu: pop-up di mana-mana skrin, dunia berhenti, azan berkumandang, pilihan "Solat dahulu" atau "Sambung main". Waktu rasmi JAKIM bagi 60 zon dibawa bersama permainan sehingga 31 Dis 2027 (`public/waktu/`); di luar Malaysia ia dikira dan dilabel sebagai anggaran. Lokasi tidak dihantar ke mana-mana, dan tiada apa-apa perlu ditetapkan dalam Firebase atau GitHub. Lewat lebih 3 minit: pop-up tanpa bunyi; lebih 15 minit: tiada. Subuh: tanpa bunyi. Kod: `src/solat/`, `src/ui/solat/`, `src/audio/azan.ts`; ujian `npm run test:solat`. Azan lama ketika senja permainan dibuang
      - **Setiap Disember:** ambil jadual JAKIM tahun berikutnya (`tools/waktu/jadual.py`, langkah dalam `public/waktu/SUMBER.md`)
      - Belum: keputusan pemilik tentang izin rakaman azan (`public/audio/SUMBER.md`), rakaman azan Subuh, semakan teks Arab `solat.*`, ujian lokasi di telefon dan laptop sebenar
    - Keenam-enam haiwan di Ketibaan Kafilah boleh ditunggang; kuda putih memakai badan, surai, ekor dan gerak Barq
    - Orang ramai: 10 orang duduk di empat khemah (berbual, minum kopi, menjaga api), dua orang menyusun barang di peti, seorang menjaga unta; hanya 14 orang berjalan, dan mereka singgah di kedai dan telaga
    - Muat turun kali pertama diukur semula 25 Dis: 35.4 MB (bukan ±72 MB seperti catatan awal). Pelan percuma Firebase memberi 10 GB sebulan, iaitu lebih kurang 280 pemain baharu sebulan. Dua cadangan untuk mengurangkannya (kecilkan fail; letak fail berat di GitHub Pages) **ditangguh oleh pemilik** ("itu biar dulu")
  - 🟡 **Enam kota baharu, 21 misi dan 48 sejarah tempat** (pemilik, 25 Dis: "access file rawi-kota … baca dan buat terus untuk semua map. Siapkan game rawi terus"). Pemilik meluluskan push ke `main` pada 25 Dis 2026:
    - **Kota:** Kufah, Makkah, Basrah, Damsyik, Fustat dan Baghdad daripada pek pemilik `RAWI-Kota`, dijana semula dalam Blender (`tools/kota/siap.sh`). Setiap kota dunia sendiri, 1.5 hingga 3.8 MB, dimuat hanya apabila dibuka. Orang ramai, haiwan, air, bunyi tempat dan pelita malam ada di setiap kota. Kod: `src/world/kota/`
    - **Mengembara:** peta tujuh kota dari papan di Ketibaan Kafilah atau perhentian kafilah. Sebuah kota terbuka apabila tiga misi kota sebelumnya siap; Baghdad pilihan. Tetamu hanya di Madinah
    - **Misi** (ikut `RAWI-Prompt.txt`): dua penemuan ikut mana-mana susunan, satu permintaan guru, pelajaran dengan bukti, kemudian Tasmi‘ dua permainan yang bermula hanya bila pemain bersedia dan boleh diulang tanpa had. 42 permainan, aktiviti di atas meja 3D dengan barang dari Blender (`tools/blender/misi/`), petunjuk tiga langkah, pilihan butang tanpa seret. Kod: `src/world/misi/`, `src/ui/world/misi/`; ujian `npm run test:misi`
    - **Sejarah tempat:** 48 tempat bacaan (24 di Madinah), pilihan dan tidak dinilai. Setiap satu bertanda hadis, sejarah atau konteks, dengan pautan rujukan; disimpan dalam Jurnal
    - **Jurnal** empat tab: profil sepuluh imam, bukti, tempat, hasil kerja. Dalam profil imam, "Bacaan tambahan, tidak dinilai" (9 kenyataan sokongan daripada daftar bukti, 27 Dis) terbuka selepas misi tentang tokoh itu diterima guru. Simpanan `users/{uid}/heroes/{hero}/misi/qiraat`; simpanan lama tidak disentuh
    - **Telefon:** butang boleh ditekan dengan jari kedua semasa kayu gerak ditahan (27 Dis); Lari kekal menunjukkan keadaan sebenar selepas panel ditutup.
    - **Kelancaran** (27 Dis): benda diam dicantum, gambar dihantar sekali sahaja dan sebelum dilihat, benda jauh dilukis ringan, ketajaman tidak lagi turun naik semasa bermain. Rupa tidak berubah. Butiran dalam `CLAUDE.md`.
    - **Gerakan** (27 Dis): cara berjalan, berlari, berdiri, menunggang, orang ramai, kuda dan unta dibina semula; badan condong semasa membelok dan kepala memandang dahulu. Butiran dalam `CLAUDE.md`.
    - **Peta tujuh kota** (28 Dis): ikut rujukan HTML pemilik; satu tekan terus masuk kota, dari skrin pilih watak, Tetapan atau papan perjalanan. Butiran dalam `CLAUDE.md`.
    - **Watak dan antara muka** (30 Dis): model Hamzah, Umar dan Asiah buatan pemilik sudah dalam game, potret HUD dan dialog diambil semula. Setiap skrin (log masuk, profil, Cara bermain, pilih watak, prolog, Garis Masa, Kitab, Barang, misi, peta besar) kini satu rupa dan boleh dibaca di telefon. Dibaiki juga: panel kosong yang menyekat pemain di telefon selepas semua misi sesebuah kota siap, dan latar yang jadi biru gelap apabila skrin bertukar saiz di belakang panel. Butiran dalam `CLAUDE.md`.
    - Bab 1: teks Qalun dan Warsy yang kosong diisi daripada daftar bukti pemilik (draf)
    - **Belum:** semakan pemilik bagi semua teks (`docs/semakan/misi/`, 2,074 baris), semakan bukti dengan halaman imbasan, ujian di telefon dan laptop sebenar
  - ⏭️ **Sambung di sini:** pemilik menguji enam kota di telefon dan laptop sebenar (`?buka=semua` membuka semua kota tanpa menyimpan), dan semakan teks Arab (`docs/semakan/misi/`). Baki lama: semakan pemilik Bab 1 fasa A (teks Arab draf dalam `docs/semakan/teks-arab.md`) dan uji prestasi di laptop/telefon sebenar; kemudian kemasan kebun dan Ketibaan Kafilah; anak panah rekod, penanda emas; lampu malam; orang ramai/NPC (navmesh boleh dibina dari grid perlanggaran 25 cm masjid/pasar) dan haiwan kemudian. Belum diuji: pelayar tanpa WebGL dan fail watak gagal dimuat
- 🟡 **Edisi Twilax** (pemilik, 26 Dis: "Bring my game to Twilax"), di cawangan `claude/twilax`, belum di `main` dan belum diterbitkan
  - Folder `twilax/`: binaan berasingan yang memakai kod permainan yang sama. Suis `__TWILAX__` dalam `src` hanya benar untuk binaan itu; laman Firebase tidak berubah
  - Berbeza daripada laman sendiri: tiada log masuk, nama atau kelas (Twilax menyimpan kemajuan dan tetapan, satu simpanan setiap watak); tiada butang lokasi dan tiada pautan keluar; kompas dan panel diturunkan sedikit untuk butang jeda Twilax; jari kedua boleh menekan butang semasa berjalan; rakaman azan tidak disertakan
  - `id` = `rawi` (kekal selamanya), umur 12+. `version` dalam `twilax/twilax.json` mesti naik setiap kali terbit. Tanya pemilik sebelum setiap terbitan; pemilik sendiri yang log masuk dan menghantar semakan pertama
  - Main setempat: `npm run dev` dalam `twilax/`. Teks khas edisi ini: `twilax/src/teks.ts` (semakan: belum)
  - 29 Dis: digabung dengan permainan terkini (dialog, tetikus, Idris v4) dan diuji di simulator Twilax: misi pertama Madinah habis dimainkan dengan sentuhan (jawapan salah ditolak, cuba lagi, selesai), jeda, app ditutup, simpanan rosak, telefon penuh. Belum diuji pada telefon atau laptop sebenar
  - Keputusan pemilik, 29 Dis: **jangan terbit sebelum Hamzah, Umar dan Asiah baharu masuk**. Tiga model sekarang dibentuk dengan Hunyuan3D 2.0, yang lesennya tidak meliputi EU, UK dan Korea Selatan. Idris v4 dibuat dengan Tripo pelan berbayar pemilik. Selepas watak baharu: ambil semula semua potret dan `twilax/halaman/kulit.jpg`
  - 30 Dis: Hamzah, Umar dan Asiah V4 sudah masuk (Tripo, pelan berbayar pemilik, sama seperti Idris: disahkan pemilik). Semua fail Hunyuan3D di luar binaan, jadi **tiada negara perlu ditinggalkan kerana lesen watak**. Kulit diambil semula dengan Hamzah V4. **Masih tunggu “ya” pemilik sebelum `twilax login` dan `twilax publish`**; pemilik log masuk dan menghantar untuk semakan sendiri
  - Lesen Hunyuan3D (bentuk watak v1 hingga v3) tidak lagi menghalang: fail itu tinggal dalam repo tetapi tidak dibina ke dalam edisi Twilax (`public/models/watak/SUMBER.md`)
- ⏳ Watak 5D disambung bila kuota Hugging Face pulih.
- 📌 Selepas Langkah 9 (teras Madinah): sistem pekerjaan (mengajar kelas mengaji, berniaga), dirham, tahap dan kedai pakaian. Grill dahulu
- Nota: nama repo kekal PINTAR-MAHARAT (Langkah -1 dibatalkan oleh pemilik).
