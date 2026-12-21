# Sumber model tempat-tempat Madinah

Semua model di sini dibina oleh **pemilik dalam Blender** (folder `RAWI-Aset-Madinah`, dihantar 21 Dis 2026 sebagai `RAWI-Aset-Madinah-ringan.zip` bersama `lokasi.csv` dan `panduan.txt`). Ia disediakan untuk game oleh Claude dengan skrip `tools/blender/aset-madinah/aset.py`:
- diputar, diskala (0.6, latar 0.3–0.4) dan diletak ikut arah sebenar dari Masjid Nabawi, dengan jarak dipendekkan supaya semuanya muat dalam peta 800 × 800 m (keputusan pemilik: "just make sure those things are there, close together within this one Madinah map");
- model dekat: bentuk dan corak sama dengan fail asal (hanya bucu lebihan pada permukaan rata dibuang, dan segi tiga berluas 0 yang tidak kelihatan dibuang semasa import); model jauh `-jauh.glb` lebih ringan dan hanya dipapar dari jauh (lebih 190 m);
- data lantai dan perlanggaran diukur dari model (`src/world/madinah/aset-data.json`).

| Fail | Fail asal pemilik | Kegunaan |
|---|---|---|
| `kaktus.glb` | `Kaktus` | 150 pokok di atas pasir luar kota |

**Semua tempat** (Quba', Qiblatain, al-Ghamamah, Abu Bakar, Ali, Sayyid al-Syuhada' dan Bukit Pemanah, al-Fath dengan Salman dan Masjid Khandaq, Bir Ali, Uhud dan Sila) kini datang daripada pek V2 pemilik pada saiz penuh (`public/models/madinah-v2/SUMBER.md`, 21 Dis 2026). Model skala 0.6 dari folder ini sudah dipadam.

**Tidak dipakai:**
- Lampu jalan dalam koleksi pemilik: pemilik mahu lampu gaya lama, bukan lampu jalan moden. Obor dinding, tiang pelita gantung dan unggun api dibina dalam three.js (`src/world/madinah/Pelita.tsx`).
- `Parit-Khandaq-ilustrasi.glb`: keratan rentas pengajaran (panduan pemilik: "bukan pengesahan lokasi, dimensi atau rupa parit hari ini") dengan tanahnya sendiri; tidak sesuai diletak di atas pasir peta.
- `Pokok-Kurma.glb`: pokok kurma sedia ada dikekalkan.

**Status:** model diilhamkan daripada tempat-tempat sebenar pada zaman kini (keputusan pemilik: "make it the present era"), dengan jarak dipendekkan. Ia bukan replika tepat, dan bukan peta berskala.
