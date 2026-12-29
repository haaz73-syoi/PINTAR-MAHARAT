# Istilah game development RAWI

Indeks semua istilah dalam master prompt pemilik (28 Dis 2026): 92 istilah asas (Lampiran A) dan 56 kumpulan istilah lanjutan (Lampiran B). Cari dengan nama Inggeris, kerana itulah yang dipakai dalam kod. Bila pemilik minta "istilah", jawab daripada fail ini tanpa mengubah kod.

✅ dipakai dalam game · 🟡 sebahagian atau belum siap · 📖 rujukan sahaja · ⛔ tidak sesuai untuk RAWI

Sesuatu ciri **tidak** dibina hanya kerana namanya ada di sini. Eksperimen dan hasilnya ada dalam [REALISME.md](REALISME.md).

## Istilah asas

### Dunia

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Open world** | dunia luas bebas diteroka | Tidak dipilih: tujuh kota dimuat berasingan | - | Mahal untuk telefon | - | ⛔ |
| **Open-zone** | kota berasingan, bebas di dalamnya | Madinah dan enam kota lain | `src/world/kota/masuk.ts` | Bila satu dunia terlalu berat | `tools/uji/peta-tujuh.cjs` | ✅ |
| **Sandbox** | pemain cipta cara bermain sendiri | RAWI ada misi dan turutan bab | - | Senang hilang tujuan belajar | - | 📖 |
| **Third-person** | kamera di luar watak | Kamera belakang, ±6.8 m | `src/world/madinah/Player.tsx` | Kamera mesti elak dinding | filem laluan sebenar | ✅ |
| **First-person** | dari mata watak | Tidak dipakai; watak dan pakaian perlu nampak | - | - | - | 📖 |
| **Hub** | pusat ulang-alik | Tapak Kafilah dengan papan perjalanan | `src/world/misi/Papan.tsx` | Mesti dekat titik muncul | `tests/misi.perjalanan.test.ts` | ✅ |
| **Zone** | kawasan bernama | Pasar, kebun, karavan pada HUD | `src/world/madinah/layout.ts` | - | `tests/tapakV2.test.ts` | ✅ |
| **POI** | lokasi menarik | 48 tempat bersejarah | `src/world/misi/sejarah.ts` | Fakta mesti ada sumber | `tests/misi.test.ts` | ✅ |
| **Landmark** | tanda visual arah | Kubah hijau, menara, Quba' | `src/world/madinah/tapakV2.ts` | Siluet jauh mesti murah | `tests/tapakV2.test.ts` | ✅ |
| **Spawn/checkpoint** | titik muncul atau sambung | Pemain muncul di Tapak Kafilah | `src/world/madinah/layout.ts` | Mesti kosong daripada benda pepejal | `tools/uji/peta-tujuh.cjs` | ✅ |
| **Waypoint/map marker** | pin arah | Tanda tugasan pada peta mini | `src/ui/world/Minimap.tsx` | Jangan pandu menembusi dinding | `tests/laluan.test.ts` | ✅ |
| **Fast travel** | pindah segera | Satu tekan di peta tujuh kota | `src/ui/peta/masuk.ts` | Jangan muat dua kali | `tools/uji/peta-fungsi.cjs` | ✅ |
| **Exterior/interior** | luar dan dalam | Rumah A/B/C dan masjid | `src/world/madinah/interiors.ts` | Lampu dalaman mahal | `tests/pepejal.test.ts` | ✅ |
| **Enterable** | boleh masuk | Rumah berpintu, masjid, khemah | `src/world/madinah/doors.ts` | Perlu kotak perlanggaran sendiri | `tests/pepejal.test.ts` | ✅ |
| **Seamless** | tiada jeda muat ketara | Masuk rumah tanpa skrin muat; antara kota masih ada | `src/world/madinah/MadinahWorld.tsx` | Sentakan jika aset datang lewat | `tools/uji/laju.cjs` | 🟡 |
| **World streaming** | muat dan lepas bahagian dunia ikut keperluan | Setiap kota dimuat bila dibuka; dalam kota, model penuh tempat jauh datang kemudian | `src/world/Sedia.tsx` | Aset lewat tidak boleh timbul mengejut | `tests/ringan.test.ts` | 🟡 |

