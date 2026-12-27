# Sumber model haiwan

| Fail | Sumber |
|---|---|
| `unta.glb` | Dibina oleh pemilik dalam Blender (`RAWI-Unta-Kafilah-V2.blend`); dirangka, dianimasi dan diringankan oleh Claude. |
| `kuda-putih.glb` | Kuda putih dalam permainan sejak 25 Dis 2026: badan, surai, ekor, pelana dan gerak yang sama dengan Barq (`RAWI-Barq.blend` milik pemilik), dengan bulu putih bersih. |
| `kuda.glb` | Kuda putih yang lama. Dibina oleh pemilik dalam Blender (`RAWI-Kuda-Putih-Menjulang-Lengkap.blend`); dirangka, dianimasi dan diringankan oleh Claude. Disimpan, tetapi tidak lagi dimuat oleh permainan. |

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
- 24 Dis 2026: klip Walk dan Run dibina semula oleh `tools/haiwan/langkah-unta.mjs` (langkah kiri dan kanan sama, tapak kekal di tanah; dahulu tempang). Jika `unta.py` dijalankan semula, jalankan skrip ini selepasnya: `node tools/haiwan/langkah-unta.mjs unta.glb unta.glb`.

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

### Rupa (`rupa.py`, `kuda_rupa.py`, `unta_rupa.py`, `src/world/madinah/bulu.ts`)
- bentuk badan, rangka dan animasi pemilik dikekalkan; kaki unta ditirus dan tapaknya diratakan;
- warna kulit dan bulu dicat ikut tempat (muncung, mata, sendi, bonggol, tengkuk) bersama bayang otot;
- mata baharu berkelopak, lubang hidung, surai, jambul, ekor dan janggut leher daripada helaian rambut;
- panjang bulu disimpan dalam alfa warna bucu; bulu dilukis oleh three.js.
- tekstur `public/textures/haiwan/*.webp` dijana dari kod: `python tools/haiwan/tekstur.py public/textures/haiwan`.
- lihat cepat tanpa membuka permainan: `tools/haiwan/lihat.cjs`.
- Kuda (kemas kini 23 Dis 2026): surai, jambul dan ekor dibina daripada jalur rambut halus yang beralun bersama (`lock()` dalam `rupa.py`); kaki, dada dan tali kepala dikemaskan. Geraknya dikira oleh `src/world/madinah/bulu.ts` (rambut membengkok tanpa memanjang).

### Barq, kuda coklat di kafilah (`barq.py` + `barq_rupa.py` + `kuda_anim.py`)
- Sumber: `RAWI-Barq.blend` milik pemilik (dibina dengan kod Blender; sha256 bermula `f7ab1decfd94`). Fail asal tidak diubah. Gambar Fab hanya rujukan rupa; tiada mesh, tekstur atau animasi Fab di dalamnya.
- Bentuk badan, belang muka, stoking putih, alas hijau dan pelana pemilik dikekalkan; model diringankan dan warnanya dipindahkan ke warna bucu.
- Rangka dan animasinya sama nama dan gerak dengan kuda putih (Idle, Walk, Run, Rear).
- Surai, jambul dan ekor hitam dibina semula daripada helaian rambut supaya beralun; mata dikemaskan.
- Tali sanggurdi dipendekkan dan pelana dirapatkan ke badan supaya sesuai dengan kaki penunggang.

```bash
python -I tools/blender/haiwan/barq.py -- RAWI-Barq.blend barq-mentah.glb
npx gltf-transform meshopt barq-mentah.glb public/models/haiwan/barq.glb
```
- **Kuda putih** (25 Dis 2026, pilihan pemilik: "ikut style kuda coklat, warna putih kekal") dibina daripada fail Barq yang sama dengan pilihan `--putih`: bentuk, helaian surai dan ekor serta geraknya sama; hanya warna yang berlainan.

```bash
python -I tools/blender/haiwan/barq.py -- RAWI-Barq.blend keluar/kuda-putih.glb --putih
```

## Gerakan baharu (27 Dis 2026)
- `barq.glb` dan `kuda-putih.glb`: Idle, Walk dan Run daripada `tools/blender/gerak/kuda.py` (kuku bergolek di hujungnya, kepala mengangguk, belakang melentur semasa memecut). Rear tidak disentuh. Jarak satu gelung: Walk 1.8 m, Run 5.2 m (`SPECS` dalam `src/world/madinah/mounts.ts`); saat setiap kuku memijak juga dalam `bunyi.ts` (`BEATS`).
- `unta.glb`: langkah kaki 24 Dis dikekalkan; badan dan leher kini mengayun ikut langkah (`tools/blender/gerak/unta.mjs`). Idle dan Kneel tidak disentuh.
- Audit gelincir (`tools/gerak/audit.py`, 27 Dis 2026) menjumpai kuku meluncur rendah 10-17 cm sebelum memijak. Kini kuku turun lebih tegak dan lebih perlahan ke tanah: gelincir purata berjalan 65 -> 9 mm, memecut 73 -> 17 mm (klip sebelum 27 Dis: 21 dan 32 mm).
- Klip dimasukkan dengan `tools/blender/gerak/tampal.mjs`: bentuk, bulu dan tekstur disahkan sama. `kuda.glb` yang lama tidak disentuh.
