# Sumber model masjid

| Fail | Sumber |
|---|---|
| `masjid.glb` | Dibina oleh pemilik dalam Blender (`RAWI-Masjid-Nabawi-90x78.blend`); disediakan untuk game oleh Claude. |
| `gerbang.glb` | Dibina oleh pemilik dalam Blender (`RAWI-Bab-Al-Salam.glb`); diringankan oleh Claude. Diulang di setiap pintu masjid. |
| `gerbang-jauh.glb` | Salinan ringan `gerbang.glb` untuk jarak jauh (tanpa daun pintu, candelier, kekisi dan papan nama). |

Papan nama setiap pintu selain Bab al-Salam dilukis oleh game (`src/world/madinah/Masjid.tsx`) mengikut gaya papan asal pemilik.

## Cara dihasilkan semula

Skrip ada dalam `tools/blender/masjid/` (bpy 5.3, dengan `npx` untuk mampatan meshopt):

```bash
python -I tools/blender/masjid/masjid.py -- RAWI-Masjid-Nabawi-90x78.blend RAWI-Bab-Al-Salam.glb .
```

Apa yang dibuat oleh `masjid.py`:
- membuang kamera, lampu studio, lantai studio dan Bab al-Salam lama dalam fail masjid (diganti dengan gerbang terbaru);
- membuka dinding untuk pintu baharu (Bab al-Rahmah, tiga pintu utara dan Bab al-Nisa');
- meringankan model tanpa mengubah rupa (model yang berubah bentuk dikekalkan asal);
- mengasingkan bahagian dalam (dewan, maqsurah, wuduk, karpet) supaya hanya dilukis bila pemain dekat;
- mengukur lantai, bumbung dan bahagian pejal (grid 25 cm) ke `src/world/madinah/masjid-data.json`;
- memampatkan fail dengan meshopt.