### Ruang

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Level design** | reka laluan dan aktiviti | Karavan → pasar → masjid | `docs/PELAN.md` | - | main dari awal | ✅ |
| **Layout** | susun atur | Peta Madinah sebagai data | `src/world/madinah/layout.ts` | Ubah data, bukan model | `tests/laluan.test.ts` | ✅ |
| **Blockout/greybox** | binaan awal kasar | Rangka Madinah 14 Dis | `docs/PELAN.md` | Semak skala sebelum perincian | tangkapan skrin | ✅ |
| **Collider** | bentuk penghalang | Kotak dan bulatan dinding, pokok, orang | `src/world/madinah/collide.ts` | Benda baharu wajib ada kotak | `tools/uji/imbas-pepejal.cjs` | ✅ |
| **Trigger zone** | ruang yang mengaktifkan tindakan | Dekat pintu keluar arahan Buka | `src/world/madinah/doors.ts` | Jangan bertindih dengan pencetus lain | jalan ke pintu dan keluar | ✅ |
| **Navmesh** | permukaan yang NPC boleh lalui | Diganti graf lorong yang lebih ringan | `src/world/madinah/ramai.ts` | Navmesh penuh berlebihan untuk 60 orang | `tests/ramai.test.ts` | 🟡 |
| **Pathfinding** | mencari laluan | Orang ramai ikut nod lorong | `src/world/madinah/ramai.ts` | Kira sekali semasa bina | `tests/ramai.test.ts` | ✅ |
| **Clipping** | model saling menembusi | Kaki menembusi jubah semasa lari | `src/world/madinah/robe.ts` | Ukur, jangan agak | `tools/gerak/tembus.py` | ✅ |
| **Occlusion** | pandangan terlindung | Pemain di belakang dinding | `src/world/madinah/Player.tsx` | Lihat juga occlusion handling | filem dalam lorong | ✅ |
| **Interaction range** | jarak boleh interaksi | Cakap dengan guru bila dekat | `src/world/misi/tanda.ts` | Terlalu jauh terasa palsu | `tests/misi.perjalanan.test.ts` | ✅ |
| **Hitbox** | kawasan logik sentuhan | Butang HUD dan peta; tiada pertarungan | `src/app/jari.ts` | Tapak jari ≥ 38 px | `tools/uji/peta-sentuh.cjs` | ✅ |

### Watak

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Player character** | watak dikawal pemain | Hamzah, Idris, Umar, Asiah | `src/world/madinah/characters.ts` | Identiti tidak boleh ditukar | `tests/klip.test.ts` | ✅ |
| **NPC** | watak dikawal permainan | Imran, Nabil, Sulaiman, wanita kota | `src/world/madinah/Ramai.tsx` | Lukis bersama supaya murah | `tests/ramai.test.ts` | ✅ |
| **Quest giver** | pemberi tugas | Tuan rumah, penjaga manuskrip | `src/world/misi/orang.ts` | - | `tests/misi.test.ts` | ✅ |
| **Vendor** | peniaga | Imran di kaunter pasar | `src/world/madinah/ramai.ts` | Bunyi jual mesti dari kaunter sama | lihat dan dengar di kaunter | ✅ |
| **Routine** | jadual NPC | Orang berjalan, berhenti, buat kerja | `src/world/madinah/ramai.ts` | Jadual ikut waktu solat belum ada | `tests/ramai.test.ts` | 🟡 |
| **Dialogue tree** | pilihan dialog bercabang | Dialog Bab 1 dan petunjuk misi | `src/ui/world/misi/Panel.tsx` | Kandungan milik pemilik | `tests/misi.perjalanan.test.ts` | ✅ |
| **Prompt** | arahan interaksi | "E Cakap", "E Buka" | `src/ui/world/MisiHud.tsx` | Satu arahan pada satu masa | dekati dan jauhi | ✅ |
| **Mount/dismount** | naik/turun tunggangan | Kuda, unta, Barq | `src/world/madinah/mounts.ts` | Tiada tunggangan dalam masjid | `tests/tambat.test.ts` | ✅ |

