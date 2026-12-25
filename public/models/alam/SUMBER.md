# Model alam semula jadi

| Fail | Dibina oleh | Cara | Rujukan |
|---|---|---|---|
| `kurma-rendah.glb` | Claude, Blender 5.3 (bpy) | `tools/blender/kurma/kurma.py` | Lakaran pemilik "Pokok Kurma · Variasi Rendah · Batang Sederhana" (`docs/rujukan/kurma/kurma-variasi-rendah.webp`, 16 Dis 2026) |
| `kurma-jauh.glb` | Claude | `tools/alam/kurma-jauh.mjs`: `kurma-rendah.glb` dengan segi tiga dikurangkan (3,360 → 901), untuk pokok yang jauh | sama |
| `zaitun.glb` | Claude, Blender 5.3 (bpy) | `tools/blender/zaitun/zaitun.py`: dua pokok zaitun (dekat dan jauh); daun dan kulit batang dilukis dengan kod (`public/textures/kota/zaitun_*.webp`) | Kebun zaitun dalam pek pemilik RAWI-Kota (Damsyik) |

Tekstur pelepah dan sisik batang dilukis dengan kod (`tools/tekstur/kurma_tekstur.py`). Tiada model atau tekstur luar. Lesen sama seperti kod projek.
