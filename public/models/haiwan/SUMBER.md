# Sumber model haiwan

| Fail | Sumber |
|---|---|
| `unta.glb` | Dibina oleh pemilik dalam Blender (`RAWI-Unta-Kafilah-V2.blend`); dirangka, dianimasi dan diringankan oleh Claude. |
| `kuda.glb` | Dibina oleh pemilik dalam Blender (`RAWI-Kuda-Putih-Menjulang-Lengkap.blend`); dirangka, dianimasi dan diringankan oleh Claude. |

## Cara dihasilkan semula

Skrip ada dalam `tools/blender/haiwan/` (bpy 5.3):

```bash
python -I tools/blender/haiwan/unta.py -- RAWI-Unta-Kafilah-V2.blend public/models/haiwan/unta.glb
```

```bash
python -I tools/blender/haiwan/kuda.py -- RAWI-Kuda-Putih-Menjulang-Lengkap.blend public/models/haiwan/kuda.glb
```

### Unta (`unta.py` + `unta_anim.py`)
- membuang lakaran, kamera, lampu dan latar;
- menambah pelana tunggangan (kusyen, dua tiang dan alas berjalur);
- meringankan model;
- memindahkan warna setiap bahan ke warna bucu (satu bahan bagi setiap bahagian);
- membina rangka;
- membuat klip Idle, Walk, Run dan Kneel.

Bahagian dalam fail:
- `Unta_Badan` (badan dan kekang)
- `Unta_Pelana` (unta tunggangan)
- `Unta_Muatan` (unta muatan)

### Kuda (`kuda.py` + `kuda_anim.py`)
- membuang kamera, lampu, lantai dan tali kekang panjang (tali dilukis oleh game);
- meringankan model;
- memindahkan warna bulu dan setiap bahan ke warna bucu (bulu, kulit, logam);
- membina rangka;
- menukar pose menjulang asal kepada pose berdiri, dengan empat kuku di tanah;
- membuat klip Idle, Walk, Run (mencongklang) dan Rear. Rear ialah pose menjulang asal pemilik, dimainkan ketika penunggang naik.

Bahagian dalam fail:
- `Kuda_Badan` (badan, surai, ekor dan kuku)
- `Kuda_Pelana` (pelana, alas, kekang dan sanggurdi)

Tiada AI penjana model digunakan.