### Skrin

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **UI** | semua paparan dan kawalan | Menu, HUD, panel | `src/ui/kit/kit.css` | Tiga bahasa, RTL | enam saiz landskap | ✅ |
| **HUD** | paparan semasa main | Kompas, tenaga, peta mini | `src/ui/world/Hud.tsx` | Jangan tutup watak | enam saiz landskap | ✅ |
| **UX** | mudah atau susah digunakan | Satu tekan terus masuk kota | `src/ui/peta/PetaKota.tsx` | - | main dengan orang baharu | ✅ |
| **Minimap/world map** | peta kecil/besar | Peta mini, peta M, peta tujuh kota | `src/ui/world/Minimap.tsx` | Utara mesti konsisten | `tests/peta.test.ts` | ✅ |
| **Tracker** | objektif aktif | Kad misi di kiri HUD | `src/ui/world/MisiHud.tsx` | Satu objektif sahaja | `tests/misi.perjalanan.test.ts` | ✅ |
| **Quest log** | rekod misi | Jurnal misi | `src/ui/world/misi/Panel.tsx` | - | `tests/misi.simpanan.test.ts` | ✅ |
| **Timeline** | langkah ikut urutan | Garis Masa Bab 1 | `src/world/madinah/bab1/plan.ts` | - | `tests/bab1.state.test.ts` | ✅ |
| **Tooltip/toast** | penerangan atau notis cepat | "Kuda sudah diikat" | `src/ui/world/WorldScreen.tsx` | Hilang sendiri; jangan beratur panjang | lihat semasa main | ✅ |
| **Diegetic UI** | maklumat dalam dunia sendiri | Papan kedai, papan perjalanan | `src/world/misi/Papan.tsx` | Mesti terbaca dari dekat | tangkapan skrin tiga bahasa | ✅ |

### Misi

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Main/side quest** | misi utama/sampingan | 21 misi kota; kerja angkut air | `src/world/misi/kandungan/madinah.ts` | - | `tests/misi.test.ts` | ✅ |
| **Chain** | siri misi | Tiga misi setiap kota | `src/world/misi/keadaan.ts` | - | `tests/misi.perjalanan.test.ts` | ✅ |
| **State** | status | Langkah misi yang sudah siap | `src/world/misi/keadaan.ts` | Simpan yang perlu sahaja | `tests/misi.simpanan.test.ts` | ✅ |
| **Prerequisite/unlock** | syarat/buka | Kufah terbuka selepas tiga misi Madinah | `src/world/misi/keadaan.ts` | Terangkan syarat kepada pemain | `tests/peta.test.ts` | ✅ |
| **Gating** | sekat sampai syarat cukup | Kota bermangga; tetamu Madinah sahaja | `src/world/misi/store.ts` | Jangan sekat tanpa sebab | `tools/uji/peta-fungsi.cjs` | ✅ |
| **Core loop** | aktiviti berulang | Tanya → banding petunjuk → sahkan → catat | `src/world/misi/alir.ts` | - | `tests/misi.perjalanan.test.ts` | ✅ |
| **Tutorial/onboarding** | ajar mula main | Petua kawalan 9 saat; tugasan pertama | `src/ui/world/WorldScreen.tsx` | Pendek | pemain baharu tanpa bantuan (belum) | 🟡 |
| **Environmental storytelling** | tempat bercerita | Kaunter manuskrip, khemah berpenghuni | `src/world/madinah/AsetMadinah.tsx` | Jangan reka fakta | semakan pemilik | ✅ |
| **Lore/codex** | latar/rujukan | 48 kad sejarah dan daftar bukti | `src/world/misi/bukti.ts` | Kitab, jilid, halaman | `tests/misi.test.ts` | ✅ |

