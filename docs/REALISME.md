# Realisme RAWI: log eksperimen dan pengetahuan yang disahkan

Mula 28 Dis 2026, atas master prompt pemilik. Fail ini ialah ingatan projek: apa yang dicuba, apa yang terbukti, apa yang gagal. Istilah ada dalam [ISTILAH.md](ISTILAH.md); alat dalam [tools/realisme](../tools/realisme/README.md); skill `rawi-realisme`.

**Bukan** model AI yang dilatih semula. Sesi baharu tahu hanya apa yang tertulis di sini, dalam `CLAUDE.md` dan dalam skill.

## Cara kerja standard

1. Baca bahagian yang berkaitan di sini dahulu. Jangan ulang eksperimen yang sudah gagal.
2. Pilih **satu** masalah yang boleh diulang. Rakam versi A (kamera, laluan, kualiti dan waktu tetap).
3. Cari punca dalam kod atau ukuran sebelum memilih teknik.
4. Tulis ujian kecil dahulu jika boleh. Buat satu perubahan B.
5. Banding A/B di tempat sama. **Ujian mesti gagal pada A**; jika tidak, ujian itu tidak membuktikan apa-apa.
6. Lihat setiap gambar sebelum mempercayai "LULUS". Uji dalam permainan sebenar, dari kamera pemain.
7. Undur eksperimen yang tidak membantu, dan catat juga hasil negatif itu.
8. Tambah satu rekod di bawah. Kemas kini `CLAUDE.md` jika keputusan berubah.

Tahap bukti, jangan dicampur: **dibaca → dipasang → diuji terpencil → digunakan dalam game → disahkan live**.

### Workflow lama dan baharu

| Dahulu | Sekarang | Kenapa |
|---|---|---|
| Ujian Playwright lulus dianggap cukup | Semak keadaan sebelum setiap langkah dan lihat gambarnya | R-001: dua semakan "lulus" ketika peta sudah tertutup |
| Banding rupa dengan mata | Tindih 50% dan kira beza piksel pada saiz sama | R-002: nombor menunjukkan label mana yang lari |
| Tukar klip apabila gerakan nampak pelik | Ukur dahulu: laju badan, rentak kaki dan jarak langkah; kemudian klip; IK terakhir | Selekoh "tempang" 27 Dis berpunca daripada badan melambat dan rentak kaki berubah di selekoh, bukan daripada bentuk badan |
| Kejar perincian kecil pada muka | Bentuk besar dahulu, tunjuk bentuk putih kepada pemilik | Percubaan muka yang gagal, 28 Dis |
| Pakej ujian boleh bercampur dengan game | Alat realisme ada `node_modules` sendiri | Dua salinan three.js tidak boleh bercampur |

## Status teknik

| Teknik atau rujukan | Tahap | Nota |
|---|---|---|
| three-procedural-locomotion 0.12.0 (TwoBoneIK) | diuji terpencil | 20 sasaran statik lulus pada 10 model. Dalam game dipakai pengiraan sendiri yang lebih ringkas (R-006) |
| Pegangan tapak + IK dua tulang sendiri | digunakan dalam game | `src/world/madinah/pijak.ts`; Hamzah, Idris, Umar (R-006) |
| Topeng bahan pada bucu + tekstur berlapis | digunakan dalam game | Pasar Madinah (R-008) |
| Cahaya pelita dibakar pada bucu | digunakan dalam game | 14 pelita kedai (R-009) |
| Bentuk jauh daripada model penuh (sinar luar + meshoptimizer) | digunakan dalam game | 13 tempat di Madinah (R-011) |
| Cuba semula muat turun + sempadan ralat | digunakan dalam game | `src/world/cubaLagi.ts`, `src/world/jaga.tsx` (R-012) |
| Yuka 0.7.8 (Arrive) | diuji terpencil | `moveCrowd` sudah ada tiba dan mengelak; tiada sebab menukar |
| TalkingHead 1.8.2 | diuji terpencil | API pandangan sahaja; avatar dan suara tidak dipakai |
| IK-test | dibaca | Lesen belum disahkan: konsep sahaja |
| MPFB2, FreeMoCap | dibaca | Tidak dipasang; tidak perlu setakat ini |
| MakeHuman CC0 (kepala asas) | diuji terpencil | Kepala baharu Hamzah dibatalkan pemilik (29 Dis 2026): pemilik memuat naik model baharu bagi semua watak; tidak masuk repo |
| Gait Motion, Conceptual Smooth Rigging | digunakan dalam game | Jadual jalan dan alat ukur; lihat `.claude/skills/SUMBER.md` |
| Motion Lab | dipasang | Menunggu rakaman dewasa yang bersetuju |
| Morph target muka | dibaca | Tiada satu pun model mempunyainya |

