# Sumber model NPC

| Fail | Sumber |
|---|---|
| `salim.glb` | Dibina oleh pemilik dalam Blender (`RAWI_-_Salim_V7.blend`, 17 Dis 2026); diringankan dan disediakan untuk permainan oleh Claude. Kepala asas dan mata daripada MakeHuman (CC0), tekstur iris "brown_eye" CC0 (dalam fail pemilik). |
| `imran.glb`, `maryam.glb`, `nabil.glb`, `sulaiman.glb` | Dibina oleh pemilik dalam Blender (pek `RAWI-NPC`: `RAWI-Imran.blend`, `RAWI-Maryam.blend`, `RAWI-Nabil.blend`, `RAWI-Sulaiman.blend`, 23 Dis 2026); diringankan, diberi rangka dan gerak oleh Claude. Badan asas MakeHuman (CC0). |
| `*-topeng.webp` | Kawasan kain dan kulit setiap watak (dibakar daripada fail yang sama), untuk menukar warna pakaian orang ramai. |

Salim ialah penjual kurma di gerai "Kurma & Buah" di pasar (Bab 1). Model statik (tiada rangka); permainan memberi gerak nafas yang halus.

## Cara dihasilkan semula

Skrip ada dalam `tools/blender/npc/` (bpy 5.3, dengan `npx` untuk mampatan meshopt):

```bash
python -I tools/blender/npc/salim.py -- RAWI_-_Salim_V7.blend public/models/npc/salim.glb
```

Apa yang dibuat oleh `salim.py`:
- membuang kamera, lampu dan lantai studio;
- menukar lengkung (jambang, kening, sulaman, kelim) kepada mesh: gentian jambang dijarangkan (1 daripada 4, lebih tebal) supaya ringan;
- membuang kornea lut sinar di depan iris;
- meringankan model: 813 ribu → 85 ribu segi tiga;
- membakar warna bahan asal (termasuk corak kulit dan kain) ke warna bucu dengan Cycles;
- mata kekal bertekstur (iris 256 px, penapis warna asal);
- skala ke tinggi 1.82 m (dengan serban), menghadap ke depan;
- memampatkan fail dengan meshopt (~1 MB).

## Orang ramai (Imran, Maryam, Nabil, Sulaiman)

Bentuk, warna, sulaman dan muka daripada fail pemilik dikekalkan: butiran asal dibakar ke tekstur (warna 2048 px, normal 1024, kasar 512), bukan ke warna bucu. Nama fail tidak dipaparkan dalam permainan.

```bash
python -I tools/blender/npc/warga.py RAWI-Imran.blend keluar 2048
python -I tools/blender/npc/warga_gerak.py keluar/imran-rangka.glb keluar/imran-gerak.glb keluar/imran.json tools/blender/watak/animate_v2.py
sh tools/blender/npc/kemas.sh keluar imran public/models/npc gltf-transform python   # cetak nilai "terang" untuk src/world/madinah/npc.json
```

- `warga.py`: ±150 ribu segi tiga setiap orang → tiga bentuk (±45 ribu dekat, 9 ribu sederhana, 2 ribu jauh); janggut daripada helaian asal; rangka yang sama namanya dengan Hamzah + 10 tulang jubah + jari.
- `tudung.py` (Maryam sahaja, permintaan pemilik 24 Dis 2026): bahu dan lengan ditirus; kain yang dililit diganti dengan satu tudung labuh yang bersambung dari serkup kepala asal. Fail Blender pemilik tidak diubah.
- `warga_gerak.py`: berjalan dengan cara jalan Hamzah (`tools/blender/watak/animate_v2.py`, tidak diubah), jubah memberi laluan kepada kaki; juga berdiri, berbual, melipat, mencangkul, menyusun kurma dan memegang bakul.
- Dalam permainan (`src/world/madinah/Ramai.tsx`) semua orang satu watak dilukis serentak oleh kad grafik.
