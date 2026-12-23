# Paip watak 3D (Laluan B, dipilih pemilik 14 Dis 2026)

Ujian pertama dibuat dengan Hamzah. Laluan A (`blender_build.py`, watak dibina dari kod) disimpan sebagai perbandingan sahaja.

## Langkah (Hamzah v1, 15 Dis 2026)

1. **Gambar watak.**
   - Pemilik jana gambar dengan ChatGPT: depan HD, belakang HD, dan set 360 (8 sisi). Semua dalam pose A dengan latar kelabu.
   - Gambar disimpan di laptop dalam `RAWI-REBUILD/02-DEPAN-BELAKANG-UNTUK-3D/<watak>/`.
2. **Bentuk 3D.**
   - Dijana dengan Hunyuan3D-2mv di Hugging Face (`tencent/Hunyuan3D-2mv`, endpoint `/shape_generation`).
   - Input: depan, belakang dan satu sisi. Pilih sisi tanpa beg.
   - Panggilan dibuat dari laptop pemilik dengan curl, kerana kuota ZeroGPU percuma dikira ikut IP.
   - Hasilnya model tanpa warna.
3. **Topeng.** Topeng watak dibuat dengan `rembg` dan disimpan sebagai `<sisi>_mask.png` di sebelah gambar.
3b. **`simetri.py in.glb out.glb kanan`** menjadikan model simetri kiri-kanan, supaya muka tidak nampak "lari bentuk".
   - Skrip mencari satah cermin, meluruskan model, kemudian mencerminkan sisi kanan watak ke kiri.
3c. **`kemas_muka.py in.glb out.glb refs/ muka.json`** mengemaskan bentuk muka.
   - `muka.json` (contohnya `hamzah-muka.json`) ialah piksel tanda muka pada gambar depan: tengah muka, mata, sudut luar mata, kening, garis rambut, hidung, mulut dan dagu. Diukur dengan tangan.
   - Kawasan dahi hingga hidung dilicinkan (benjolan rambut dari model AI hilang), kemudian lekuk mata yang cetek ditekan masuk.
4. **Kepala berasingan (pilihan, untuk telinga dan mata yang lebih terperinci).** Model badan penuh tiada telinga dan lekuk mata, kerana kepalanya kecil dalam gambar.
   - **`potong_kepala.py kepala/ depan=… belakang=… kiri=… kanan=…`** memotong gambar dekat kepala dari setiap sisi, dengan bingkai yang sama.
   - Kepala dijana sekali lagi dengan Hunyuan3D-2mv dari gambar-gambar ini.
   - **`tukar_kepala.py badan.glb kepala.glb out.glb`** meletakkan kepala baharu pada badan:
     - padanan bentuk tengkorak (ICP dengan skala);
     - potong di leher;
     - cantum leher supaya tiada lubang.
5. **`texture_multiview.py in.glb out.glb refs/ [muka.json]`** memproses model:
   - kurangkan kepada sekitar 46 ribu segi tiga (kepala dikekalkan lebih halus);
   - buat UV: muka jadi satu kepingan tanpa sambungan, dan kepala dapat 3.2 kali ganda piksel tekstur;
   - letak setiap gambar pada kepala dengan padanan garis luar;
   - tayang gambar depan/belakang ke seluruh badan, dan gambar kanan/kiri ke sisi kepala sahaja (warnanya dipadankan dengan kulit muka depan);
   - dengan `muka.json`: bujur muka sentiasa diambil dari gambar depan, dan gambar depan diletak tepat di tengah muka;
   - bakar sebagai tekstur 2048 px.
6. **`rig_animate.py in.glb out.glb sendi.json`** memasang rangka 19 tulang dengan pemberat automatik.
   - Kasut/tapak kaki dipaksa ikut tulang kaki sahaja (`stiffen_feet`). Tanpa ini tumit separuh ikut betis dan tenggelam ke dalam tanah bila lutut bengkok.
   - Titik sendi diukur pada gambar depan dan disimpan dalam json, contohnya `hamzah-sendi.json`. Isinya `box` = kotak watak dalam gambar, dan `joints` = piksel setiap sendi.
