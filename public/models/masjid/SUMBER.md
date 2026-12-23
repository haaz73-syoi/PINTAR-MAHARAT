# Sumber model masjid

| Fail | Sumber |
|---|---|
| `masjid.glb` | Dibina oleh pemilik dalam Blender (`RAWI-Masjid-Nabawi-90x78.blend`); disediakan untuk game oleh Claude. |
| `gerbang.glb` | Dibina oleh pemilik dalam Blender (`RAWI-Bab-Al-Salam.glb`); diringankan oleh Claude. Diulang di setiap pintu masjid. |
| `gerbang-jauh.glb` | Salinan ringan `gerbang.glb` untuk jarak jauh (tanpa daun pintu, candelier, kekisi dan papan nama). |

Papan nama setiap pintu selain Bab al-Salam dilukis oleh game (`src/world/madinah/Masjid.tsx`) mengikut gaya papan asal pemilik.

**Status model:** model gabungan yang diilhamkan daripada Masjid Nabawi, **bukan replika tepat zaman Imam Nafi'**. Peta dalam game menyatakan perkara ini.

### Nama pintu (keputusan pemilik, 17 Dis 2026)

| ID dalaman | Kunci kod | Nama | Kedudukan |
|---|---|---|---|
| GATE-01 | `salam` | باب السلام (Bab al-Salam) | barat, selatan |
| GATE-02 | `rahmah` | باب الرحمة (Bab al-Rahmah) | barat, utara |
| GATE-03 | `utara_barat` | باب عمر بن الخطاب (Bab Umar) | fasad utara, barat |
| GATE-04 | `utara` | الباب المجيدي (Bab al-Majidi) | fasad utara, tengah |
| GATE-05 | `utara_timur` | باب عثمان بن عفان (Bab Uthman) | fasad utara, timur |
| GATE-06 | `nisa` | باب النساء (Bab al-Nisa') | timur, di utara kedudukan Bab Jibril (Bab Jibril tiada dalam model; tiada pintu di sisi Hujrah) |

ID `GATE-xx` untuk kegunaan dalaman game sahaja dan bukan nombor rasmi pintu masjid. Papan fizikal menunjukkan nama pintu sahaja.

Rujukan pemilik:
- Susunan tiga pintu fasad utara era peluasan Saudi awal: https://ketabonline.com/ar/books/67636/read?index=4186169%2F4186239&page=105&part=1
- Sejarah pintu Masjid Nabawi: https://alharamain.gov.sa/public/?page=nabawi-doors-ar&site=ar

### Lampu malam (17 Dis 2026)

Atas permintaan pemilik ("Masjid Nabawi tak sunyi"): candelier setiap pintu menyala dari senja hingga subuh, dengan cahaya jatuh ke tanah di depan pintu (`GateLamps` dalam `Masjid.tsx`). 27 tiang lampu dibina dalam three.js mengelilingi dinding luar (`MasjidLamps.tsx`, kedudukan dalam `masjidLamps.ts`). Tiang tidak diletakkan di depan pintu atau di lorong sempit.

## Cara dihasilkan semula

Skrip ada dalam `tools/blender/masjid/` (bpy 5.3, dengan `npx` untuk mampatan meshopt):

```bash
python -I tools/blender/masjid/masjid.py -- RAWI-Masjid-Nabawi-90x78.blend RAWI-Bab-Al-Salam.glb .
```

Apa yang dibuat oleh `masjid.py`:
- membuang kamera, lampu studio, lantai studio dan Bab al-Salam lama dalam fail masjid (diganti dengan gerbang terbaru);
- membuang "• 01" daripada tekstur papan asal Bab al-Salam (keputusan pemilik, 17 Dis 2026); "BAB AL-SALAM" diletak semula di tengah, reka bentuk lain tidak berubah. ID `GATE-01` dalam kod kekal;
- membuka dinding untuk pintu baharu (Bab al-Rahmah, tiga pintu utara dan Bab al-Nisa');
- meringankan model tanpa mengubah rupa (model yang berubah bentuk dikekalkan asal);
- mengasingkan bahagian dalam (dewan, maqsurah, wuduk, karpet) supaya hanya dilukis bila pemain dekat;
- mengukur lantai, bumbung dan bahagian pejal (grid 25 cm) ke `src/world/madinah/masjid-data.json`;
- memampatkan fail dengan meshopt.

## rak-kasut-v1.glb (23 Dis 2026)
- Rak rendah, rak tinggi dan sepasang sandal, dimodel sendiri dalam Blender (`tools/blender/rak/rak_kasut.py`). Tiada model atau tekstur luar.
- Rak rendah mengikut gambar rak sebenar masjid (tiga tingkat, papan nombor condong, angka Arab dan angka biasa di sisi): https://guidetohajj.wordpress.com/17-inside-masjid-e-nabawi/ (rujukan sahaja, gambar tidak dipakai).
- Rak tinggi (enam tingkat, di pintu) ialah reka bentuk sendiri: tiada gambar rujukan ditemui.
- Nombor rak 1-20 ialah nombor permainan, bukan nombor rasmi masjid. Ditulis oleh three.js (`src/world/madinah/ShoeRacks.tsx`).
