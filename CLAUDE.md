# PINTAR-MAHARAT

Ringkasan keputusan daripada sesi grill pertama (9 Disember 2026). Kemas kini fail ini bila keputusan berubah.

## Pemilik & cara kerja
- Guru Tahfiz Al-Quran & Qiraat, SMKA Putrajaya (mula mengajar Februari 2027). Kerja seorang diri.
- Berbual dalam BM. Terangkan istilah teknikal dengan ringkas supaya pemilik belajar.
- Grill dahulu (skill `grilling` dalam `.claude/skills/`) sebelum mula setiap projek atau peringkat baharu.
- Kerja peringkat demi peringkat. Tunjuk tangkapan skrin dahulu, kemudian push terus ke `main`.
- Keputusan teknikal kecil: buat sendiri. Kandungan & reka bentuk: tanya pemilik.
- Berterus-terang tentang had dan alat lain yang diperlukan.

## Projek
- Dibina semula dari kosong; hanya nama dikekalkan. Kod lama disimpan dalam `arkib/`.
- Subjek: Maharat Al-Quran (KSSM, ikut DSKP). Riwayat Hafs dahulu.
- Modul 1: **Mengenal Imam Qiraat & Rawi**. Permainan 3D open map, gaya padang pasir Arab.
  - Setiap kawasan ialah kota imam (imam yang sekota berkongsi tempat).
  - Murid meneroka, mempelajari biografi imam & rawi sehingga mahir, kemudian jawab kuiz.
  - Peringkat 1: satu kota sahaja.
- Kuiz: tiga tahap (mudah/sederhana/sukar). Bila salah, tunjuk jawapan betul + sebab.
- Peringkat kemudian: kuiz gerak tangan melalui kamera (MediaPipe Hands, diproses di peranti sahaja). Kuiz butang biasa mesti kekal sebagai pilihan.
- Kandungan: pemilik bagi rujukan dan menyemak setiap teks Arab. Jangan reka fakta.
- Audio: bacaan qari daripada sumber yang dibenarkan untuk diguna (semak lesen).
- Pengguna: murid pemilik dahulu, kemudian guru lain. Ada niat untuk komersialkan.

## Teknikal
- Projek berbilang fail (bukan satu `index.html`).
- Firebase: Auth (Google + emel dengan pengesahan), Firestore, Hosting. Data boleh dieksport ke Google Sheet.
- Data murid minimum: nama, kelas, markah (dan masa).
- Terbit automatik ke Firebase Hosting melalui GitHub Actions setiap push ke `main`.
- Utamakan telefon; laptop juga disokong. Luar talian jika boleh.
- Teks Arab besar dan jelas, fon Amiri. Tema & logo ikut bahan pemilik.
- Repo akan ditukar kepada private.

## Ditangguh
Papan pemuka guru, mod kelas live, modul Tajwid & riwayat lain, perancangan komersial.
