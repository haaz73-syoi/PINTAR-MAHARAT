# Paip watak 3D (Laluan B, dipilih pemilik 14 Dis 2026)

Ujian pertama dibuat dengan Hamzah. Laluan A (`blender_build.py`, watak dibina dari kod) disimpan sebagai perbandingan sahaja.

## Langkah

1. **Gambar watak.** Pemilik jana gambar dengan ChatGPT dalam gaya kartun 3D, dari beberapa sisi: depan, belakang, kiri dan kanan. Semua gambar dalam pose A, latar kelabu, dan disimpan di laptop dalam `RAWI-REBUILD/02-DEPAN-BELAKANG-UNTUK-3D/<watak>/`.
2. **Bentuk 3D.** Bentuk dijana dengan Hunyuan3D-2 di Hugging Face (`tencent/Hunyuan3D-2`, endpoint `/shape_generation`). Panggilan dibuat dari laptop pemilik dengan curl, kerana kuota ZeroGPU percuma dikira ikut IP dan cukup untuk lebih kurang satu jana sehari. Hasilnya `white_mesh.glb`, tanpa warna.
3. **Topeng dan isian latar.** Topeng watak dibuat dengan `rembg`. Piksel latar kemudian diisi dengan warna watak yang terdekat, dan hasilnya disimpan sebagai `depan_fill.png` dan `belakang_fill.png`.
4. **`texture_bake.py in.glb out.glb`** memproses model:
   - kurangkan kepada 40 ribu segi tiga;
   - buat UV;
   - tayang gambar depan/belakang ke atas model, kemudian bakar sebagai tekstur 2048 px.

   Kotak `FRONT_BOX` dan `BACK_BOX` (kedudukan watak dalam piksel gambar) mesti dikemas kini untuk setiap watak.
5. **`rig_animate.py in.glb out.glb`** pasang rangka 19 tulang dengan pemberat automatik, dan animasi Idle + Walk.
   - Titik sendi `J` diukur pada gambar depan, jadi perlu dilaras untuk setiap watak.
6. **Semak** dengan `render_views.py`, iaitu 4 pandangan dalam Cycles. Kemudian buka `viewer.html` + `viewer-shots.cjs` untuk melihat animasi dalam three.js.

Semua skrip dijalankan dengan `bpy` (pip) dalam venv.

## Isu yang diketahui (Hamzah v0)

- Sisi kepala comot kerana tiada gambar sisi. Perlu tambah tayangan kiri/kanan.
- Jubah mengikut tulang kaki ketika berjalan.
- Belum dipasang di skrin pilih watak (GATE 3–5 belum diuji).