### Ekonomi

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Inventory** | barang dimiliki | Beg, kitab, pena | `src/world/madinah/bab1/state.ts` | - | `tests/bab1.state.test.ts` | ✅ |
| **Equipment/slot** | barang dipakai/ruangnya | Kasut di rak masjid | `src/world/madinah/shoes.ts` | - | letak dan ambil di Masjid Nabawi | 🟡 |
| **Cosmetic** | rupa sahaja | Pakaian ganjaran dirancang | `docs/cerita/watak.md` | Aurat sentiasa terjaga | - | 📖 |
| **Key item** | barang penting | Kitab dan pena untuk mencatat | `src/world/madinah/bab1/state.ts` | Jangan boleh hilang | `tests/bab1.state.test.ts` | ✅ |
| **Consumable** | habis digunakan | Dakwat, 5 caj | `src/world/madinah/bab1/state.ts` | Bacaan semula tidak guna caj | `tests/bab1.state.test.ts` | ✅ |
| **Pickup/loot/reward** | kutip/jumpaan/ganjaran | Upah angkut air | `src/world/madinah/bab1/state.ts` | Tidak boleh dituntut dua kali | `tests/bab1.state.test.ts` | ✅ |
| **Currency** | duit game | Dinar | `src/world/madinah/bab1/state.ts` | Nilai imbangan, bukan sejarah | `tests/bab1.state.test.ts` | ✅ |
| **Source/sink** | duit masuk/keluar | Upah masuk; sewa dan alat tulis keluar | `src/world/madinah/bab1/state.ts` | Baki tidak boleh negatif | `tests/bab1.state.test.ts` | ✅ |
| **Restock** | isi semula | Isi dakwat 1 dinar | `src/world/madinah/bab1/state.ts` | - | `tests/bab1.state.test.ts` | ✅ |
| **Stamina/health** | tenaga/keadaan hidup | Tenaga untuk lari; tiada nyawa | `src/world/madinah/Player.tsx` | Jangan halang belajar | `tests/bab1.state.test.ts` | ✅ |
| **Balance** | imbangan | Harga lawan upah | `src/world/madinah/bab1/state.ts` | - | main dari 0 dinar | ✅ |
| **Grind** | mengulang berkali-kali | Dielak: satu kerja cukup untuk mula | `src/world/madinah/bab1/state.ts` | - | main dari 0 dinar | 📖 |
| **Softlock** | tersekat walau game berjalan | Pemulihan bekas air selepas muat semula | `src/world/madinah/bab1/state.ts` | Uji 0 dinar, 0 tenaga | `tests/bab1.state.test.ts` | ✅ |
| **Progression** | kemajuan | Madinah → tujuh kota | `src/world/misi/keadaan.ts` | - | `tests/misi.perjalanan.test.ts` | ✅ |
| **Save/persistence** | data kekal | Firestore ikut watak | `src/world/misi/store.ts` | Jangan tulis setiap bingkai | `tests/misi.simpanan.test.ts` | ✅ |

### 3D

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Asset** | bahan game | GLB, WebP, MP3 | `public/models/pasar/SUMBER.md` | Catat sumber dan lesen | semakan SUMBER.md | ✅ |
| **Prop** | objek dunia | Tempayan, bangku, rak kasut | `src/world/madinah/AsetMadinah.tsx` | Perlu kotak jika pepejal | `tools/uji/imbas-pepejal.cjs` | ✅ |
| **Mesh** | bentuk | Badan, dinding, jubah | `src/world/ringan.ts` | Kira segi tiga | `window.__rawiGl()` | ✅ |
| **Topology** | susunan geometri | Gelung mata dan siku yang boleh lentur | `tools/realisme/README.md` | Buruk = kulit terlipat | lentur di Blender | ✅ |
| **Material/texture/UV** | sifat permukaan/imej/pemetaan | Plaster, pasir, kain | `src/world/madinah/materials.ts` | Memori tekstur | dekat 1–3 m, siang dan malam | ✅ |
| **Pivot/origin** | titik rujukan | Tapak watak dan pokok pada tanah | `src/world/madinah/Kurma.tsx` | Salah = terapung | gambar sisi | ✅ |
| **Rig/skinning** | rangka/cara kulit ikut tulang | 39 tulang pemain, 31 tulang warga | `src/world/madinah/riderPose.ts` | Berat buruk = patah | `tools/realisme/semak.mjs` | ✅ |
| **Animation clip/state** | klip/status animasi | Idle, Walk, Jog, Run | `src/world/madinah/Player.tsx` | Panjang gelung = jarak dalam kod | `tests/klip.test.ts` | ✅ |
| **Modular kit/prefab** | modul guna semula | Dinding rumah, papan kedai | `src/world/madinah/kit.ts` | - | `tests/ringan.test.ts` | ✅ |
| **.blend** | fail kerja Blender | Fail pemilik; tidak diubah | `tools/blender` | Besar; jangan masuk repo | sha256 | ✅ |
| **.glb** | eksport model | Watak, kota, haiwan | `public/models/watak/SUMBER.md` | Uji semula selepas mampat | `tests/klip.test.ts` | ✅ |
| **LOD** | versi model ikut jarak | L0/L1/L2 orang ramai; telefon: L0 untuk seorang yang paling dekat; versi jauh benda berat; masjid Madinah dari jauh | `src/world/jauh.tsx`, `tools/madinah/jauh.mjs` | Pertukaran mesti tidak nampak | `tests/ringan.test.ts`, `tests/jauh.test.ts` | ✅ |
| **Culling** | tidak lukis yang tidak perlu | Petak kota, orang di luar pandangan | `src/world/madinah/Ramai.tsx` | Bayang boleh hilang | pusing kamera 360° | ✅ |

