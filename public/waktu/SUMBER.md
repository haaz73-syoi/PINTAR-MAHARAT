# Waktu solat

| Fail | Apa | Sumber |
|---|---|---|
| `<zon>.json` (60 fail) | Waktu Subuh, Zohor, Asar, Maghrib dan Isyak setiap hari, 20 Disember 2026 hingga 31 Disember 2027, dalam waktu Malaysia | Jadual rasmi **e-Solat JAKIM**, https://www.e-solat.gov.my, diambil 25 Disember 2026 dengan `tools/waktu/jadual.py`. Angkanya disalin tanpa diubah, termasuk lompatan kecil yang memang ada dalam jadual asal |
| `zon.json` | Peta kasar Malaysia (petak ±1.1 km): zon waktu solat bagi setiap petak, nama zon, dan titik tengahnya | Sempadan daerah: data terbuka **Jabatan Perangkaan Malaysia (DOSM)**, https://open.dosm.gov.my. Pembahagian daerah kepada zon ikut senarai nama rasmi JAKIM, ditulis dalam `tools/waktu/zon.py` |

Permainan ini bukan keluaran JAKIM atau DOSM dan tidak disahkan oleh mereka.

**Di luar Malaysia, atau selepas tarikh terakhir jadual:** waktu dikira daripada kedudukan matahari dengan pustaka `adhan` 4.4.6 (Batoul Apps, lesen MIT). Skrin menyatakan bahawa ia anggaran dan pemain diminta mengikut waktu masjid setempat. Perbandingan dengan jadual JAKIM bagi semua zon: berbeza 1 hingga 1.5 minit secara purata, paling jauh 9 minit.

**Lokasi pemain** ditukar kepada kod zon di dalam peranti itu sendiri. Ia tidak dihantar atau disimpan di mana-mana pelayan; hanya kod zon (atau kedudukan yang dibundarkan, bagi yang di luar Malaysia) disimpan dalam pelayar peranti itu, `localStorage` `rawi-solat`.

**Ketepatan sempadan:** 95.8% petak sama dengan peta zon bebas yang dibuat orang lain. Yang berbeza berada di sempadan zon (contohnya Muadzam Shah, Genting, Temengor, Kuamut dan beberapa pulau); zon yang bersebelahan berbeza 2 hingga 9 minit sahaja, dan pemain boleh menukar kawasannya sendiri dalam Tetapan.

**Setiap Disember:** ambil jadual tahun berikutnya dan susun semula.

```bash
python -I tools/waktu/jadual.py ambil <zon-rasmi.json> <folder mentah> 2028-01-01 2028-12-31
python -I tools/waktu/jadual.py susun <folder mentah> public/waktu
npm run test:solat
```