## Rekod

### R-001 · Dua jari pada peta dikira sebagai satu tekan

- **Tarikh, commit diuji:** 28 Dis 2026, cawangan `claude/realisme`, asas `865168d`.
- **Simptom:** menyentuh peta tujuh kota dengan dua jari yang diam terus memulakan perjalanan.
- **Kod:** `src/app/jari.ts`, `usePegang` dalam `src/ui/peta/PetaKota.tsx`.
- **Hipotesis:** pelayar membuat klik selepas cubitan. **Salah.** Jejak acara menunjukkan klik ber-`pointerId` −1 dan `detail` 0, iaitu klik yang dibuat oleh `jari.ts` untuk ibu jari kedua. Penapis peta menyangka `detail` 0 bermaksud papan kekunci.
- **Perubahan:** klik ber-`detail` 0 hanya diterima jika `isTrusted`.
- **Bukti A/B:** A gagal "dua jari diam bukan tap"; B lulus, dan ujian Enter/Space serta satu tekan masih lulus.
- **Pelajaran:** ciri lama yang baik (klik buatan) boleh merosakkan ciri baharu. Ujian cubit lulus pada A, tetapi ujian selepasnya menunjukkan peta sudah tertutup. Semak keadaan sebelum setiap langkah.
- **Kos:** tiada. **Keputusan:** kekal.
- **Ulang:** `node tools/uji/peta-sentuh.cjs <port> sentuh`.

### R-002 · Peta tujuh kota ikut rujukan pemilik

- **Rujukan:** `RAWI-Peta-Tujuh-Kota.html` pemilik. Tangkapan skrin pertama dan `RAWI-Peta-Geografi.png` tidak disertakan, jadi HTML itu satu-satunya asas.
- **Kaedah:** tangkapan pada saiz sama, tindihan 50%, purata beza piksel.
- **Bukti:** purata beza 4.3/255 (1440 × 900), 3.3/255 (1024 × 768), 7.9/255 (844 × 390). Beza yang tinggal: baris "Misi 0/3", butang kembali, dan pada telefon koordinat diganti baris misi.
- **Percubaan yang diundur:** masjid berkunci yang dikelabukan penuh nampak seperti simen; diganti warna sepia lembut dan mangga.
- **Had:** miniatur ialah gambar pemilik yang nampak berisipadu, bukan model 3D masa nyata. Fon Arab ialah Amiri, bukan Noto Naskh seperti rujukan.
- **Ulang:** `npm run test:misi` (termasuk `tests/peta.test.ts`), `tools/uji/peta-fungsi.cjs`, `tools/uji/peta-tujuh.cjs`.

### R-003 · Peta terlupa kota terakhir selepas muat semula

- **Simptom:** pemain di Kufah menutup permainan; apabila dibuka semula, peta menyorot Madinah. Misi tidak hilang.
- **Kod:** kesan fokus dalam `src/ui/peta/PetaKota.tsx`.
- **Punca:** fokus papan kekunci diberi kepada Madinah sebelum simpanan dibaca, dan `onFocus` mengiranya sebagai pilihan pemain.
- **Perubahan:** fokus hanya selepas simpanan dibaca (`tahu`).
- **Bukti A/B:** `tools/uji/peta-akaun.cjs` langkah terakhir gagal pada A (`aktif: madinah`), lulus pada B (`aktif: kufah`).
- **Pelajaran:** pepijat ini tidak kelihatan dalam mod `?buka=semua` atau sebagai tetamu. Uji juga dengan akaun dan simpanan sebenar pada emulator setempat.
- **Kos:** tiada. **Keputusan:** kekal.

