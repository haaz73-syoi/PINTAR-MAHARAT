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
| three-procedural-locomotion 0.12.0 (TwoBoneIK) | diuji terpencil | 20 sasaran statik lulus pada 10 model; belum dalam game |
| Yuka 0.7.8 (Arrive) | diuji terpencil | `moveCrowd` sudah ada tiba dan mengelak; tiada sebab menukar |
| TalkingHead 1.8.2 | diuji terpencil | API pandangan sahaja; avatar dan suara tidak dipakai |
| IK-test | dibaca | Lesen belum disahkan: konsep sahaja |
| MPFB2, FreeMoCap | dibaca | Tidak dipasang; tidak perlu setakat ini |
| MakeHuman CC0 (kepala asas) | diuji terpencil | Kepala baharu Hamzah menunggu persetujuan pemilik; tidak masuk repo |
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
