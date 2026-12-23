# Khemah Badwi (bayt al-sha'r)

Dibina sendiri dalam Blender (bpy) oleh `tools/blender/khemah/khemah.py`; tiada model luar.

- `khemah-besar.glb` (9 x 4.5 m, ada tirai sadu) dan `khemah-kecil.glb` (6 x 3.9 m).
- Bumbung: simulasi kain Blender di atas tiga baris tiang. Dinding: lipatan yang mengekalkan panjang kain.
- Node: `kain`, `sadu`, `kayu`, `barang`, dan `kain-jauh` (ringan, untuk jarak jauh). Warna bucu menyimpan teduhan.
- Bahagian pejal untuk berjalan ditulis ke `src/world/madinah/khemah.json`.
- Kaedah kain: skill `3d-cloth-material`, `blender-environment-kits` dan `optimize-threejs-games` (Meng To dan blender-skills, `.claude/skills`).

Bina semula:

```bash
python tools/blender/khemah/kain.py <folder>
python tools/blender/khemah/khemah.py <folder>
```

Kemudian mampatkan dengan `gltf-transform optimize ... --compress meshopt --texture-compress false --simplify false --join false --flatten false --instance false --palette false --prune-attributes false`.
