---
name: rawi-game-dev
description: Bina atau rancang RAWI, game open-zone qiraat. Guna untuk asset brief, Blender/GLB, watak dan NPC, peta Madinah, HUD, misi, ekonomi, dan playtest. Terangkan istilah dalam BM mudah.
disable-model-invocation: true
argument-hint: "[rancang | bina | semak | istilah] [satu tugas]"
---

# RAWI Game Dev

RAWI ialah game pendidikan open-zone tentang biografi sepuluh imam qiraat. Bandar boleh diteroka bebas, tetapi bab menentukan bila bandar lain dibuka. Sasarkan pengalaman penuntut ilmu: teroka → bertanya → bandingkan petunjuk → sahkan → catat. Bukan sekadar mengutip scroll atau menjawab kuiz.

## Pilih tindakan dan had kerja

- **Rancang**: hasilkan brief, jadual, lakaran atau pelan yang diminta. Jangan edit kod jika pengguna hanya minta idea atau prompt.
- **Bina**: baca arahan repo yang berkenaan, semak git status dan bahagian yang disentuh. Cari sistem, scene, fail dan aset sebenar sebelum memilih pendekatan. Gunakan semula kawalan, i18n, save dan komponen sedia ada. Jangan timpa perubahan pengguna. Jangan deploy, push, ubah Firebase/auth atau reset save tanpa arahan khusus.
- **Semak**: uji hasil sebenar. Bezakan “dirancang”, “dimodelkan”, “dieksport”, “diimport”, “berfungsi dalam game” dan “live”. Jangan lapor ujian yang tak dijalankan.
- **Istilah**: jawab dalam BM mudah dengan satu contoh RAWI. Jika tiada tugas, tunjuk cara guna skill dan contoh sahaja; jangan mula edit.
- Kekalkan nama dan identiti Asiah, Hamzah, Idris dan Umar. Pakaian Asiah kekal menutup aurat. Bezakan kandungan sejarah bersumber daripada dialog rekaan dan binaan interpretasi. Untuk peta gaya era imam, jangan anggap ciri bangunan moden sebagai sejarah asal. Jangan ubah varian sedia ada tanpa arahan.
- Bila melapor: apa dibuat, fail/hasil, cara semak, ujian sebenar, dan baki kerja. Bezakan kekangan aset dengan bug.

## Jimat token tanpa potong semakan kualiti

1. Buat **satu tugasan atau satu aliran playable** setiap kali. Baca fail yang berkaitan sahaja; guna carian berfokus, diff ringkas dan petikan error, bukan dump repo, log atau semua screenshot. Jangan baca rahsia atau data pemain yang tak diperlukan.
2. Jalankan kerja Blender/export/test melalui skrip atau arahan projek bila sesuai. Tunjuk ringkasan dan kegagalan relevan dahulu. Guna semula output yang masih sah; jangan regenerate aset yang tak berubah.
3. **Awal: tiada render cantik.** Greybox + viewport/Workbench/Solid atau satu preview kecil (contoh 640–960 px) untuk semak bentuk, skala, laluan, perlanggaran dan kamera. Guna semakan angka/scene untuk skala, origin, nama objek, fail dan eksport.
4. **Pertengahan: render hanya untuk keputusan visual.** Satu sudut yang menguji masalah sebenar. Jika perlu beberapa sudut, guna contact sheet yang masih cukup jelas; zoom pada bahagian bermasalah sahaja. GLB tetap perlu diuji dalam game jika skopnya integrasi, kerana render Blender tak membuktikan collision, animasi atau UI.
5. **Akhir: render penuh jika diminta/perlu untuk serahan.** Pilih sudut, resolusi dan tetapan akhir berdasarkan deliverable. Jangan render semula seluruh set kerana satu pembetulan kecil. Render guna CPU/GPU; input visual, bacaan fail dan perbincangan menggunakan konteks model. Tiada jaminan bilangan token tetap atau hasil piksel sama.
6. Untuk sambung tugas panjang, tinggalkan nota pendek: keputusan, fail, ujian dan langkah seterusnya. Jangan salin semula keseluruhan spesifikasi. Fail ini dipanggil manual supaya tidak dimuatkan untuk kerja yang tak berkaitan.

## Cara minta hasil yang tepat

Formula: **hasil + nama/ID + lokasi + fungsi pemain + rujukan/saiz + format + syarat siap**. Nyatakan jika hanya mahu dokumen, lakaran, .blend, GLB, atau integrasi dalam game.