### R-004 · Kaki mengira laju, bukan jarak yang benar-benar dilalui

- **Tarikh, commit diuji:** 28 Dis 2026, asas `53d7893` (A).
- **Simptom:** berjalan rapat dinding, badan bergerak perlahan di sepanjang dinding tetapi kaki melangkah laju ke arah dinding. Di cerun, tapak meluncur.
- **Alat:** `tools/gerak/jejak.cjs`. Ia mengira berapa cm titik kasut yang menampung berat beralih di atas tanah, dalam permainan sebenar dengan masa dikawal.
- **Punca:** fasa langkah dikira daripada laju yang diminta pemain. Perlanggaran dan cerun mengurangkan jarak selepas itu.
- **Perubahan:** `wallTurn` dan `legsKeep` dalam `luwes.ts`; badan berpaling ikut dinding, langkah ikut jarak sebenar selepas perlanggaran dan cerun.
- **Bukti:** jadual di R-006. **Kos:** tiada yang terukur. **Keputusan:** kekal.
- **Pelajaran alat:** versi pertama alat silap dua kali: tinggi diukur menegak (tapak di cerun tidak dikira), dan luncuran semasa mendarat dikira sebagai pijakan. Kemudian satu pijakan palsu 3 bingkai memberi 50.7 cm. Semak nombor ganjil dahulu, baru ubah permainan.

### R-005 · Orang ramai melompat pose

- **Simptom:** seorang warga yang memberi laluan bertukar daripada berjalan kepada berdiri dalam satu bingkai; tapaknya meluncur ketika berundur.
- **Perubahan:** `ramai.ts` (`play` menukar arah campuran, langkah memberi laluan ikut jarak ke depan yang sebenar), `tawaf.ts` (laju sebenar berhampiran Kaabah).
- **Bukti A/B:** gelincir 1.2% → 0.3% daripada jarak; lompatan pose 8 → 0. **Ulang:** `tests/langkah.test.ts`, `tests/ramai.test.ts`.
- **Keputusan:** kekal.

### R-006 · Tapak dipegang di tempat ia dipijak

- **Simptom:** apabila Hamzah berhenti atau berpusing, tapaknya menggelongsor ke pose berdiri.
- **Rujukan:** konsep TwoBoneIK daripada three-procedural-locomotion; kod ditulis sendiri.
- **Perubahan:** `src/world/madinah/pijak.ts`. Tapak yang sudah rehat dikunci di tanah; paha dan betis dikira semula supaya buku lali kekal di situ. Jika badan pergi lebih 15 cm, tapak itu melangkah sekali, satu kaki pada satu masa. Dimatikan ketika menunggang dan di rak kasut. Tidak menyentuh perlanggaran.
- **Bukti A/B** (gelincir cm, median / terburuk):

| Babak | A (live) | B |
|---|---|---|
| jalan | 0.2 / 0.4 | 0.2 / 0.3 |
| lari | 0.5 / 0.7 | 0.2 / 0.3 |
| rapat dinding | 38.5 / 40.6 | 0.2 / 0.2 |
| rapat dinding, lari | 36.2 / 36.2 | 0.2 / 0.3 |
| naik bukit | 15.1 / 17.4 | 0.5 / 0.7 |
| naik bukit, lari | 11.8 / 14.1 | 0.4 / 0.5 |
| turun bukit | 4.8 / 8.0 | 0.2 / 0.4 |
| berhenti dan mula | 10.5 / 58.3 | 0.2 / 5.1 |
| selekoh | 0.5 / 24.7 | 0.5 / 7.7 |
| selekoh, lari | 3.7 / 16.8 | 0.5 / 3.2 |

