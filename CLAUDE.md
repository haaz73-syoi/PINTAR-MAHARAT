# RAWI (repo PINTAR-MAHARAT)

Permainan 3D pendidikan tentang imam qiraat dan rawi mereka. Fail ini merekod keputusan daripada sesi grill (9 Disember 2026). Kemas kini fail ini bila keputusan berubah. Pelan penuh Peringkat 1 ada dalam `docs/PELAN.md`.

## Pemilik & cara kerja
- **Arahan GATE 0–6 dalam `docs/GATES.md` wajib untuk semua kerja** (pemilik, 14 Dis 2026). Lapor setiap gate sebagai PASS / FAIL / BLOCKED dengan bukti; berhenti dan tanya pada hard stop.
- Guru Tahfiz Al-Quran & Qiraat, SMKA Putrajaya (mula mengajar Februari 2027). Kerja seorang diri.
- Berbual dalam BM. Terangkan istilah teknikal dengan ringkas supaya pemilik belajar.
- Grill dahulu (skill `grilling`) sebelum mula setiap projek atau peringkat baharu.
- Kerja peringkat demi peringkat. Tunjuk tangkapan skrin dahulu, kemudian push terus ke `main`.
- Keputusan teknikal kecil: buat sendiri. Kandungan & reka bentuk: tanya pemilik.
- Berterus-terang tentang had dan alat lain yang diperlukan.
- Skill yang dipasang dan sumbernya: `.claude/skills/SUMBER.md`. Skill pemilik `rawi-game-dev` dipanggil secara manual (`/rawi-game-dev …`).

## Hala tuju
- **Dibina dari kosong, semua kod oleh Claude.** RAWI v13 (dibina pemilik dengan ChatGPT Codex, ada di laptop pemilik) ialah **rujukan sahaja** dan tidak disalin ke repo.
- Matlamatnya hasil yang "wow". **Kekangan peranti murid yang lemah diketepikan buat masa ini.**
- Kod lama laman Lahn disimpan dalam `arkib/`.