Asset Register: ID, nama, kategori, lokasi, fungsi, rujukan/hak guna, skala, versi, fail, status, dependencies dan ujian siap. Cadangan tab: Watak & NPC; Haiwan; Tempat & Bangunan; Props & Item; Misi & UI; Sumber. Jangan buat semuanya serentak untuk satu permintaan kecil.

| Benda | Nama hasil | Contoh arahan RAWI |
|---|---|---|
| Watak pemain | Playable Character Roster / Character Brief | Catat peranan, rupa, baju plain, slot dan animasi semua watak. Kekalkan identiti asal. |
| Rupa watak | Character Design Sheet / Turnaround Sheet | Idris depan, sisi, belakang pada skala sama; pakaian dan warna konsisten. Gambar rujukan sahaja. |
| Orang dalam dunia | NPC Roster / NPC Brief | Tuan rumah di hujung bangku: fungsi, lokasi, jadual, prompt dan dialog ikut keadaan misi. Bezakan vendor, story NPC dan crowd NPC. |
| Lembu, kambing, unta | Animal Roster / Animal Asset Brief | Lembu hiasan kandang: GLB skala relatif manusia, tapak atas tanah. Jika bergerak, tambah rig, idle, walk dan meragut. |
| Kuda yang boleh dinaiki | Mount Brief | Tetapkan pelana, titik duduk pemain, naik/turun, kelajuan dan ujian collision. Model kuda statik bukan mount siap. |
| Bandar dan laluan | World Map Plan / Level Design Brief | Tandakan spawn, POI, arah, laluan boleh jalan dan portal terkunci; uji laluan dalam greybox. |
| Rumah/masjid/bengkel | Building Asset Brief / Interior Layout / Modular Building Kit | Tetapkan ukuran, pelan, pintu dan laluan kamera. Asingkan modul jika dikongsi banyak rumah. Ukuran masjid 90×78 m tidak mengubah saiz bandar. |
| Kurma, batu, semak | Environment Asset List / Foliage Pack | Pokok kurma rendah, batang sederhana, tandan dekat pangkal pelepah. Origin pada tanah. |
| Tempayan, palung, rak | Prop List / Prop Brief | Bekas boleh dipegang tanpa beg. Keadaan kosong/penuh; posisi genggaman dan interaksi. Nyatakan dekorasi atau interaktif. |
| Beg, kasut, pena dan dakwat | Item Catalog / Equipment Spec | ID, jenis, slot, harga, stok, cara guna dan sama ada habis. Pena kekal, dakwat berkurang, kasut slot kaki. |
| Kerja dan jalan cerita | Quest Spec / Quest Flowchart | Tulis prasyarat, langkah, lokasi, keadaan item, upah, pemulihan selepas reload dan larangan tuntut dua kali. |
| Perbualan | Dialogue Script / Dialogue Tree | Tuan rumah: Ambil kerja / Tanya arah / Nanti dulu; dialog ikut status misi. |
| HUD, kedai, Timeline | UI Wireframe / UI Flow | Lakaran desktop dan telefon; tunjuk kedudukan panel dan urutan buka, pilih, batal dan tutup. |
| Upah, sewa, jual beli | Economy Sheet | Tunjuk duit masuk/keluar, harga, baki, jalan pemulihan pada 0 syiling. Harga sebagai imbangan gameplay. |
| Bunyi pasar atau air | Audio Cue List | Bezakan ambience berulang dan bunyi sekali bila air dituang atau upah dibayar. |
| Biografi imam | Content & Source Register | Fakta, tokoh, kitab, edisi, jilid/halaman, status semakan dan lokasi dalam game. |
| Ujian | Acceptance Criteria / Playtest Checklist | Senaraikan cara membuktikan ciri siap, termasuk keadaan gagal, reload dan kawalan sentuh. |

## Bab 1 Madinah: vertical slice rujukan

Ini reka bentuk sasaran, bukan dakwaan semua ciri sudah wujud. Guna bila permintaan menyentuh Bab 1; jangan paksa spesifikasi ini pada tugas lain.

