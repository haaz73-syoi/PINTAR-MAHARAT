# Sumber model NPC

| Fail | Sumber |
|---|---|
| `salim.glb` | Dibina oleh pemilik dalam Blender (`RAWI_-_Salim_V7.blend`, 17 Dis 2026); diringankan dan disediakan untuk permainan oleh Claude. Kepala asas dan mata daripada MakeHuman (CC0), tekstur iris "brown_eye" CC0 (dalam fail pemilik). |
| `hitam.glb`, `purdah.glb`, `gading.glb` | Tiga wanita, dibina oleh Claude di atas badan, tangan dan kasut `RAWI-Maryam.blend` pemilik (24 Dis 2026). Semua pakaian dijahit dan disimulasi sendiri, corak kaftan dilukis sendiri, muka diubah bentuk. Tiga model Fab yang diberi pemilik dilihat sebagai rujukan gaya sahaja: tiada jaring, tekstur, corak atau wajah yang disalin. |
| `imran.glb`, `nabil.glb`, `sulaiman.glb` | Dibina oleh pemilik dalam Blender (pek `RAWI-NPC`: `RAWI-Imran.blend`, `RAWI-Nabil.blend`, `RAWI-Sulaiman.blend`, 23 Dis 2026); diringankan, diberi rangka dan gerak oleh Claude. Badan asas MakeHuman (CC0). |
| `imran-duduk.glb`, `nabil-duduk.glb`, `sulaiman-duduk.glb`, `gading-duduk.glb`, `purdah-duduk.glb` | Orang yang sama ketika duduk di khemah (25 Dis 2026), dibuat oleh Claude daripada fail watak di atas: bentuk duduk dengan jubah yang dijatuhkan oleh simulasi kain, dan empat gerak (mendengar, berbual, minum kopi, menjaga api). Tiada warna di dalamnya; warnanya dipinjam daripada fail yang berdiri. |
| `ihram-imran.glb`, `ihram-nabil.glb`, `ihram-sulaiman.glb`, `solat-imran.glb`, `solat-sulaiman.glb` | Lelaki berihram di Makkah (26 Dis 2026), dibuat oleh Claude: kepala dan muka daripada fail watak pemilik di atas, badan MakeHuman (CC0, data `mpfb`), rambut dan janggut dibuat dengan kod, dua helai kain ihram dijatuhkan pada badan dengan simulasi sendiri. `ihram-*` bahu kanan terbuka (tawaf); `solat-*` kedua-dua bahu tertutup. |
| `*-topeng.webp` | Kawasan kain dan kulit setiap watak (dibakar daripada fail yang sama), untuk menukar warna pakaian orang ramai. |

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

## Orang ramai (Imran, Nabil, Sulaiman dan tiga wanita)

Bentuk, warna, sulaman dan muka daripada fail pemilik dikekalkan: butiran asal dibakar ke tekstur (warna 2048 px, normal 1024, kasar 512), bukan ke warna bucu. Nama fail tidak dipaparkan dalam permainan.

```bash
python -I tools/blender/npc/warga.py RAWI-Imran.blend keluar 2048
python -I tools/blender/npc/warga_gerak.py keluar/imran-rangka.glb keluar/imran-gerak.glb keluar/imran.json tools/blender/watak/animate_v2.py
# wanita: nama gaya di hujung (hitam, purdah atau gading), asasnya RAWI-Maryam.blend
python -I tools/blender/npc/warga.py RAWI-Maryam.blend keluar 2048 hitam
sh tools/blender/npc/kemas.sh keluar imran public/models/npc gltf-transform python   # cetak nilai "terang" untuk src/world/madinah/npc.json
```