## Kandungan
- Subjek: Maharat Al-Quran (KSSM, ikut DSKP). Riwayat Hafs dahulu.
- Modul 1: **Mengenal Imam Qiraat & Rawi**. Dunia 3D open map, gaya padang pasir Arab.
  - **Tujuh kota (pemilik, 25 Dis 2026, "baca dan buat terus untuk semua map"):** Madinah → Kufah → Makkah → Basrah → Damsyik → Fustat, kemudian Baghdad sebagai pilihan. Setiap kota ialah dunia sendiri dan hanya dimuat turun apabila dibuka. Kota seterusnya terbuka selepas tiga misi kota sebelumnya selesai, dan kekal terbuka. Model enam kota dijana semula daripada pek pemilik `RAWI-Kota` (`tools/kota/`, `public/models/kota/SUMBER.md`).
  - **Misi: 21 misi, 42 permainan Tasmi‘, 48 sejarah tempat**, ikut `RAWI-Prompt.txt` pemilik. Setiap misi: dua penemuan (ikut mana-mana susunan), satu permintaan guru, pelajaran dengan bukti, kemudian Tasmi‘ yang bermula hanya apabila pemain bersedia di hadapan guru. Tiada had masa, tiada kehilangan, cubaan tidak terhad. Sejarah tidak pernah dinilai dan tidak wajib. Tiada misi, soalan atau penanda di tempat ibadah.
  - **Kaabah (pemilik, 26 Dis 2026, "tengok kota mekah sebenar dan baiki kaabah"):** ikut ukuran sebenar, pintu dekat Hajar Aswad. Ukuran dalam `tools/kota/kaabah/ukuran.py` (rupa dan perlanggaran), dibina oleh `tools/kota/kaabah/siap.sh`, dilukis oleh `src/world/kota/Kaabah.tsx` (hanya di Makkah). Teks ayat hanya daripada `tools/kota/kaabah/ayat.json` (Tanzil), jangan ditaip sendiri. Semakan pemilik: `docs/semakan/kaabah.md`.
  - Setiap kenyataan yang diajar mesti ada dalam daftar bukti (`src/world/misi/bukti.ts`: kitab, jilid, halaman). Jangan tambah kenyataan tanpanya. Senarai semakan pemilik: `docs/semakan/misi/` (dijana oleh `tools/semakan/misi.py`).
  - Ejaan: BM "Warsy", EN "Warsh" dan "ibn". Hamzah watak pemain bukan Imam Hamzah al-Zayyat, dan bukan Hamzah bin ‘Abd al-Muttalib r.a.
  - Setiap kawasan ialah kota imam (imam yang sekota berkongsi tempat).
  - Murid meneroka, mengumpul rekod biografi, menjawab kuiz, kemudian menyahut cabaran sanad syeikh dan menerima sijil.
  - **Peringkat 1: Madinah penuh** (Imam Nafi', rawi Qalun & Warsy).
- Kuiz: tiga tahap (mudah/sederhana/sukar). Bila salah, tunjuk jawapan betul + sebab.
- **3 bahasa: BM / EN / AR**, boleh ditukar dalam permainan. Arab menggunakan RTL penuh.
- Kandungan: pemilik bagi rujukan dan menyemak setiap fakta serta teks Arab. Jangan reka fakta. Setiap item ada status semakan.
- Rujukan biografi imam & rawi: 10 kitab PDF imbasan (Ghayat al-Nihayah, Ma'rifat al-Qurra', al-Nashr, al-Sab'ah, Tarikh al-Qurra' al-'Asharah, dll.) di laptop pemilik, `~/Downloads/BIOGRAFI IMAM QIRAAT/BIOGRAFI IMAM QIRAAT.zip` (senarai dan pautan dalam `INDEKS DAN SUMBER.txt`). Guna setiap kali bina kandungan satu kota. **Sumber utama: 01 Ghayat al-Nihayah & 02 Ma'rifat al-Qurra' al-Kibar**; 03–10 untuk menguatkan hujah. Catat kitab, jilid dan halaman bagi setiap fakta; jika 01 dan 02 berbeza, catat kedua-duanya untuk pemilik putuskan. Pemilik akan kemas kini sumber.
- Sijil sanad mesti menyatakan ia pencapaian permainan, bukan ijazah.
- **Watak:** 4 watak tetap (Hamzah, Idris, Umar, Asiah), iaitu nama anak-anak pemilik. Jangan tukar nama atau tambah watak bernama. Cerita, pakaian dan prompt ada dalam `docs/cerita/watak.md` (diluluskan). Murid pilih satu watak; setiap watak ada simpanan sendiri. Aurat ditutup sepenuhnya, dan tiada tema perang.
- **Bab 1 Madinah "Hari Pertama Seorang Musafir"** (spesifikasi pemilik 17 Dis 2026): mata wang **dinar**; harga permainan (sewa 3, beg 3, kitab 3, pena + dakwat 2, isi dakwat 1; upah air 12, karung kurma 4). Kemajuan disimpan di Firestore, satu dokumen setiap watak (`bab/madinah1`). Peraturan dalam `src/world/madinah/bab1/state.ts`. Petunjuk, soalan dan catatan tentang Qalun dan Warsy kini draf daripada daftar bukti pemilik (menunggu semakan). Sistem tahap dan pekerjaan lain menyusul (grill dahulu).
- Peringkat kemudian: audio qari (sumber berlesen), kuiz gerak tangan MediaPipe Hands, mod kelas live, papan pemuka guru.

## Teknikal
- Vite + React + TypeScript. Three.js melalui @react-three/fiber + drei, @react-three/rapier dan @react-three/postprocessing.
- i18next untuk bahasa. Fon Amiri untuk teks Arab.
- Seni bina Madinah: rumah dan tanah dibina secara prosedural dari kod three.js; masjid, gerbang, pasar, unta, kuda dan tempat-tempat lain Madinah (Quba', Qiblatain, Uhud dll., era kini, jarak dipendekkan) daripada fail Blender pemilik; lampu malam gaya lama (obor, pelita gantung, unggun api) dibina dalam three.js; pokok kurma dibina dalam Blender oleh Claude ikut lakaran pemilik; semuanya disediakan oleh skrip dalam `tools/blender/` (sumber dalam `public/models/*/SUMBER.md`). Pek V2 pemilik (`RAWI-Madinah-V2`, saiz penuh, pintu beranimasi, kotak perlanggaran dalam manifest) diproses oleh `tools/aset-v2/proses.mjs` ke `public/models/madinah-v2/` + `src/world/madinah/tapak-v2.json`; semua tempat sudah (Quba', 02–08, konteks Khandaq, Bukit Pemanah, Uhud/Sila, wuduk-WC, Jannatul Baqi'). Peta 1240 × 800 m (x -400 hingga +840, dibesarkan ke timur untuk Baqi'); sempadan dalam `BOUNDS` (`src/world/madinah/layout.ts`). Semua hasil game dibuat dalam Blender dan three.js. Watak 3D (dan bunyi) daripada pek CC0; simpan LICENSE bersama aset.
- **Perlanggaran (pemilik, 23 Dis 2026): tiada pemain, NPC, kuda atau unta boleh menembusi benda pepejal.** Semua pergerakan melalui `src/world/madinah/badan.ts` (`moveOnFoot` untuk orang, `moveAnimal` untuk haiwan, seluruh badan dari hidung ke ekor). Benda baharu mesti ada kotak dalam `collide.ts`; selepas menambah benda, jalankan `tools/uji/imbas-pepejal.cjs` (cari apa yang masih boleh ditembusi) dan `npm run test:tapak`. Untuk enam kota: `KOTA=<id>` pada imbasan itu, kemudian `tools/kota/pejal.py` menukar titik yang tertinggal kepada kotak dalam `src/world/kota/data/pejal.json` (buat semula apabila model kota dijana semula).
- **Orang ramai (pemilik, 23 Dis 2026):** ±60 orang: tiga lelaki daripada fail Blender pemilik (Imran, Nabil, Sulaiman) dan, sejak 24 Dis, tiga wanita ikut tiga rujukan pemilik (`hitam` selendang hitam, `purdah`, `gading` makcik bertudung gading; Maryam dikeluarkan daripada game, badannya sahaja menjadi asas). Nama tidak dipaparkan, tiada dialog, warna pakaian berbeza-beza. Kaedah Salim (warna bucu, patung statik) **tidak dipakai lagi** untuk watak baharu: guna `tools/blender/npc/warga.py` (bentuk, warna dan sulaman asal dibakar ke tekstur, ada rangka). Pakaian tiga wanita dijahit dengan simulasi kain sendiri (`tools/blender/npc/kain/buat.sh`, `gaya.py`), aurat tertutup penuh; rujukan Fab dikaji dengan mata sahaja, jangan salin jaring, tekstur atau wajahnya. Siapa berdiri atau berjalan di mana: `src/world/madinah/ramai.ts`; lukisan: `Ramai.tsx`; ujian: `tests/ramai.test.ts`.
- **Bunyi (pemilik, 25 Dis 2026):** lagu hanya di skrin sebelum masuk ke dunia (menu utama, pilih watak, memuat); di dalam dunia hanya bunyi tempat, tenang, dan di masjid, Baqi' serta Rumah Ilmu lebih sunyi lagi. Tiada kompang, tiada alat muzik. Bunyi butang mesti lembut. Hanya rakaman CC0 atau bunyi yang dibuat dalam kod (`public/audio/SUMBER.md`). **Azan dan bacaan al-Quran tidak sekali-kali dijana komputer**: hanya rakaman manusia yang ada izin.
- **Azan ikut waktu setempat (pemilik, 25 Dis 2026):** apabila masuk waktu solat di tempat pemain, pop-up dengan azan dan pilihan "Solat dahulu" atau "Sambung main". Waktu rasmi JAKIM dibawa bersama permainan (`public/waktu/`, diperbaharui setiap Disember). **Lokasi pemain dikira dalam peranti sahaja; jangan sekali-kali hantar atau simpan ke pelayan.** Kod: `src/solat/`, `src/ui/solat/`.
- Firebase: Auth (Google + emel dengan pengesahan, dan tetamu Anonymous), Firestore, Hosting. Data murid minimum: nama penuh, Tingkatan 1–5, nama kelas, markah, masa.
- **Kod misi:** isi setiap kota ialah data (`src/world/misi/kandungan/<kota>.ts`) dan teks (`src/content/misi/<kota>.<bahasa>.json`); peraturan simpanan dalam `src/world/misi/keadaan.ts` (`users/{uid}/heroes/{hero}/misi/qiraat`). Barang di atas meja daripada `tools/blender/misi/barang.py`, dimuat hanya apabila meja dibuka. Selepas mengubah isi, jalankan `npm run test:misi` (termasuk senarai penerimaan pemilik, `tests/misi.perjalanan.test.ts`): setiap meja mesti boleh disiapkan, setiap teks mesti ada dalam tiga bahasa, dan setiap penduduk mesti berdiri di tempat yang boleh didatangi. `?buka=semua` membuka semua kota untuk semakan, tanpa menyimpan.
- Tetamu hanya boleh main Madinah dan tidak boleh dapat Sijil Sanad. Bila mendaftar, akaun tetamu dipautkan (uid sama) supaya kemajuan terbawa.
- Terbit automatik ke Firebase Hosting melalui GitHub Actions setiap push ke `main`.
- **Edisi Twilax** (`twilax/`): binaan kedua daripada kod yang sama, tanpa Firebase. Perkara khas Twilax letak dalam `twilax/src/`, atau di belakang suis `__TWILAX__` jika terpaksa dalam `src`. Terbit hanya selepas pemilik kata ya, setiap kali. Butiran dalam `docs/PELAN.md`.
- Repo akan ditukar kepada private sebelum projek siap.