### Produksi

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Event** | peristiwa pencetus logik | Selesai misi → simpan → kota terbuka | `src/world/misi/store.ts` | - | `tests/misi.simpanan.test.ts` | ✅ |
| **State machine** | peraturan perubahan keadaan | Kerja air: tiada → penuh → dibayar | `src/world/madinah/bab1/state.ts` | - | `tests/bab1.state.test.ts` | ✅ |
| **FPS/frame time** | bingkai sesaat/masa satu bingkai | Sasaran 33.3 ms telefon | `tools/uji/laju.cjs` | Purata menyorok sentakan; guna p95 | `tools/uji/laju.cjs` | ✅ |
| **Prototype** | uji idea | Peta HTML pemilik sebelum masuk game | `src/ui/peta/PetaKota.tsx` | - | tindihan 50% | ✅ |
| **Vertical slice** | satu bahagian kecil lengkap | Bab 1 Madinah | `src/world/madinah/bab1/plan.ts` | - | `tests/bab1.state.test.ts` | ✅ |
| **MVP** | versi minimum bermanfaat | Madinah penuh dahulu | `docs/PELAN.md` | - | - | ✅ |
| **Playtest** | tengok orang main | Belum dibuat dengan murid | `docs/GATES.md` | Perlu peranti sebenar | menunggu pemilik | 🟡 |
| **QA** | jaminan kualiti | GATE 0–6 | `docs/GATES.md` | - | semua npm run test:* | ✅ |
| **Regression** | fungsi lama rosak selepas ubah | Dua jari dikira tap selepas peta baharu | `src/app/jari.ts` | Uji laluan lama juga | `tools/uji/peta-sentuh.cjs` | ✅ |
| **Build** | versi yang boleh dijalankan | npm run build | `package.json` | - | `npm run build` | ✅ |
| **Deploy** | menerbitkan versi | Push ke main → Firebase | `.github/workflows/deploy.yml` | Terus dilihat pemain | laman hidup | ✅ |

## Istilah lanjutan

### Peta, navigasi dan skrin

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **World map / City selection** | peta besar untuk memilih kota | Peta tujuh kota | `src/ui/peta/PetaKota.tsx` | 858 KB gambar (390 KB telefon) | `tests/peta.test.ts` | ✅ |
| **Georeferencing / Map projection** | padankan koordinat bumi dengan peta rata | unjur(lon, lat), equirectangular | `src/ui/peta/bandar.ts` | Beza zaman mesti dinyatakan | `tests/peta.test.ts` | ✅ |
| **3D landmark / Diorama** | replika kecil berisipadu | Miniatur masjid: gambar berisipadu, bukan model masa nyata | `src/ui/peta/PetaKota.tsx` | Tujuh model 3D lebih berat, rupa lari daripada rujukan | tindihan 50% | 🟡 |
| **Hit testing / Raycasting** | uji sasaran di bawah jari | Butang peta; barang di meja 3D | `src/world/misi/meja/Main.tsx` | - | `tools/uji/peta-sentuh.cjs` | ✅ |
| **Hit area / Focus / Hover** | kawasan tekan, sasaran kekunci, sorotan | Tapak tekan lebih besar daripada rupa | `src/ui/peta/PetaKota.css` | Sorotan tidak boleh masuk kota | `tools/uji/peta-fungsi.cjs` | ✅ |
| **Scene transition / Camera easing** | pertukaran dunia/kamera beransur | Peta mendekat 0.7 s, tabir "Menuju ke" | `src/ui/peta/masuk.ts` | Pudar sahaja jika gerakan dikurangkan | filem satu tekan | ✅ |
| **Preload / Lazy loading / Fallback** | muat awal/bila perlu/sandaran | Dunia diambil semasa peta dilihat; cuba lagi jika gagal | `src/world/pulih.ts`, `cubaLagi.ts`, `jaga.tsx` | Kegagalan mesti boleh dipulihkan, tiada skrin kosong | `tools/uji/peta-fungsi.cjs`, `rangkaian.cjs` | ✅ |
| **Collision detection / Collision response** | kesan pertembungan/cara bergerak selepasnya | Gelongsor di dinding | `src/world/madinah/badan.ts` | Semua pergerakan melalui fail ini | `tests/pepejal.test.ts` | ✅ |
| **Camera collision / Occlusion handling** | kamera tidak menembusi dinding | Kamera mendekat di lorong sempit | `src/world/madinah/Player.tsx` | - | filem dalam rumah | ✅ |

