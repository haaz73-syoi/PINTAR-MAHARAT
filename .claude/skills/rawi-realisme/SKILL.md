---
name: rawi-realisme
description: Semak dan perhalus realisme karakter RAWI, NPC atau warga yang kaku, langkah meluncur, gerakan, IK, jubah, ekspresi muka dan pandangan mata. Use for RAWI character realism, locomotion, face and crowd animation.
argument-hint: "[semak | bina] [watak atau masalah]"
---

# Realisme watak RAWI

Permintaan pengguna ialah $ARGUMENTS

Ikut arahan pengguna, CLAUDE.md dan docs/GATES.md. Jawab dalam BM. Jika diminta semak, laksanakan semakan sahaja. Apabila tiada sasaran, mulakan dengan Hamzah dan Imran di pasar. Jika pengguna minta bina, lakukan perubahan kecil yang boleh dibandingkan dengan asas selepas semakan. Jangan timpa kerja orang lain. Jangan push, deploy atau hantar model dan rakaman ke luar tanpa arahan.

Baca `docs/REALISME.md` dahulu (eksperimen lama, termasuk yang gagal) dan tambah rekod selepas setiap eksperimen. Istilah: `docs/ISTILAH.md`.

## Ujian asas

1. Dari akar repo, semak git status dan baca tools/realisme/README.md. Kenal pasti model sebenar dalam src/world/madinah/characters.ts, Player.tsx dan Ramai.tsx. Semak sumber dan lesen sebelum mengubah aset.
2. Untuk pemasangan pertama atau jika lockfile berubah, jalankan `npm --prefix tools/realisme run mula`. Ia memasang versi terkunci hanya dalam tools/realisme, membina pustaka gerakan dan menjalankan ujian. Jika telah tersedia, gunakan `npm --prefix tools/realisme run semak` tanpa muat turun. Laporkan ralat tepat jika ada. Jangan memasang alat sistem secara automatik.
3. Baca jadual untuk setiap model. Semakan matriks tulang dan sasaran IK statik tidak membuktikan gerakan natural. Morph kosong bermakna perlu semak rig wajah. Lihat juga animasi tulang atau shader tersuai. Jangan menganggap jumlah morph ialah jumlah ekspresi wajah.
4. Rakam laluan asas dalam game boleh main. Ulang selepas setiap perubahan dengan kamera, kawalan, kualiti dan waktu sama. Guna sudut belakang pemain, sisi dan dekat. Bezakan bukti sebenar, pemeriksaan fail dan hipotesis.

## Alat yang sudah terbukti

- **Gelincir kaki:** `NODE_PATH=$(npm root -g) node tools/gerak/jejak.cjs <port> [babak] ['&watak=umar' | '&tanpa-pijak']` pada binaan emulator. Semak baris `model … skala` untuk pastikan watak yang betul diukur.
- **Bahan pada model pemilik tanpa mengubah bentuk:** `tools/pasar/bahan.mjs` (jenis bahan, teduhan dan cahaya pelita pada bucu) bersama `src/world/madinah/bahanPasar.ts`.
- **Kelajuan dua binaan:** `tools/uji/laju.cjs` (satu tempat), `tools/uji/laluan.cjs muat|jalan` (masa muat, dan median/p95/p99 sepanjang laluan ujian), `tools/uji/selang.cjs` (dua binaan berselang-seli, paling adil). Shader dengan dua permukaan: lukis berasingan, jangan pilih dengan `if` (R-013).
- **Pusingan fungsi sebelum push:** `tools/uji/pusingan.cjs` (rumah, kasut, kuda, unta) dan `tools/uji/rangkaian.cjs` (fail gagal dimuat).
- **Bentuk jauh daripada model penuh:** `tools/madinah/jauh.mjs`; bandingkan dari 141 m dengan kamera yang sama.
- Tiga nombor yang sama tepat bagi tiga watak bermaksud alat mengukur benda yang sama. Semak alat dahulu.

## Pilih satu fokus

- **Kaki dan pusingan.** Dalam Player.tsx dan luwes.ts bandingkan fasa langkah dengan jarak yang ditempuh selepas collision dan slopePace. Semak pemain mula, berjalan, jog, lari, belok 45°, 90°, 180°, berhenti di kaunter, cerun dan tangga. Dalam ramai.ts bandingkan got dengan kadar Walk ketika memberi laluan. Asingkan tolakan, teleport dan pertukaran aras. Ukur gelincir tumit atau hujung kasut ketika menampung berat. Bezakan pivot daripada gelinciran.
- **IK.** Semak nama sebenar thigh, shin dan foot kiri/kanan selepas sanitasi GLTFLoader. Lihat semak.mjs sebagai ujian rantai sendi. Untuk prototaip, uji satu watak dahulu. Gunakan titik tumit dan hujung maya jika tiada tulang jari kaki. Kunci semasa sentuhan sahaja, lepaskan secara lembut. Hadkan pinggul dan arah lutut. Pulihkan offset sebelum bingkai baharu. Uji kaki tanpa kasut dan tunggangan. Jangan pindahkan collision untuk membetulkan pose.
- **Muka.** Semak topologi kelopak, mata dan rahang, mask kulit dan kain, normal dan roughness. Gunakan shape key Blender pada salinan kerja jika sesuai. Uji kelipan dan pandangan pendek tanpa menggandakan gerak kepala sedia ada. Uji eksport GLB termampat semula. Kekalkan rupa, umur, pakaian sopan dan identiti. Jangan aktifkan sintesis suara.
- **NPC.** Uji Imran di kaunter dan seorang warga berjalan. Kaitkan tindak balas ringkas dengan orang serta aktiviti yang betul. Padankan bunyi jual dengan kaunter dalam bunyi.ts, hormati azan, pause dan misi. Semak pengelakan dan jarak berhenti. Semak rowsOf, DataTexture, L0/L1/L2 dan REACH dalam Ramai.tsx. Bandingkan High dan Low. Kekalkan instancing, jangan cipta mixer bagi setiap orang.
- **Jubah dan tangan.** Semak robe.ts, gerakan bahu, manset dan sentuhan beg dari beberapa sudut. Rujuk tools/gerak/lihat.cjs, audit.py dan tembus.py. Semak syarat input GLB tidak dimampatkan serta alat tempatan sebelum ujian Python.

## Bukti

Untuk perubahan permainan, jalankan ujian berkaitan termasuk npm run test:tapak, npm run lint dan npm run build. Bandingkan video pada kelajuan biasa dan 0.25×. Ukur p95 masa bingkai secara berasingan daripada window.__rawiGl(). Laporkan isu asal, fail diubah, beza visual, regresi, status gate dan apa yang belum disahkan. Jangan anggap peranti sebenar telah diuji berdasarkan emulasi. Pastikan kandungan qiraat dan gameplay kekal.