6b. **`lebar_bahu.py in.glb out.glb 1.25`** melebarkan bahu (Hamzah: +25%, kerana dari depan bahu nampak terlalu kecil).
6c. **`kecil_tangan.py in.glb out.glb 0.85`** mengecilkan tapak tangan ke arah pergelangan (Hamzah: 85%, kerana tapak tangan model asal kira-kira 15% tinggi badan, jadi lengan nampak panjang).
   - Lengan dan tulangnya ditolak keluar; bahagian atas badan antara leher dan sendi bahu diregang mengikut. Kepala, leher, pinggang dan jubah kekal.
   - Jalankan selepas langkah 6 dan sebelum langkah 7 (animasi dibina semula ikut tulang baharu).
7. **`animate_v2.py in.glb out.glb`** menggantikan animasi dengan Idle, Walk dan Run.
   - Jalan dan lari dibina daripada laluan kaki (`gait()`): kaki yang berpijak kekal di tanah, kaki yang dihayun bergerak dalam satu lengkung licin, dan lutut dibengkokkan dengan IK.
   - Kaki yang condong bergolek pada tumit (ketika mendarat) atau hujung jari (ketika menolak), tidak tenggelam.
   - Tangan berayun bertentangan dengan kaki. Badan condong ke depan ketika lari, dan ada fasa "terbang".
   - Skrip mencetak baris `SYNC` (jarak satu kitaran klip). Nilai × `MODEL_SCALE` dipakai untuk `WALK_LOOP_M`/`RUN_LOOP_M` dalam `Player.tsx`.
8. **Semak** dengan `render_views.py` (4 pandangan dalam Cycles), kemudian dalam permainan.

Semua skrip dijalankan dengan `bpy` (pip) dalam venv. Gunakan Cycles CPU, kerana Workbench perlukan EGL.

Skrip lama `texture_bake.py` (depan/belakang sahaja) disimpan sebagai rujukan.

## Idris, Umar dan Asiah (22 Dis 2026)

Paip yang sama, tanpa ubah Hamzah. Yang berbeza hanya `muka.json` dan `sendi.json`:
- `lebar_bahu.py` 1.0 dan `kecil_tangan.py` 1.0 (tiada perubahan; bahu dan tangan ikut lukisan).
- Kunci pilihan dalam `muka.json`, dibaca oleh `texture_multiview.py` (Hamzah tiada kunci ini, jadi hasilnya sama):
  - `kain` = kotak kain bersih pada gambar depan. Sisi badan yang dilihat serong diisi dengan tenunan ini, supaya tiada jalur kabur. `kain_atas`, `kain_bawah`, `kain_lebar`, `lengan_bawah` = had kawasannya (piksel).
  - `tudung` = kotak kain tudung (Asiah). Gambar sisi hanya memberi warna kain, supaya warna kulit tidak terkena tudung.

## Kaki tanpa kasut (23 Dis 2026)

```bash
python kaki_ayam.py public/models/watak/hamzah-v1.glb hamzah-kaki.glb              # garis potong 0.18 m
python kaki_ayam.py public/models/watak/idris-v1.glb idris-kaki.glb potong=0.16
python kaki_ayam.py public/models/watak/umar-v1.glb umar-kaki.glb potong=0.145
npx @gltf-transform/cli@4 optimize hamzah-kaki.glb hamzah-kaki-v1.glb --compress meshopt --texture-compress webp --simplify false --join false --flatten false --instance false --palette false
```

Garis potong mesti di bawah tepi jubah; nilai `cut` dalam `characters.ts` = garis potong + 0.004.

## Isu yang diketahui (Hamzah v1)

- Jubah mengikut tulang kaki ketika berlari (tiada tulang kain).
- Beg di belakang belum jadi prop berasingan.