### Animasi, wajah dan AI

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Procedural locomotion / Gait cycle** | gerak ikut keadaan/kitaran langkah | Adunan jalan, jog, lari ikut laju | `src/world/madinah/luwes.ts` | - | `tests/luwes.test.ts` | ✅ |
| **Foot placement / Foot contact detection** | sasaran tapak/masa mencecah tanah | Tapak yang sudah rehat dikenal ikut tinggi dan laju | `src/world/madinah/pijak.ts` | Jangan kunci tapak yang masih meluncur turun | `tools/gerak/jejak.cjs` | ✅ |
| **Foot IK / Two-Bone IK** | kira paha dan betis supaya tapak kena | Paha dan betis pemain dikira semula apabila tapak dikunci | `src/world/madinah/pijak.ts` | Lutut boleh tersentap; hadkan jarak | `tests/pijak.test.ts` | ✅ |
| **Foot locking / Foot sliding** | kekalkan pijakan/kaki meluncur | Langkah ikut jarak sebenar, kemudian tapak dikunci | `src/world/madinah/luwes.ts`, `pijak.ts` | Baiki punca dahulu, IK kemudian | `tools/gerak/jejak.cjs` | ✅ |
| **Pelvis height adjustment / Body weight transfer** | pelarasan pinggul/pindah berat | Dalam klip jalan | `tools/blender/gerak/langkah.py` | - | filem 0.25× | ✅ |
| **Heel-to-toe motion / Toe clearance** | gulung tumit ke hujung/ruang jari | Dalam klip jalan | `tools/blender/gerak/langkah.py` | Tiada tulang jari kaki | filem sisi 0.25× | ✅ |
| **Stride warping / Phase synchronization** | panjang langkah/fasa sepadan | gaitAt: tiga klip satu fasa | `src/world/madinah/luwes.ts` | - | `tests/luwes.test.ts` | ✅ |
| **Turn anticipation / Turn in place / Pivot** | bersedia belok/pusing setempat | Kepala menoleh dahulu, footTurn | `src/world/madinah/luwes.ts` | Kaki mesti melangkah semasa pusing | `tests/luwes.test.ts` | ✅ |
| **Animation blending / Crossfade / Inertialization** | campur dan redakan pertukaran gerak | Berat klip; orang ramai | `src/world/madinah/Ramai.tsx` | Sentap jika tukar serta-merta | filem pertukaran klip | 🟡 |
| **Motion matching / Root motion** | pilih pose ikut trajektori/gerakan akar | Tidak sesuai: perlu pangkalan data gerakan besar | - | Memori dan data berlesen | - | ⛔ |
| **Weight painting / Retargeting / MoCap** | pengaruh tulang/pindah gerak/tangkapan | Klip dipindah antara empat watak | `tools/blender/gerak` | MoCap menunggu rakaman dewasa yang setuju | `tests/klip.test.ts` | 🟡 |
| **Cloth simulation / Secondary motion** | kain bertindak balas/gerak susulan | Jubah dan ekor kuda dalam shader | `src/world/madinah/robe.ts` | Simulasi penuh terlalu mahal | `tools/gerak/tembus.py` | ✅ |
| **Facial rigging / Shape keys / Blendshapes / Morph targets** | kawal ekspresi muka | Tiada morph target dalam mana-mana model | `tools/realisme/README.md` | Perlu topologi kelopak | lihat dekat 0.25× | 🟡 |
| **Eye blinking / Eye saccades / Eye contact** | kelip/lirikan/pandangan mata | Dalam fasa muka | `docs/REALISME.md` | Masa berbeza setiap orang | lihat dekat | 🟡 |
| **Head tracking / Look-at / Micro expressions** | arah kepala/ekspresi kecil | Kepala pemain menoleh ke arah tuju | `src/world/madinah/luwes.ts` | Jangan gandakan gerak kepala | `tests/luwes.test.ts` | 🟡 |
| **Lip sync / Listening animation** | bibir ikut suara/respons mendengar | Tiada suara dialog, jadi tiada lip sync | - | Suara mesti rakaman manusia | - | ⛔ |
| **Idle variation / Daily routine / NPC audio synchronization** | variasi rehat/rutin/bunyi sepadan | Seruan penjual dari pasar | `src/world/madinah/bunyi.ts` | Hormati azan, jeda, senyap | dengar di kaunter | 🟡 |
| **Behavior tree / Goal-driven AI** | pilih tindakan ikut syarat/matlamat | Peraturan mudah sudah cukup | `src/world/madinah/ramai.ts` | Yuka ialah rujukan sahaja | `tests/ramai.test.ts` | 📖 |
| **Steering behaviors / Arrive / Wander** | arah, perlahan bila tiba, jalan bebas | Orang ramai | `src/world/madinah/ramai.ts` | - | `tests/ramai.test.ts` | ✅ |
| **Path following / Obstacle avoidance** | ikut laluan sambil mengelak | Orang memberi laluan kepada pemain | `src/world/madinah/ramai.ts` | - | `tests/ramai.test.ts` | ✅ |
| **Animation LOD / GPU skinning / DataTexture** | kos animasi ikut jarak/pose dalam tekstur | 60 orang, beberapa draw call | `src/world/madinah/Ramai.tsx` | Tiada mixer setiap orang | `tests/klip.test.ts` | ✅ |

