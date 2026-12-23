# Khemah karavan

Model asal: `RAWI-Khemah-Karavan.blend`, fail Blender pemilik (23 Dis 2026, sha256 bermula `f867c6f2cb5a57fe`). Fail asal tidak diubah.

`khemah.glb` disediakan oleh `tools/blender/khemah/karavan.py`: bentuk, warna dan kedudukan ikut fail asal; tapak pasir dan lampu studio ditinggalkan. Ditambah untuk permainan:

- tiga tahap butiran: `kain-0`/`barang-0` (dekat), `kain-1`/`barang-1` (sederhana), `kain-2` (jauh);
- teduhan dalam warna bucu, UV tenunan, dan UV kedua untuk angin, tembaga dan kaca tanglung;
- unggun batu di depan (keputusan pemilik, 21 Dis 2026).

Bahagian pejal untuk berjalan ditulis ke `src/world/madinah/khemah.json`.

```bash
python -I tools/blender/khemah/karavan.py RAWI-Khemah-Karavan.blend <folder>
```

Kemudian mampatkan dengan `gltf-transform optimize ... --compress meshopt --texture-compress false --simplify false --join false --flatten false --instance false --palette false --prune-attributes false`.
