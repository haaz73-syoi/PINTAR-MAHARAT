# Sumber model watak

## hamzah-v1.glb (15 Dis 2026)
- **Gambar rujukan:** dijana oleh pemilik dengan ChatGPT.
  - `depan-hd.png` dan `belakang-hd.png` Hamzah.
  - Set 360° (`3-sisi-kanan.png`, `7-sisi-kiri.png`) dalam `RAWI-REBUILD/02-DEPAN-BELAKANG-UNTUK-3D/Hamzah`.
- **Bentuk 3D:** Hunyuan3D-2mv (Tencent, versi pelbagai sisi) di Hugging Face Space `tencent/Hunyuan3D-2mv`. Bentuk dijana daripada gambar depan, belakang dan sisi kanan, dengan persetujuan pemilik.
  - Tertakluk pada *Tencent Hunyuan 3D 2.0 Community License*:
    - tidak terpakai di EU, UK dan Korea Selatan;
    - ada had bagi produk yang melebihi 1 juta pengguna aktif sebulan.
  - Kedua-dua had ini tidak menjejaskan penggunaan sekolah di Malaysia.
  - Teks lesen penuh perlu disemak sebelum projek dibuka kepada umum.
- **Simetri:** bentuk dijadikan simetri kiri-kanan oleh Claude (`tools/blender/watak/simetri.py`). Sisi kanan watak dicerminkan ke kiri.
- **Muka:** bentuk muka dikemaskan oleh Claude (`tools/blender/watak/kemas_muka.py`, tanda muka dalam `hamzah-muka.json`): dahi hingga hidung dilicinkan dan lekuk mata ditambah.
- **Tekstur:** diwarnakan oleh Claude daripada empat arah (`tools/blender/watak/texture_multiview.py`). Muka dapat ruang tekstur tambahan, dan setiap gambar diletakkan ikut garis luar kepala.
  - Depan dan belakang mewarnakan seluruh badan.
  - Gambar sisi mewarnakan kepala sahaja, kerana beg dan talinya kelihatan di bahagian badan.
- **Rangka dan animasi** (Idle, Walk, Run): dibuat oleh Claude dalam Blender.
  - Rangka: `rig_animate.py` dengan sendi dari `hamzah-sendi.json`.
  - Bahu dilebarkan 25% (`lebar_bahu.py`) atas permintaan pemilik.
  - Tapak tangan dikecilkan ke 85% (`kecil_tangan.py`); ayunan lengan jalan/lari dibaiki (siku lebih bengkok di depan, ayun lebih ke belakang, pergelangan santai) atas permintaan pemilik.
  - Kaki dirapatkan semasa jalan/lari (tapak mendarat hampir di bawah pinggul; model asal berdiri terkangkang) atas permintaan pemilik.
  - Animasi: `animate_v2.py` (jalan dan lari daripada laluan kaki dengan IK).
- **Ini badan sahaja.** Beg dan barang lain akan dimodel berasingan.

## idris-v1.glb, umar-v1.glb, asiah-v1.glb (22 Dis 2026)
- **Gambar rujukan:** dijana oleh pemilik dengan ChatGPT (set 360°: depan, belakang, `3-sisi-kanan`, `7-sisi-kiri`).
- **Bentuk 3D:** Hunyuan3D-2mv (model yang sama dengan Hamzah, lesen yang sama seperti di atas), dijalankan sendiri dalam komputer Claude. Tiada muat naik ke laman luar untuk model akhir.
- **Simetri, muka, tekstur, rangka, animasi:** langkah yang sama dengan Hamzah (`tools/blender/watak/`), dengan ukuran dalam `<watak>-muka.json` dan `<watak>-sendi.json`. Bahu dan tapak tangan tidak diubah.
- Rangka dan gerak (Idle, Walk, Run) sama dengan Hamzah. Tinggi sebenar ditetapkan dalam `src/world/madinah/characters.ts`.
- **Badan sahaja:** tongkat Idris, beg, buku dan kantung air tidak termasuk.