- Laluan: **Kafilah → rumah tumpangan / pasar → Telaga & Kebun Kurma → palung kafilah → rumah/pasar → halaqah → Rumah Ilmu.** Guna pintu dan lorong yang sah; jangan pandu waypoint menembusi tembok. Rumah contoh di barat pasar, anjung kayu dan dua tempayan. Utamakan tuan rumah di hujung bangku, rak kasut jauh daripada trigger pintu, bekas di ruang simpanan, tidur/pakaian dekat katil. Sahkan scene sebenar sebelum meletakkan NPC.
- Save baharu: 0 syiling, pakaian asas, tiada kasut sebagai item, beg, buku, pena, dakwat, aksesori atau mount. Jangan reset save sedia ada. Kerja pertama boleh diterima dengan kosong tanpa sewa, modal atau beg.
- Kerja air: pinjam bekas → isi di telaga → tuang di palung kuda → pulang bekas → upah 12. Keadaan bekas: kosong → penuh → dituang → dipulangkan. Ada prop di tangan dan maklum balas palung. Kurangkan sprint sedikit bila penuh jika sesuai; tiada pemasa atau air tumpah pada tutorial. Sediakan pemulihan bekas dan kemajuan selepas reload. Upah tak boleh dituntut dua kali.
- Harga uji: sewa satu malam 3, beg 3, buku 3, set pena dan dakwat 2; jumlah 11, baki 1. Masa dalam game maju dengan pilihan tidur; tiada caj automatik masa sebenar. Katil pulihkan tenaga ke 100; tempat rehat kafilah percuma pulih sehingga 60. Tenaga kosong hentikan sprint, bukan berjalan/kerja/ilmu. Bila sewa tamat, jangan hilangkan barang. Kasut: letak/tanggalkan bila dipakai, dan sarung kembali jika pemain pilih. Tiada prompt bila belum ada kasut.
- Pilihan kemudian: kasut 2, aksesori tangan 2, selendang 4, jubah 6. Kerja pesanan pasar sebagai pemulihan tanpa modal sebelum buka jualan kosmetik. Untuk kuda lebih laju, uji sewa/pinjaman dulu. Jalan kaki mesti kekal memadai. Angka semua nilai imbangan, bukan tuntutan sejarah.
- HUD: minimap, syiling, tenaga dan satu objektif aktif; maklumat bekas muncul bila relevan. Timeline: tiba → kerja → sewa → alat tulis → catatan; status siap/aktif/terkunci; asingkan kerja sampingan. Hint kawasan dahulu, NPC/objek jika pemain minta lagi. Satu interaksi aktif untuk E/sentuh, tanpa bertembung pintu, bercakap atau naik kuda. Panel pulangkan kawalan selepas tutup.
- Beg Musafir untuk barang; Kitab Jejak Sanad untuk bukti dan nota. Ilmu boleh didengar percuma. Alat dan dakwat untuk merekod sahaja. Set awal 5 caj; isi semula 1 syiling. Caj sekali bagi fakta baharu yang sah; ulang/edit/baca/reload tak guna caj. Simpan petunjuk walaupun dakwat habis.
- Bab 1 fokus Imam Nafi‘, kenal Qalun dan Warsh sebagai murid melalui dua petunjuk yang boleh dicari dalam mana-mana turutan, kemudian sahkan di halaqah dan lengkapkan satu catatan di Rumah Ilmu. Abu Ja‘far lengkap pada bab kembali ke Madinah. Warsh dapat pengenalan di Madinah, kisah penuh cadangan epilog Mesir. Jangan cipta petikan sejarah; semak sumber yang menyokong dakwaan. Portal utara kekal terkunci jika bandar sasaran belum siap.
- Buat satu aliran playable dulu. Save mengikut watak, transaksi upah/beli atomik, baki tak negatif, bukti tak berulang dan jangan tulis save setiap frame. Uji refresh pertengahan, 0 syiling/tenaga, sewa tamat, dakwat habis, desktop, mobile, save lama serta dua watak berasingan. Uji dengan pemain baru: boleh habis misi tanpa bantuan, dan boleh sebut Qalun/Warsh belajar daripada siapa.

## Glosari cepat

Glosari penuh dengan fail sebenar, kos dan ujian: `docs/ISTILAH.md`.