- **Watak lain, berhenti:** Idris 0.2 / 1.3. Umar 11.9 / 44.8 tanpa pegangan, 0.2 / 3.9 dengan pegangan; tetapi dalam tiga ulangan lain dua daripadanya ada satu langkah mula yang jauh (26.7 dan 17.7). Asiah tidak diukur: jubahnya sampai ke tanah dan modelnya tiada kasut, jadi pegangan dimatikan untuknya.
- **Percubaan yang gagal:** (1) mengunci tapak yang masih meluncur turun menjadikan gelincir lebih teruk; ia mesti rehat dahulu. (2) Sentakan 13.5 cm pada bingkai pertama berjalan datang daripada berat langkah yang melompat 0 → 0.4, bukan daripada IK.
- **Kesilapan ukuran:** ukuran pertama tiga watak lain ialah Hamzah tiga kali, kerana `&watak=` belum wujud. Tiga nombor yang sama tepat ialah tandanya. Alat kini mencetak model dan skala yang diukur.
- **Had:** belum diuji pada tangga rumah C secara berangka. Sentakan sedikit naik semasa selekoh (5.4 → 6.3 cm).
- **Ulang:** `NODE_PATH=$(npm root -g) node tools/gerak/jejak.cjs <port>`; banding dengan `'&tanpa-pijak'`, watak lain `'&watak=umar'`. `RINCI=1` menunjukkan bingkai setiap gelincir. Ujian: `tests/pijak.test.ts`.

### R-007 · Penjual menyambut pelanggan

- **Simptom:** Imran memeluk tangan selama-lamanya walaupun pemain berdiri di depan kaunternya.
- **Perubahan:** `src/world/madinah/layan.ts`. Pelanggan yang berdiri dekat dan perlahan di sebelah kaunter disambut: bercakap 2–4 s, menunggu 3–6 s, kemudian kembali bekerja dan berehat ±25 s. Hanya penjual yang paling dekat. Senyap ketika azan atau permainan berhenti seketika. Dalam Bab 1 hanya peniaga yang menjual bertindak balas.
- **Bukti:** `tests/layan.test.ts`; rakaman dekat dalam permainan (Fold → Talk → Idle).
- **Had:** Salim (kedai kurma) ialah model tanpa rangka gerak, jadi ia belum menyambut. Tiada suara baharu.

### R-008 · Pasar nampak seperti plastik dari dekat

- **Simptom:** kaunter, bakul, tempayan dan botol berwarna rata, tempayan bersegi.
- **Kaedah:** bentuk pemilik tidak diubah. `tools/pasar/bahan.mjs` mengenal 3,458 keping ikut warna dan saiz, kemudian menulis jenis bahan, arah serat dan teduhan pada setiap bucu. `tools/pasar/tekstur.py` membuat empat lapisan (kayu, tenunan, anyaman, tanah liat). Shader dalam `bahanPasar.ts` memilih lapisan. Tiada lukisan (draw call) tambahan.
- **Semakan:** alat itu menolak fail jika kedudukan, UV, segi tiga atau atribut lain berubah ("SAMA").
- **Percubaan yang gagal:** teduhan pertama terlalu gelap (pemilik tidak suka tempat suram) dan botol minyak wangi mendapat gelang seperti kayu; teduhan dilembutkan dan botol diberi bahan berkilat sendiri.
- **Kos:** model 1.26 → 1.84 MB, tekstur +0.18 MB. Masa sebingkai pada Rendah tidak berubah (376 → 370 ms di mesin ujian).
- **Ulang:** `tests/pasar.test.ts`; arahan dalam `public/models/pasar/SUMBER.md`.

### R-009 · Pasar gelap pada waktu malam walaupun pelita menyala

- **Simptom:** 14 pelita kedai bercahaya, tetapi kaunter, barang dan muka penjual di bawahnya hitam.
- **Punca:** pelita itu hanya kaca bercahaya. Lampu sebenar dihadkan kepada satu (Rendah) atau empat (Tinggi).
- **Perubahan:** cahaya 14 pelita dibakar pada bucu model (dengan bayang), dan dinyalakan ikut waktu. Orang di pasar menerimanya melalui `lampsAt`.
- **Percubaan yang gagal:** (1) lampu sebenar di setiap kedai: pada telefon hanya satu lampu ada, jadi muka Imran kekal gelap. (2) Warna api yang asal terlalu oren; botol biru menjadi hijau. Warnanya dilembutkan.
- **Kos:** tiada lampu tambahan; satu atribut kecil setiap orang.