## hamzah-kaki-v1.glb, idris-kaki-v1.glb, umar-kaki-v1.glb (23 Dis 2026)
- Kaki tanpa kasut, dibentuk sendiri dalam kod (`tools/blender/watak/kaki_ayam.py`): ukuran, warna kulit dan rangka diambil daripada kaki watak itu sendiri.
- Hanya muncul bila kasut dibuka. Fail badan (`<watak>-v1.glb`) tidak diubah.
- Asiah tidak memerlukannya: jubahnya sampai ke lantai, jadi kakinya tidak pernah kelihatan.

## asiah-v2.glb (24 Dis 2026, menunggu kelulusan pemilik)
- Muka, tudung dan jubah dibina semula dalam Blender (`tools/blender/watak/v2/`) atas permintaan pemilik. Bentuk muka dan tangan berasaskan NPC pemilik (Maryam).
- Rangka, gerak dan ukuran badan sama dengan `asiah-v1.glb`. Fail v1 kekal.

## hamzah-v3.glb, idris-v3.glb, umar-v3.glb, asiah-v3.glb (24 Dis 2026, menunggu kelulusan pemilik)
- Dibuat daripada `<watak>-v1.glb` (Asiah: `asiah-v2.glb`) dalam Blender dan numpy (`tools/blender/watak/v3/`). Tiada model atau tekstur luar.
- Baharu: tulang jubah, gerakan berjalan (Walk, Brisk) dan kelim. Hamzah: bentuk bahu dan kebersihan lengan baju.
- **Muka, kepala dan rambut sama dengan fail asal.** Semua fail v1 dan v2 kekal.

## hamzah-v0.glb (dibuang, 15 Dis 2026)
- Model ujian pertama, dijana daripada lakaran lama (depan dan belakang sahaja).
- Diganti kerana tiada gambar sisi, jadi muka kabur bila dilihat dari tepi.

## Gerakan baharu bagi empat fail `-v3.glb` (27 Dis 2026)
- Idle, Walk, Brisk dan Run dibina semula oleh `tools/blender/gerak/langkah.py` + `orang.py`. Hanya klip ditukar (`tampal.mjs`): bentuk, tekstur, rangka dan berat tulang disahkan sama bait demi bait.
- Caranya kod sendiri (numpy, scipy): tapak kekal di tanah dan bergolek dari tumit ke hujung kaki; sudut paha, lutut dan buku lali mengikut lengkung jalan manusia yang biasa diterbitkan dalam kajian gerak; pinggul, bahu dan lengan mengimbangi langkah. Tiada data rakaman gerak orang lain dipakai.
- Jarak satu gelung (unit model): Walk 1.5, Brisk 1.9, Jog 3.0, Run 4.2. Nombor yang sama dalam `src/world/madinah/luwes.ts`.
- Postur dan tangan (pemilik, 27 Dis 2026, "jangan pelik dan membongkok, tangan macam pelik dan patah"): badan tegak semasa berdiri dan berjalan; semasa lari condong datang dari pinggul, sebaris sampai ke leher. Tangan diluruskan dengan lengan bawah (patung asal bengkok 7 hingga 28 darjah di pergelangan), siku pelari kekal hampir 90 darjah, dan langkah lari dipanjangkan 3.8 ke 4.8. Dada, leher dan kepala ditegakkan berlainan bagi setiap patung (Idris asalnya menunduk). Lengan dibuka sedikit (`LEBAR`) supaya tangan tidak terbenam dalam jubah; semak dengan `tools/gerak/tembus.py`. Kaki belakang Asiah tidak lagi dilipat mendatar, supaya jubah labuhnya mengalir dan tidak terangkat seperti kotak.
- Asiah sahaja: manset gelap kecil (216 titik) ditambah di dalam kedua-dua lengan baju oleh `tools/blender/watak/v3/manset.mjs`, kerana tangannya dahulu berakhir di hujung lengan baju yang kosong dan nampak terputus. Muka, tudung, tangan dan baju tidak diubah.
- Lari biasa (pemilik, 27 Dis 2026, "macam bongkok lagi ... Cuba macam biasa je"): klip Run dibina semula (condong 9.5 ke 1.5 darjah, langkah 4.8 ke 4.2, lutut dan tumit tidak diangkat tinggi, tangan rapat ke badan) dan klip Jog ditambah untuk lari perlahan. Idle, Walk dan Brisk tidak disentuh. Jubah kini tergantung semasa lari.
- Tangan genggam semasa lari (pemilik, 27 Dis 2026, "cuba time lari tangan genggam"): `tools/blender/watak/v3/jari.mjs` menambah tulang jari (tiga sendi) dan ibu jari (dua sendi) pada setiap tangan; genggaman ada dalam klip Jog dan Run sahaja. Bentuk patung, tekstur dan klip lain disahkan sama.
- Hamzah, Idris dan Umar: seluar kecil (252 titik) di dalam jubah oleh `tools/blender/watak/v3/seluar.mjs`, warna jubah masing-masing. Kaki mereka dahulu berakhir di tengah betis, jadi semasa lari kaki nampak terpotong seperti batang kayu. Bentuk lain tidak diubah.