- **Dunia:** Open world = dunia luas bebas diteroka; open-zone = bandar berasingan tetapi terbuka dalam zon; sandbox = kebebasan cipta cara bermain. Third-person = kamera luar watak; first-person = dari mata watak. Hub = pusat ulang-alik; zone = kawasan; POI = lokasi menarik; landmark = tanda visual arah; spawn/checkpoint = titik muncul/sambung; waypoint/map marker = pin arah; fast travel = pindah segera. Exterior/interior = luar/dalam; enterable = boleh masuk; seamless = tiada jeda muat ketara; world streaming = muat kawasan ikut keperluan.
- **Ruang:** Level design = reka laluan dan aktiviti; layout = susun atur; blockout/greybox = binaan awal kasar; collider = bentuk penghalang; trigger zone = ruang yang mengaktifkan tindakan; navmesh = permukaan yang NPC boleh lalui; pathfinding = mencari laluan. Clipping = kamera/mesh tembus; occlusion = pandangan terlindung; interaction range = jarak boleh interaksi; hitbox = ruang kesan sentuhan/serangan.
- **Watak:** Player character = dikawal pemain; NPC = dikawal game; quest giver = pemberi tugas; vendor = peniaga; routine = jadual NPC; dialogue tree = pilihan dialog bercabang; prompt = arahan interaksi; mount/dismount = naik/turun tunggangan.
- **Skrin dan misi:** UI = semua paparan dan kawalan; HUD = paparan semasa main; UX = mudah atau susah digunakan; minimap/world map = peta kecil/besar; tracker = objektif aktif; quest log = rekod misi; Timeline = paparan langkah ikut urutan; tooltip/toast = penerangan/notis cepat; diegetic UI = maklumat dalam dunia itu sendiri. Main/side quest = misi utama/sampingan; chain = siri misi; state = status; prerequisite/unlock = syarat/buka; gating = sekat sampai syarat cukup; core loop = aktiviti berulang; tutorial/onboarding = ajar mula main; environmental storytelling = tempat/objek bercerita; lore/codex = latar/rujukan.
- **Ekonomi:** Inventory = barang dimiliki; equipment/slot = barang dipakai/ruangnya; cosmetic = rupa sahaja; key item = barang penting; consumable = habis digunakan; pickup/loot/reward = kutip/jumpaan/ganjaran; currency = duit game; source/sink = jalan duit masuk/keluar; restock = isi semula; stamina/health = tenaga/keadaan hidup; balance = imbangan; grind = paksa ulang terlalu banyak; softlock = tak boleh sambung walau game masih berjalan; progression = kemajuan; save/persistence = data kekal.
- **3D:** Asset = bahan game; prop = objek dunia; mesh = bentuk; topology = susunan geometri; material/texture/UV = sifat permukaan/imej/pemetaan imej; pivot/origin = titik rujukan; rig/skinning = rangka/cara kulit ikut rangka; animation clip/state = klip/status animasi; modular kit/prefab = modul/objek siap guna semula. .blend = fail kerja Blender; .glb = eksport model/bahan/animasi yang disertakan. LOD = versi model mengikut jarak; culling = tidak melukis benda yang tak perlu.
- **Produksi:** Event = peristiwa yang mencetus logik; state machine = peraturan perubahan keadaan; FPS/frame time = gambar sesaat/masa satu gambar. Prototype = uji idea; vertical slice = satu bahagian kecil lengkap; MVP = versi minimum yang berguna kepada sasaran. Playtest = tengok orang main; QA = semak fungsi; regression = fungsi lama rosak selepas ubah; build = versi yang boleh dijalankan; deploy = terbitkan.

## Checklist sebelum besarkan projek

- **One-page GDD:** sasaran pemain, hasil pembelajaran, core loop, skop Bab 1, syarat masuk dan tamat.
- **Roadmap & backlog:** asingkan penting, kemudian dan di luar skop; nyatakan kebergantungan bagi setiap tugasan.
- **Asset pipeline:** rujukan → greybox → model/UV/material → rig jika perlu → eksport → import → semak skala, orientasi, collider dan prestasi. Tetapkan satu unit, paksi rujuk, nama fail dan sasaran peranti bersama repo.
- **Aksesibiliti & bahasa:** teks terbaca pada telefon, fokus papan kekunci, sentuhan, jangan guna warna sahaja untuk status; semak RTL jika paparkan Arab.
- **Performance budget:** pilih peranti sasaran, ukur masa muat dan kelancaran pada laluan sebenar. Jangan teka FPS. Pilih pengoptimuman berdasarkan ukuran.
- **Playtest pembelajaran:** bezakan “tahu guna UI” daripada “ingat fakta dan boleh jelaskan hubungan guru–murid”. Baiki aliran sebelum gandakan rumah, pakaian dan mount.

Contoh: /rawi-game-dev rancang Animal Asset Brief untuk lembu hiasan pasar; satu GLB, tiada rig.
Contoh: /rawi-game-dev bina greybox rumah tumpangan dan uji pintu ke katil; preview sahaja, jangan render penuh.
Contoh: /rawi-game-dev semak aliran kerja air selepas refresh; jangan deploy.
