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

## Pasir gurun (ambientCG)

Dari [ambientCG](https://ambientcg.com), lesen **CC0** (domain awam). Dimuat turun 23 Dis 2026 (2K JPG), diproses oleh `tools/tekstur/pasir.py`. Dipakai dalam `src/world/madinah/sand.ts`.

| Fail | Asal | Dipakai untuk |
|---|---|---|
| `pasir_alun_nrm` | Ground097 | gurun terbuka: alun ditiup angin |
| `pasir_lembut_nrm` | Ground080 | pinggir kota dan kebun kurma |
| `pasir_kota_nrm`, `pasir_kota_diff` | Ground079S | kota dan jalan: pasir berkerikil |

Fail `_nrm`: R, G = arah permukaan (OpenGL), B = tinggi dan oklusi.

`plaster_halus_nrm` dibuat daripada `clay_plaster` (Poly Haven, di atas): butiran halus pada dinding Masjid Nabawi, gerbang dan pasar (`src/world/madinah/plaster.ts`).

## Kain khemah (dilukis dengan kod)

`khemah_kain_nrm` (arah permukaan tenunan) dilukis benang demi benang oleh `tools/blender/khemah/kain.py`. Tiada gambar luar. Dipakai dalam `src/world/madinah/KhemahBadwi.tsx`.

## Batu gunung (Poly Haven)

Dari [Poly Haven](https://polyhaven.com), lesen **CC0** (domain awam). Dimuat turun 23 Dis 2026 (1K JPG), ditukar kepada WebP. Dipakai dalam `src/world/madinah/gunungMaterial.ts` untuk Jabal Uhud, Jabal Sila' dan bukit rendah. Warna gunung kekal daripada model pemilik.

| Fail | Asal | Dipakai untuk |
|---|---|---|
| `batu_diff`, `batu_nrm` | rock_face | butiran batu dari dekat |
| `batu_besar_nrm` | aerial_rocks_02 | bongkah dan rekahan besar |

## Dinding lumpur (Poly Haven)

Dari [Poly Haven](https://polyhaven.com), lesen **CC0** (domain awam). Dimuat turun 24 Dis 2026 (1K JPG), dipadatkan oleh `tools/tekstur/dinding.py`. Dipakai dalam `src/world/madinah/mud.ts` untuk dinding luar semua rumah. Warna setiap rumah datang daripada kod.

| Fail | Asal | Pengarang | Dipakai untuk |
|---|---|---|---|
| `dinding_lumpur_nrm` | clay_plaster | Amal Kumar | lapisan plaster lumpur, kesan hujan dan kelainan warna |
| `dinding_bata_nrm` | clay_block_wall | Amal Kumar | bata lumpur di tempat plaster gugur |

Fail `_nrm`: R, G = arah permukaan (OpenGL), B = tinggi, oklusi dan terang warna.

`bahan_pasar_nrm` (512 × 2048, empat lapisan: kayu, tenunan, anyaman bakul, tanah liat) dibuat oleh `tools/pasar/tekstur.py`. Lapisan kayu daripada `rough_wood` (Poly Haven, CC0, di atas); tiga yang lain dilukis oleh kod. R, G = arah permukaan (OpenGL), B = terang warna. Dipakai dalam `src/world/madinah/bahanPasar.ts`.