### Bahan, cahaya dan suasana

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Stylized realism / Art direction** | meyakinkan dalam gaya sendiri | Lukisan Arab hangat, cahaya emas | `docs/brand` | Realistik ≠ foto | semakan pemilik | ✅ |
| **Human anatomy / Facial proportions / Base mesh** | struktur badan dan muka | Kepala asas MakeHuman CC0 (dibatalkan 29 Dis 2026) | `docs/REALISME.md` | Bentuk besar dahulu | perbandingan sebelah-menyebelah | 🟡 |
| **PBR / Base color / Photo texture** | bahan ikut fizik/warna asal/foto | Plaster, pasir CC0 | `src/world/madinah/pbr.ts` | Catat sumber | siang, senja, malam | ✅ |
| **Normal mapping / Roughness / Metalness** | arah cahaya/kekasaran/logam | Dinding dan pasir | `src/world/madinah/plaster.ts` | Setiap bacaan gambar ada kos | siang, senja, malam | ✅ |
| **Material mask / Material variation / Decals** | asing jenis bahan/pelbagai/kesan setempat | Topeng pakaian warga | `src/world/madinah/Ramai.tsx` | - | lihat dekat | 🟡 |
| **Texture baking / Baked lighting / Indirect lighting** | simpan butiran atau cahaya awal | Tekstur enam kota; teduhan dan cahaya pelita pasar pada bucu | `tools/kota`, `tools/pasar/bahan.mjs` | Cahaya matahari yang dibakar salah bila waktu berubah; pelita boleh dimatikan | siang, senja, malam | ✅ |
| **UV seams / Texel density / Mipmaps** | sempadan UV/kepadatan piksel/skala | Anisotropi 8 pada pasir dan dinding | `src/world/madinah/pbr.ts` | - | 1 m, 3 m, 20 m | ✅ |
| **sRGB / Linear color space** | tafsiran warna/ruang kira | Peta warna sRGB, peta normal dan kasar kekal linear | `src/world/madinah/pbr.ts` | Salah = kusam | banding warna | ✅ |
| **Ambient occlusion / N8AO / Contact shadows** | teduhan celah/bayang sentuhan | N8AO pada kualiti Tinggi | `src/world/madinah/Effects.tsx` | Jangan gandakan dengan AO bakar | Tinggi lawan Rendah | ✅ |
| **Soft shadows / Shadow bias** | tepi bayang/pelarasan artefak | shadow-bias −0.0004 | `src/world/madinah/Suasana.tsx` | Terlalu besar = bayang terapung | gambar dekat kaki | ✅ |
| **HDRI sky / Image-based lighting (IBL)** | persekitaran sebagai cahaya | Skrin pilih watak dan meja | `src/world/HeroStage.tsx` | Dunia guna matahari dan langit kod | banding rupa | 🟡 |
| **Subsurface scattering / Translucency** | cahaya menembusi bahan nipis | Kain teduh ditembusi matahari | `src/world/madinah/Teduh.tsx` | SSS kulit mahal; pilih tona | menghadap matahari | 🟡 |
| **Atmospheric scattering / Fog / Particles** | atmosfera/kabus/zarah | Kabus jauh, debu kaki kuda | `src/world/madinah/Dust.tsx` | Overdraw | `laju.cjs` | ✅ |
| **Screen-space reflections (SSR) / Bloom / Motion blur** | pantulan skrin/limpahan/kabur | Bloom sahaja | `src/world/madinah/Effects.tsx` | SSR dan motion blur dimatikan: berat, tiada manfaat | - | 🟡 |
| **Tone mapping / ACES / Color grading** | julat cahaya ke skrin | ACES Filmic | `src/world/madinah/Suasana.tsx` | Lindungi putih masjid dan warna kulit | banding kulit | ✅ |
| **Spatial audio / Attenuation** | bunyi ikut arah dan jarak | Panner stereo ikut jarak | `src/audio/world.ts` | - | jalan mengelilingi sumber | ✅ |

