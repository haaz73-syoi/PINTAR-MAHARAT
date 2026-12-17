# Sumber model NPC

| Fail | Sumber |
|---|---|
| `salim.glb` | Dibina oleh pemilik dalam Blender (`RAWI_-_Salim_V7.blend`, 17 Dis 2026); diringankan dan disediakan untuk permainan oleh Claude. Kepala asas dan mata daripada MakeHuman (CC0), tekstur iris "brown_eye" CC0 (dalam fail pemilik). |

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
