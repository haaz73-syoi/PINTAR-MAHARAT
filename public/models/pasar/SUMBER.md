# Sumber model pasar

| Fail | Sumber |
|---|---|
| `pasar.glb` | Dibina oleh pemilik dalam Blender (`RAWI-Pasar-Madinah-V2.blend`): satu lorong, tujuh kedai, kanopi, teduhan lorong, tempayan dan pokok kurma. Disediakan untuk game oleh Claude. |

Nama kedai pada papan dilukis oleh game (`src/world/madinah/Pasar.tsx`) ikut bahasa pemain (BM/EN/AR). Tulisan asal dalam fail Blender hanya dalam BM, jadi ia dibuang.

## Cara dihasilkan semula

Skrip ada dalam `tools/blender/pasar/` (bpy 5.3, dengan `npx` untuk mampatan meshopt):

```bash
python -I tools/blender/pasar/pasar.py -- RAWI-Pasar-Madinah-V2.blend .
```

Apa yang dibuat oleh `pasar.py`:
- mencatat kedudukan tujuh papan nama kedai, kemudian membuang kamera, lampu studio dan tulisan;
- melepaskan setiap kedai daripada induk "Modul • …" tanpa mengubah kedudukannya;
- membekukan pengubah suai (modifier) dan mencantum objek ikut bahan;
- mengukur lantai dan bahagian pejal (grid 25 cm) ke `src/world/madinah/pasar-data.json`. Kain kanopi tidak dikira sebagai lantai, tetapi tiangnya menghalang;
- memampatkan fail dengan meshopt.