- `warga.py`: ±150 ribu segi tiga setiap orang → tiga bentuk (±45 ribu dekat, 9 ribu sederhana, 2 ribu jauh); janggut daripada helaian asal; rangka yang sama namanya dengan Hamzah + 10 tulang jubah + jari.
- `gaya.py` + `kain/` (tiga wanita, 24 Dis 2026): `kain/buat.sh` menjahit kain rata dan menjatuhkannya pada badan dengan simulasi sendiri (`jahit.cpp`), `gaya.py` menukarnya menjadi pakaian berbenang dan mengubah muka. `tudung.py`: bahu ditirus dan alat jaring kain yang dikongsi. Fail Blender pemilik tidak diubah.
- `warga_gerak.py`: berjalan dengan cara jalan Hamzah (`tools/blender/watak/animate_v2.py`, tidak diubah), jubah memberi laluan kepada kaki; tiga wanita memakai tetapan jalan dan lari Hamzah yang tepat, dengan tulang tambahan untuk hujung selendang dan purdah; juga berdiri, berbual, melipat, mencangkul, menyusun kurma dan memegang bakul.
- Dalam permainan (`src/world/madinah/Ramai.tsx`) semua orang satu watak dilukis serentak oleh kad grafik.
- `duduk.py` (25 Dis 2026): mendudukkan watak di kusyen setinggi 40 cm. Satu tiub kain seukuran jubah disimulasi pada badan yang sedang duduk, dan jubah asal mengikutinya, dengan kelim di buku lali dan tapak kaki di lantai; skrip mencetak `LULUS` jika kedua-dua kaki berada di dalam kain, atau `GAGAL` jika tidak. Fail yang berdiri tidak diubah.

```bash
python -I tools/blender/npc/duduk.py keluar/imran-rangka.glb keluar/imran keluar/imran.json tools/blender/watak/animate_v2.py tools/blender/npc/warga_gerak.py
sh tools/blender/npc/duduk_kemas.sh keluar/imran-duduk.glb public/models/npc/imran-duduk.glb gltf-transform
```

## Lelaki berihram (Makkah)

Dimuat turun hanya apabila kota Makkah dibuka (lima fail, 4.2 MB).

```bash
sh tools/blender/npc/ihram/buat.sh imran RAWI-Imran.blend <mpfb>/data kerja young averageweight gltf-transform python
sh tools/blender/npc/ihram/buat.sh nabil RAWI-Nabil.blend <mpfb>/data kerja young averageweight gltf-transform python
sh tools/blender/npc/ihram/buat.sh sulaiman RAWI-Sulaiman.blend <mpfb>/data kerja old averageweight gltf-transform python
```

- `badan.py`: mencantumkan kepala pemilik pada badan MakeHuman yang sama leher dan warnanya;
- `kain.py`: menjahit izar dan rida' sebagai kain rata, kemudian menjatuhkannya pada badan; `tutup` ialah rida' yang menutup kedua-dua bahu. Izar bermula di atas pusat dan turun hingga buku lali;
- `model.py`: bahan, tekstur, rangka dan tiga tahap butiran. Kulit di bawah kain dibuang, jadi tiada apa-apa antara pusat dan lutut yang boleh kelihatan;
- `gerak.py`: berdiri, berjalan (cara jalan Hamzah), berdoa, duduk berdoa, dan dua rakaat solat.

## Gerakan baharu (27 Dis 2026)
- Idle dan Walk (tiga wanita: Run juga) bagi `imran`, `nabil`, `sulaiman`, `hitam`, `purdah`, `gading`, `ihram-*` dan Idle bagi `solat-*` dibina semula oleh `tools/blender/gerak/orang.py`, cara yang sama seperti empat watak pemain. Klip lain (berbual, melipat, mencangkul, solat dan lain-lain) tidak disentuh; bentuk dan tekstur disahkan sama. Postur ditegakkan dan pergelangan tangan diluruskan pada hari yang sama (pemilik: "jangan pelik dan membongkok, tangan macam pelik dan patah, baiki semua karakter"), dan lengan dibuka sedikit supaya tangan di luar pakaian (`tools/gerak/tembus.py`).
- Bilangan bingkai (Idle 270, Walk 32) mesti sama dengan `FRAMES` dalam `src/world/madinah/ramai.ts`. Kalau `warga_gerak.py` atau `ihram/gerak.py` dijalankan semula, jalankan alat ini selepasnya.