### R-010 · Imran tanpa kening pada telefon

- **Simptom:** pada mutu Rendah semua orang memakai bentuk sederhana (9 ribu segi tiga). Pada bentuk itu kening hilang dan mata nampak pecah, walaupun dari jarak 2 m.
- **Perubahan:** pada Rendah, seorang sahaja, iaitu yang paling dekat dengan kamera (6.5 m), memakai bentuk halus. Dia dilepaskan pada 7.5 m supaya bentuk tidak bertukar-tukar.
- **Kos:** +39 ribu segi tiga, paling banyak seorang. Masa sebingkai di kedai minyak wangi 302 → 282 ms (dalam hingar ukuran).
- **Langkah seterusnya:** kening pada bentuk sederhana itu sendiri, supaya orang kedua dan ketiga juga nampak elok.

### R-011 · Masjid bertukar bentuk di depan mata

- **Tarikh / commit asas:** 28 Dis 2026, atas `53d7893`.
- **Simptom:** Quba' dan tujuh masjid lain ialah kotak putih tanpa tingkap dari jauh, dan bertukar menjadi masjid penuh pada 140 m. Bukit Pemanah, Baqi', Salman, Khandaq dan bangunan wuduk langsung tiada dari jauh, lalu muncul tiba-tiba.
- **Punca:** fail `-jauh` daripada pek hanya 120 hingga 3,132 segi tiga. Lima tempat lain tiada fail jauh.
- **Perubahan:** `tools/madinah/jauh.mjs` membuat bentuk jauh daripada model penuh itu sendiri. Ia membuang bahagian yang tidak nampak dari luar (16 arah sinar bagi setiap segi tiga), membuang barang kecil, meringkaskan bentuk pada ralat 20 cm (kira-kira satu piksel pada 140 m), dan menyimpan warna bahan pada bucu. Setiap tempat menjadi satu lukisan.
- **Bukti A/B (Quba', kamera sama pada 141 m, beza bentuk jauh dengan model penuh):** purata beza warna 7.0 → 2.7 daripada 255; piksel yang jelas berbeza 7.3% → 3.0%. Nilai ini termasuk khemah berdekatan yang turut bertukar.
- **Kos:** 13 fail, 1.33 MB (dahulu 8 fail, 0.76 MB). Masa sebingkai mutu Rendah sama: 367 → 365 ms di tepi Quba', 153 → 151 ms di barat kota (mesin tanpa kad grafik, hanya untuk perbandingan). Lukisan 490 → 487 dan 180 → 166.
- **Percubaan yang diundur:** ralat 40 cm untuk Baqi' menghapuskan semua batu nisan. Kini 25 cm.
- **Batasan:** batu nisan Baqi' masih lebih jarang dari jauh, dan bukit Pemanah sedikit lebih cerah dari jauh. Belum diuji pada telefon sebenar.
- **Cara ulang:** `GT=<folder> node tools/madinah/jauh.mjs quba <folder keluar>`; ujian `tests/jauh.test.ts`.

### R-012 · Satu fail gagal, seluruh permainan menjadi skrin kosong

- **Tarikh / commit asas:** 28 Dis 2026; dijumpai semasa QA, ada juga dalam `53d7893` yang hidup.
- **Simptom:** apabila satu fail 3D Madinah gagal dimuat turun (internet lemah), seluruh halaman menjadi biru kosong tanpa mesej. Ia boleh berlaku di tengah permainan, contohnya ketika berjalan ke arah Quba'.
- **Punca:** ralat pemuat tidak ditangkap di Madinah (enam kota lain sudah dilindungi), dan pemuat mengingati kegagalan itu selama-lamanya.
- **Perubahan:** (1) fail dan gambar diminta sekali lagi selepas 0.8 s, kemudian selepas 2.5 s, kecuali fail memang tiada (404); (2) masjid, gunung dan kesan cahaya yang gagal tidak menjatuhkan dunia, dan diminta semula setiap 15 s; (3) jika kota atau watak sendiri gagal, pemain nampak mesej dengan butang "Cuba lagi" dan "Peta".
- **Bukti:** `node tools/uji/rangkaian.cjs <port> <folder>` (empat keadaan: gagal seketika, gagal terus, gagal ketika berjalan, gambar gagal), `tests/cubaLagi.test.ts`.
- **Batasan:** diuji dengan menyekat fail dalam pelayar, bukan dengan rangkaian telefon sebenar.

### R-013 · Kos bahan pasar dan orang terdekat

- **Tarikh, commit diuji:** 28 Dis 2026, lama `53d7893`, baharu `bdb445a` dan pembetulan selepasnya. Mutu Rendah, siang, mesin tanpa kad grafik.
- **Simptom:** sepanjang laluan ujian, binaan baharu lebih berat: median +8%, dan +14% di lorong pasar ketika berdiri.
- **Cara mencari punca:** matikan satu bahagian pada satu masa (dunia, bentuk jauh, bahan). Kod permainan: tiada kos yang terukur. Bentuk jauh masjid: 0 hingga 3%. Bakinya bahan pasar.
- **Punca:** satu shader memilih antara dinding dan barang dengan `if`. Kad grafik mengira titik secara berkumpulan, jadi di sempadan kedua-dua cabang dikira. Bacaan gambar dalam cabang juga perlu `textureGrad` yang mahal.
- **Perubahan:** `wallsAndThings` dalam `bahanPasar.ts` melukis dinding dan barang berasingan, setiap satu dengan shader sendiri (+1 panggilan lukis). Orang yang dilukis dengan bentuk paling halus mesti berada di depan kamera (`Ramai.tsx`).
- **Bukti rupa:** beza purata 1.4 hingga 1.6/255 antara sebelum dan selepas pembetulan (kamera dan orang bergerak sedikit).

| Ukuran | Lama | Baharu |
|---|---|---|
| Berdiri, jumlah 7 titik (`punca`, nilai terbaik) | 1792 ms | 1768 ms |
| Berselang-seli, purata bingkai kedua dan ketiga | 237 ms | 248 ms (+4.6%) |
| Berselang-seli, bingkai pertama selepas berpindah | 245 ms | 252 ms (+3%) |
| Lorong pasar sahaja, berselang-seli | 243 ms | 261 ms (+7%) |
| `laluan.cjs jalan`, median dua pusingan | 468 / 459 ms | 503 / 503 ms (+8.5%) |
| `laluan.cjs jalan`, p95 dua pusingan | 629 / 618 ms | 648 / 681 ms (+6.6%) |

- **Penilaian jujur:** ada kos, antara 3 dan 8.5% mengikut cara mengukur, dan ia tertumpu di lorong pasar. `laluan.cjs` melebihi had percubaan 5%; ukuran berselang-seli berada di bawahnya. Kesan sebenar pada telefon **belum diuji**.
- **Keputusan:** kekal, kerana bahan pasar ialah peningkatan rupa terbesar dalam fasa ini. Jika telefon sebenar terasa berat di pasar, langkah pertama: pada mutu Rendah, buang `slow`, `open` dan `foot` dalam `SURFACE`.
- **Pelajaran:** ukur dua binaan berselang-seli, bukan satu demi satu. Satu pusingan yang bertindih dengan kerja lain hampir membuat saya salah menilai.
- **Ulang:** `node tools/uji/selang.cjs <port lama> <port baharu>`.

### Status terbitan R-004 hingga R-013

- **Commit di `main`:** `1364e7c`, 28 Dis 2026. Robot "Terbit ke Firebase" hijau.
- **Disahkan live sebagai pelawat:** 15 fail baharu (pasar, bahan, 13 bentuk jauh) dan `hamzah-v1.glb` sama bait demi bait; 93 daripada 94 fail kod sama dengan binaan yang diuji. Satu yang berbeza ialah kod azan: komputer kerja ada rakaman yang tidak diterbitkan, laman hidup tiada. Muka depan dibuka tanpa ralat.
- **Belum disahkan live:** bermain di dalam dunia, kerana ia memerlukan akaun atau tetamu. **Belum diuji:** telefon dan laptop sebenar.