## Idris baharu — idris-v4.glb dan idris-kaki-v2.glb (28 Dis 2026)

- Model T-pose dan tekstur 2K daripada rujukan Idris V3 pemilik yang diproses dengan Tripo. Nombor v4 membezakan fail permainan ini daripada idris-v3.glb yang lama.
- Blender menggunakan 19 tulang badan, 10 segmen jubah dan 10 sendi jari. Lengan baju mengikut lengan bawah. Bahu terbuka 9° untuk berjalan dan 12.5° untuk larian bagi mengelak beg di pinggang.
- Lima klip pada 30 fps mengikut langkah RAWI. Idle menggunakan 270 sela bingkai, Walk 34, Brisk 28, Jog dan Run 24 setiap satu. Setiap klip bermula pada saat sifar. Untuk gerakan asas gunakan pengadun Player dengan jarak gelung dalam luwes.ts.
- Jubah menggunakan dua set pemberat. Set kedua melalui _SENDI_B dan _BERAT_B dalam robe.ts untuk larian dan tunggangan. riderPose.ts mengawal pelana dan aksi membongkok. Kaki tanpa kasut dipasang pada potongan 0.192 m sebelum skala 0.69.
- idrisCarry.ts menggunakan pose lengan kanan dan genggaman sedia ada untuk bekas air serta guni Bab 1. Pose ini dilepaskan ketika menukar kasut atau menunggang. Fail permainan tidak memuatkan salinan animasi pelana atau objek yang dipegang.

## Hamzah, Asiah dan Umar V4 (29 Dis 2026)

- Rujukan setiap watak ialah satu imej pose T berasaskan reka bentuk RAWI. Asiah memakai khimar dan abaya labuh.
- Model asal daripada Tripo Studio. Hamzah dan Asiah menggunakan P2.0, Umar menggunakan H3.0. Tekstur permainan menggunakan WebP sehingga 2048 piksel dan geometri dimampatkan dengan Meshopt.
- Rangka 39 tulang disediakan secara tempatan mengikut Idris V4. Setiap fail menyertakan Idle, Walk, Brisk, Jog dan Run pada 30 fps, dua set pemberat jubah serta tulang jari. Pose menunggang dan membawa barang dikawal oleh permainan.
- Fail utama ialah `hamzah-v4.glb`, `asiah-v4.glb` dan `umar-v4.glb`. Padanan tanpa kasut ialah `hamzah-kaki-v2.glb`, `asiah-stokin-v1.glb` dan `umar-kaki-v2.glb`. Penukaran kasut mengekalkan kelim abaya Asiah.