### Prestasi dan penghantaran

| Istilah | Maksud | Dalam RAWI | Fail | Bila / kos / risiko | Bukti atau ujian | |
|---|---|---|---|---|---|---|
| **Draw call / Triangle count / Render pass** | arahan lukis/segi tiga/peringkat | Dikurangkan dengan gabung() | `src/world/ringan.ts` | - | `window.__rawiGl()` | ✅ |
| **Frustum culling / Draw distance / Bounding volume** | tapis ikut kamera/jarak/sempadan | REACH orang ramai | `src/world/madinah/Ramai.tsx` | Bayang orang di luar bingkai | pusing kamera | ✅ |
| **Impostors / Billboards / Hysteresis** | wakil ringan/satah/ambang berbeza | Serak tumbuh perlahan; Quba' jauh | `src/world/madinah/TapakV2.tsx` | Tanpa histeresis ia berkelip | jalan ulang-alik di sempadan | 🟡 |
| **GPU instancing / Material batching / Spatial chunks** | geometri bersama/kumpul/petak | Pokok, kerikil, petak kota | `src/world/madinah/Serak.tsx` | - | `tests/ringan.test.ts` | ✅ |
| **Object pooling / Garbage collection** | guna semula objek/kutip sampah | Lampu bergerak, debu | `src/world/madinah/LampPool.tsx` | Jangan cipta objek setiap bingkai | `laju.cjs` | ✅ |
| **Meshopt compression / Asset streaming** | mampat mesh/muat berperingkat | Semua GLB | `tools/kota` | Semak bentuk selepas mampat | `tests/klip.test.ts` | ✅ |
| **DPR / Adaptive quality / Overdraw** | nisbah piksel/kualiti ikut peranti | PerformanceMonitor | `src/world/madinah/MadinahWorld.tsx` | Kualiti berubah = ukuran tidak sah | catat tahap semasa ukur | ✅ |
| **Frame pacing / p95 / p99 / Stutter** | kestabilan bingkai/persentil/sentakan | laju.cjs | `tools/uji/laju.cjs` | Perlu ulangan sejuk dan hangat | `tools/uji/laju.cjs` | ✅ |
| **Profiling / CPU time / GPU time** | cari bahagian mahal | Kajian lag 27 Dis | `docs/PELAN.md` | GPU perisian ≠ telefon sebenar | `tools/uji/laju.cjs` | 🟡 |
| **A/B test / Visual regression / Rollback** | banding dua versi/kesan rosak/undur | Rujukan lawan hasil peta | `docs/REALISME.md` | Satu perubahan setiap kali | tindihan 50% | ✅ |
