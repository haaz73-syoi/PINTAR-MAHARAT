# Gambar HUD dan menu Tetapan

Semuanya dibuat oleh Claude untuk RAWI dengan Blender, three.js dan kod. Tiada gambar, ikon atau fon berlesen orang lain di sini.

| Fail | Apa | Cara buat semula |
|---|---|---|
| `potret-*.webp` | Potret empat watak, daripada model watak dalam game sendiri (`public/models/watak/*-v4.glb`, diambil semula 30 Dis 2026) | `tools/pentas/potret.ts`, `potret.cjs` |
| `cincin-potret`, `cincin-peta`, `bingkai`, `slot`, `nombor`, `cakera`, `suria`, `bulan`, `syiling`, `hujung`, `khatam`, `permata`, `intan`, `bintang-utara`, `kilat`, `tetapan`, `kulit`, `zamrud` | Bingkai emas antik, enamel zamrud, kulit, hiasan kompas, syiling dinar, gear | `tools/blender/hud/bahagian.py`, `dasar.py` |
| `beg`, `kitab`, `kitab-emas`, `gulungan`, `kendi`, `kuda` | Ikon akses pantas (kepala kuda daripada model kuda dalam game) | `tools/blender/hud/ikon.py`, `tools/haiwan/kepala.cjs` |
| `ikon-peta.webp` | Lukisan kecil pada peta | `tools/peta/ikon_peta.py` |
| `i-*.webp` | Ikon sembilan kategori Tetapan | `tools/blender/hud/ikon_tetapan.py` |
| `k-*.webp`, `butang-main`, `tombol`, `pembahagi`, `penjuru`, `kota` | Butang pemuzik, tombol pelaras, hiasan dan gambar kota di panel kanan | `tools/blender/hud/ikon_tetapan.py` |
| `perkamen.webp` | Kertas perkamen | `tools/blender/hud/perkamen.py` |
| `latar-tetapan.webp`, `album-senja.webp` | Pasar dan masjid waktu senja, diambil di dalam game kemudian dikaburkan atau dipotong | `tools/blender/hud/latar_tetapan.py` |
| `masjid-siang.webp`, `masjid-senja.webp`, `masjid-malam.webp` | Masjid Nabawi dalam game sendiri dilihat melalui gerbang emas, untuk pop-up waktu solat (siang, Maghrib, malam) | `tools/blender/hud/ikon_tetapan.py` (gerbang), `gerbang_waktu.py` |
| `corak.svg` | Garis corak bintang | ditulis dalam kod |

Semua kepingan emas dipotong dan dimampatkan oleh `tools/blender/hud/kemas.py`.
