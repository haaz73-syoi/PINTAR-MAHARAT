# Sumber model Madinah V2

Model di sini dibina oleh **pemilik dalam Blender** dan dihantar sebagai pek `RAWI-Madinah-V2-Claude.zip` (21 Dis 2026, `MULA-DI-SINI.md`, `TEKNIKAL.md`, `manifest.json` versi 2.0). Ia disediakan untuk game oleh Claude dengan skrip `tools/aset-v2/proses.mjs`:

- model dimampat dengan meshopt (`@gltf-transform/cli optimize`); bentuk, tekstur, nama nod pintu dan klip animasi pintu kekal sama (tiada simplify, tiada tukar tekstur);
- nod `Lampu |` (lampu jalan moden) tidak dipapar: pemilik mahu lampu gaya lama. Kotak perlanggaran lampu itu dibuang (tiada dinding halimunan), dan tiang pelita gantung gaya lama (three.js) dipasang di tempat yang sama;
- perlanggaran guna kotak `boxes` dalam `manifest.json` (bukan `collision/*.glb`), disalin ke `src/world/madinah/tapak-v2.json`. Bukit Pemanah (`terrain=static-trimesh`) diukur dari mesh visualnya menjadi grid ketinggian 1 m;
- saiz dan fizik sama dengan pek (skala 1, keputusan pemilik "saiz penuh", 21 Dis 2026); hanya kedudukan dalam peta dipendekkan, arah dari Nabawi kekal.

| Fail | Fail asal pemilik | Kedudukan game (x, z) | Saiz |
|---|---|---|---|
| `01-Quba.glb`, `-jauh` | `models/01-Quba.glb` (24.4 MB), `far/` | (60, 300), selatan | 5.6 MB |
| `02-Qiblatain.glb`, `-jauh` | `models/02-Qiblatain.glb` (11.5 MB) | (-322, -210), barat laut | 2.7 MB |
| `03-Al-Ghamamah.glb`, `-jauh` | `models/03-Al-Ghamamah.glb` (8.8 MB) | (-245, 110) | 2.5 MB |
| `04-Abu-Bakar.glb`, `-jauh` | `models/04-Abu-Bakar.glb` (4.2 MB) | (-306, 66) | 1.4 MB |
| `05-Ali-bin-Abi-Talib.glb`, `-jauh` | `models/05-Ali-bin-Abi-Talib.glb` (6.9 MB) | (-307, -26) | 1.9 MB |
| `06-Sayyid-al-Syuhada.glb`, `-jauh` | `models/06-Sayyid-al-Syuhada.glb` (14.2 MB) | (85, -322), utara | 3.2 MB |
| `07-Al-Fath.glb`, `-jauh` | `models/07-Al-Fath.glb` (2.5 MB) | (-250, -192) | 1.1 MB |
| `08-Bir-Ali.glb`, `-jauh` | `models/08-Bir-Ali.glb` (16.5 MB) | (-305, 280), barat daya | 3.8 MB |
| `Salman-al-Farisi-konteks.glb` | `models/` (0.8 MB) | pusat (-252, -160), selatan al-Fath | 0.4 MB |
| `Masjid-Khandaq-konteks.glb` | `models/` (3.9 MB) | pusat (-226, -105), selatan al-Fath | 1.0 MB |
| `Bukit-Pemanah.glb` | `models/` (1.3 MB) | pusat (92, -224), selatan Syuhada' | 0.6 MB |
| `Jabal-Uhud.glb` | `models/` (6.7 MB) | latar: kedudukan sebenar dari Syuhada' (bermula ~340 m ke utaranya) | 1.8 MB |
| `Jabal-Sila.glb` | `models/` (3.3 MB) | latar di barat, di luar sempadan peta | 1.2 MB |
| `14-Wuduk-WC.glb` | `models/` (1.9 MB) | 4 tempat: offset `facilitiesLocal` pek dari Quba', Qiblatain, Syuhada', Bir Ali | 0.5 MB |
| `17-Jannatul-Baqi.glb` | `models/` (10.8 MB) | pintu barat (titik asal model) di (215, 26), timur kebun kurma; meliputi hingga x ≈ 780 | 3.5 MB |

**Bentuk jauh (`*-jauh2.glb`, 28 Dis 2026):** 13 fail, 1.33 MB, dibuat daripada model penuh yang sama dengan `tools/madinah/jauh.mjs`. Ia yang dipakai dalam permainan. Fail `*-jauh.glb` daripada pek disimpan tetapi tidak lagi dimuat.

Jarak dimuat dan dipapar (nilai permulaan pek, `TEKNIKAL.md`): masjid dimuat bila pemain dalam 230 m, model penuh dipapar dalam 140 m (kembali ke model jauh selepas 175 m) dan dilepaskan dari memori GPU selepas 320 m. Konteks (Salman, Khandaq, Pemanah) dimuat bersama zon induk (al-Fath / Syuhada'). Uhud dan Sila dimuat selepas dunia dibuka, tanpa bayang. Baqi' (tiada model jauh dalam pek) dimuat bila pemain dalam 230 m dari tepi tapaknya.

**Jannatul Baqi'** (pemilik, 21 Dis 2026: saiz penuh, peta dibesarkan ke timur hingga x +840, jadi 1240 × 800 m):
- suasana tenang: tiada misi, barang kutipan atau penanda Bab 1; tiada nama pada mana-mana kubur;
- pemain berjalan di lorong sahaja; petak kubur dihalang oleh kotak `quiet-plot` pek; tidak boleh menunggang di dalam sempadan (`boundaryXZ` pek), hanya di plaza luar pintu barat;
- dua tiang lampu jalan dua tanglung di pintu barat terbina dalam mesh pintu (bukan nod `Lampu |`): segi tiganya dibuang ketika dimuat (`cut` dalam `tapak-v2.json`), dan tiang pelita gaya lama berdiri di tempatnya. Pada waktu malam hanya pelita itu (dan unggun api di hujung lorong) menyala;
- lorong baharu dari hujung jalan timur kota, melalui kebun kurma di utara telaga, ke pintu barat (2 pokok kurma di atas lorong itu dibuang).

**Susun atur (keputusan kecil Claude, boleh ditukar pemilik):**
- Masjid kekal di kedudukan peta yang dipersetujui sebelum ini; Qiblatain dianjak 8 m ke timur, Syuhada' 23 m ke selatan dan al-Fath 8 m ke barat supaya saiz penuh muat dalam sempadan peta tanpa bertindih.
- Jarak konteks dari masjid induk dipendekkan (seperti masjid): Salman dan Masjid Khandaq di selatan al-Fath, Bukit Pemanah di selatan Syuhada'.
- Jabal Sila diletak di barat (di luar peta); kedudukan sebenarnya (di antara al-Fath dan Nabawi) akan menutup kota dalam peta yang dipendekkan.

**Tidak dipakai:** `Parit-Khandaq-ilustrasi` (ilustrasi pilihan; dalam peta dipendekkan ia memotong kawasan masjid al-Musalla), `15-Kejiranan` (kota sedia ada dikekalkan), `Pokok-Kurma`, `Kaktus`, dan `Lampu` (prop sedia ada dikekalkan).

**Status:** model diilhamkan daripada tempat sebenar zaman kini; bukan replika tepat dan bukan peta berskala.
