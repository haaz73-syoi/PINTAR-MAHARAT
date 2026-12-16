# Tekstur Madinah

Semua tekstur dari [Poly Haven](https://polyhaven.com), lesen **CC0** (domain awam). Dimuat turun 15 Dis 2026 (1k JPG), ditukar ke WebP oleh Claude; kecerahan warna (diff) dilaraskan supaya sepadan dengan cahaya permainan.

| Tekstur | Pengarang | Saiz sebenar (m) | Dipakai untuk |
|---|---|---|---|
| `clay_plaster` | Amal Kumar | 2.0 × 2.0 | dinding rumah (lumpur) |
| `patterned_clay_plaster` | Amal Kumar | 2.0 × 2.0 | dinding rumah (plaster cerah) |
| `sandstone_blocks_08` | Rob Tuytel | 3.0 × 3.0 | dinding & menara masjid |
| `weathered_brown_planks` | Dimitrios Savva, Rico Cilliers | 1.8 × 1.8 | pintu, tangga kayu |
| `rough_wood` | Rob Tuytel | 0.5 × 0.5 | alang, tiang kayu |
| `palm_tree_bark` | Dimitrios Savva, Rico Cilliers | 1.3 × 1.3 | batang kurma (hujung alang) |
| `thatch_roof_angled` | Rob Tuytel, Dimitrios Savva | 0.54 × 0.54 | teduhan pelepah |
| `fabric_pattern_07` | Rob Tuytel | 0.4 × 0.4 | tikar |
| `roof_planks` | Rob Tuytel | 1.5 × 1.5 | siling kayu masjid |
| `beige_wall_001` | Dimitrios Savva, Rico Cilliers | 3.0 × 3.0 | tiang & gerbang masjid (plaster) |

Fail: `<nama>_diff` (warna), `<nama>_nor_gl` (normal, OpenGL), `<nama>_arm` (R = oklusi, G = kekasaran, B = logam).

## Tekstur dijana sendiri

Dijana oleh Claude dengan kod (`tools/tekstur/masjid_tekstur.py`, Python PIL), tiada sumber luar. Lesen sama seperti kod projek.

| Tekstur | Saiz sebenar (m) | Dipakai untuk |
|---|---|---|
| `star_tiles` | 0.9 × 0.9 | jalur jubin bintang hijau (masjid) |
| `lattice` | 1.0 × 0.8 | kekisi tingkap (mashrabiya), lut sinar |

## Permaidani dewan solat

`sejadah_diff` ialah gambar rujukan pemilik (`docs/rujukan/karpet/karpet-dewan-solat.webp`, dihasilkan pemilik, 16 Dis 2026), satu gambar untuk satu permaidani 2.4 × 3.2 m. `sejadah_nor_gl` (bulu permaidani) dan `sejadah_arm` dijana dengan kod (`tools/tekstur/karpet_dewan.py`).

## Pokok kurma

`kurma_pelepah_diff` (pelepah dengan anak daun, alfa) dan `kurma_batang_{diff,nor_gl,arm}` (sisik pangkal pelepah) dilukis dengan kod (`tools/tekstur/kurma_tekstur.py`), ikut lakaran pemilik `docs/rujukan/kurma/kurma-variasi-rendah.webp`.
