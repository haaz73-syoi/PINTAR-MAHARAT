# Sumber model Madinah V2

Model di sini dibina oleh **pemilik dalam Blender** dan dihantar sebagai pek `RAWI-Madinah-V2-Claude.zip` (21 Dis 2026, `MULA-DI-SINI.md`, `TEKNIKAL.md`, `manifest.json` versi 2.0). Ia disediakan untuk game oleh Claude dengan skrip `tools/aset-v2/proses.mjs`:

- model dimampat dengan meshopt (`@gltf-transform/cli optimize`); bentuk, tekstur, nama nod pintu dan klip animasi pintu kekal sama (tiada simplify, tiada tukar tekstur);
- nod `Lampu |` (lampu jalan moden) dibuang semasa dipapar: pemilik mahu lampu gaya lama, bukan lampu jalan moden;
- perlanggaran guna kotak `boxes` dalam `manifest.json` (bukan `collision/*.glb`), disalin ke `src/world/madinah/tapak-v2.json`;
- saiz dan fizik sama dengan pek (skala 1); hanya kedudukan dalam peta dipendekkan.

| Fail | Fail asal pemilik | Kedudukan game (x, z) | Saiz |
|---|---|---|---|
| `01-Quba.glb` | `models/01-Quba.glb` (24.4 MB) | (60, 300), selatan | 5.6 MB |
| `01-Quba-jauh.glb` | `far/01-Quba.glb` | sama | 0.1 MB |

Model penuh dimuat bila pemain dalam 230 m, dipapar dalam 140 m (kembali ke model jauh selepas 175 m) dan dilepaskan dari memori GPU selepas 320 m.

**Status:** model diilhamkan daripada tempat sebenar zaman kini; bukan replika tepat.
