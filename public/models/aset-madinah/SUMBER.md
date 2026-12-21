# Sumber model tempat-tempat Madinah

Semua model di sini dibina oleh **pemilik dalam Blender** (folder `RAWI-Aset-Madinah`, dihantar 21 Dis 2026 sebagai `RAWI-Aset-Madinah-ringan.zip` bersama `lokasi.csv` dan `panduan.txt`). Ia disediakan untuk game oleh Claude dengan skrip `tools/blender/aset-madinah/aset.py`:
- diputar, diskala (0.6, latar 0.3–0.4) dan diletak ikut arah sebenar dari Masjid Nabawi, dengan jarak dipendekkan supaya semuanya muat dalam peta 800 × 800 m (keputusan pemilik: "just make sure those things are there, close together within this one Madinah map");
- model dekat: bentuk dan corak sama dengan fail asal (hanya bucu lebihan pada permukaan rata dibuang, dan segi tiga berluas 0 yang tidak kelihatan dibuang semasa import); model jauh `-jauh.glb` lebih ringan dan hanya dipapar dari jauh (lebih 190 m);
- data lantai dan perlanggaran diukur dari model (`src/world/madinah/aset-data.json`).

| Fail | Fail asal pemilik | Kedudukan game (x, z) |
|---|---|---|
| `qiblatain.glb`, `-jauh` | `02-Qiblatain` | (-330, -205), barat laut |
| `ghamamah.glb`, `-jauh` | `03-Al-Ghamamah` | (-245, 110) |
| `abubakar.glb`, `-jauh` | `04-Abu-Bakar` | (-306, 66) |
| `ali.glb`, `-jauh` | `05-Ali-bin-Abi-Talib` | (-307, -26) |
| `syuhada.glb`, `-jauh` | `06-Sayyid-al-Syuhada` | (85, -345), utara |
| `pemanah.glb` | `Bukit-Pemanah` | bersama Syuhada |
| `fath.glb` | `07-Al-Fath` | (-242, -190) |
| `khandaq.glb`, `-jauh` | `Masjid-Khandaq-konteks` | bersama al-Fath |
| `salman.glb`, `-jauh` | `Salman-al-Farisi-konteks` | bersama al-Fath |
| `birali.glb`, `-jauh` | `08-Bir-Ali` | (-305, 280), barat daya |
| `uhud.glb` | `Jabal-Uhud` | latar di utara (luar kawasan main) |
| `sila.glb` | `Jabal-Sila` | latar di barat laut (luar kawasan main) |
| `kaktus.glb` | `Kaktus` | 150 pokok di atas pasir luar kota |

**Masjid Quba'** kini datang daripada pek V2 pemilik (`public/models/madinah-v2/SUMBER.md`), bukan dari folder ini.

**Tidak dipakai:**
- Lampu jalan dalam koleksi pemilik: pemilik mahu lampu gaya lama, bukan lampu jalan moden. Obor dinding, tiang pelita gantung dan unggun api dibina dalam three.js (`src/world/madinah/Pelita.tsx`).
- `Parit-Khandaq-ilustrasi.glb`: keratan rentas pengajaran (panduan pemilik: "bukan pengesahan lokasi, dimensi atau rupa parit hari ini") dengan tanahnya sendiri; tidak sesuai diletak di atas pasir peta.
- `Pokok-Kurma.glb`: pokok kurma sedia ada dikekalkan.

**Status:** model diilhamkan daripada tempat-tempat sebenar pada zaman kini (keputusan pemilik: "make it the present era"), dengan jarak dipendekkan. Ia bukan replika tepat, dan bukan peta berskala.
