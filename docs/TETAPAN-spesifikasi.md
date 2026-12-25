# Menu Tetapan RAWI: spesifikasi pemilik (24 Dis 2026)

Pemilik: "HUD tiru gambar. Try. After that:" diikuti teks di bawah, disalin tanpa ubahan. Dibina selepas HUD ikut gambar (`docs/HUD-spesifikasi.md`). Catatan kerja (apa yang benar-benar berfungsi, apa yang belum) ada di hujung fail.

```text
Design a premium, immersive full-screen SETTINGS MENU for RAWI, a historical open-world educational RPG set in 8th-century Islamic civilization.

Maintain the same visual identity as the existing RAWI in-game HUD.

ART DIRECTION

Create an elegant AAA-quality historical Arabian game interface featuring:

- Delicate Islamic geometric patterns.
- Antique brushed gold metallic borders.
- Deep emerald green enamel.
- Dark brown handcrafted leather textures.
- Aged ivory parchment.
- Intricate eight-pointed star ornaments.
- Traditional Islamic architectural arches.
- Subtle engraved brass decorations.
- Elegant historical serif typography.
- Realistic material textures and soft shadows.

COLOR PALETTE

Antique Gold — #C6A15B
Deep Emerald Green — #123F35
Dark Leather Brown — #503524
Aged Parchment — #EAD9B5
Warm Ivory — #F5EBD4
Dark Bronze — #795532

BACKGROUND

A beautifully rendered golden-hour marketplace in ancient Madinah, featuring sandstone buildings, merchants, palm trees, traditional Arabian architecture and a distant mosque.

Apply cinematic background blur and a subtle dark overlay to ensure excellent menu readability.

MAIN LAYOUT

Create a large, centered, elegant settings interface occupying approximately 85% of the screen.

Use a translucent dark leather background with fine antique gold borders, subtle Islamic geometric engravings and elegant emerald green highlights.

TOP HEADER

Display the title "Tetapan" in elegant gold typography.

Include a decorative Islamic geometric divider beneath the title.

Place the RAWI wordmark subtly at the top.

LEFT SIDEBAR — SETTINGS CATEGORIES

Create a vertical navigation menu with custom engraved golden icons.

1. Audio
2. Grafik
3. Kawalan
4. Paparan HUD
5. Permainan
6. Pembelajaran
7. Bahasa
8. Kebolehcapaian
9. Simpanan & Data

Highlight the selected Audio category with a deep emerald green background, fine gold outline and subtle geometric ornament.

MAIN CONTENT — AUDIO SETTINGS

Display the Audio settings as the currently active category.

SECTION 1 — PEMUZIK LATAR

Design a beautiful integrated music player featuring:

- Square album artwork showing ancient Madinah.
- Current track title "Senja di Madinah".
- Small subtitle "RAWI Original Soundtrack".
- Antique gold previous track button.
- Elegant circular emerald green play/pause button.
- Next track button.
- Music progress slider.
- Playback duration.
- Shuffle button.
- Repeat button.
- Playlist dropdown labeled "Pilih Lagu".
- Toggle labeled "Muzik Mengikut Kota".

Use track names as visual placeholders.

SECTION 2 — KAWALAN AUDIO

Create elegant horizontal volume sliders featuring engraved gold tracks, emerald green fills, circular brass handles and numerical percentage values.

Include the following settings:

- Kelantangan Utama — 100%
- Muzik Latar — 40%
- Suara NPC — 90%
- Bunyi Persekitaran — 80%
- Kesan Bunyi — 75%
- Bunyi Antara Muka — 60%
- Audio Bacaan Al-Quran — 100%

Each slider includes a small custom golden speaker icon and an individual mute button.

SECTION 3 — TETAPAN AUDIO TAMBAHAN

Include elegant emerald and gold toggle switches:

- Muzik Latar — ON
- Bunyi Alam Semula Jadi — ON
- Bunyi Langkah Kaki — ON
- Bunyi Haiwan dan Tunggangan — ON
- Muzik Semasa Dialog — OFF
- Jeda Muzik Semasa Bacaan Al-Quran — ON
- Mod Senyap — OFF

Use a subtle vertical scrollbar for additional settings below the visible area. Keep spacing comfortable and avoid squeezing every control into one screen.

RIGHT INFORMATION PANEL

Include a compact ornamental information panel displaying contextual explanations for the currently selected setting.

Example:

"Muzik Latar"

"Laraskan kelantangan muzik sepanjang pengembaraan anda di dunia RAWI."

Include a subtle decorative illustration of an ancient Arabian city.

BOTTOM FOOTER

Create elegant interactive buttons:

- Kembali
- Tetapan Asal
- Batal
- Simpan Perubahan

Highlight the primary save button with deep emerald green and antique gold borders.

Include small keyboard shortcut indicators for ESC and ENTER.

INTERACTION DESIGN

- Smooth transitions between categories.
- Elegant golden hover highlights.
- Subtle button press animations.
- Smooth volume slider movement.
- Refined toggle switch animations.
- Consistent visual feedback.
- Comfortable controls for desktop and mobile.
- Responsive layout with readable typography.

DESIGN PRINCIPLES

Premium historical AAA RPG interface.
Original Islamic Arabian visual identity.
Elegant, functional and sophisticated.
Balanced visual hierarchy.
Minimal decorative clutter.
Professional game UI/UX design.
Consistent iconography.
Excellent readability.
Authentic handcrafted materials.

OUTPUT

Generate a full-screen 16:9 landscape screenshot of the settings menu with the Audio category selected.

4K resolution, 3840 × 2160.
Straight-on screen presentation.
Ultra-detailed interface.
Production-quality game UI concept.
All visible interface text in Bahasa Melayu.

NEGATIVE PROMPT

No futuristic interface, no neon colors, no modern dashboard aesthetic, no science fiction, no excessive glowing effects, no cartoon graphics, no oversized buttons, no excessive ornaments, no cluttered layout, no sacred Quranic text used as decoration, no watermark, no device mockup.
```

---

## Catatan kerja (Claude, 24 Dis 2026)

Dibina dalam `src/ui/settings/`, disimpan oleh `src/app/settings.ts`. Buka dari menu utama (butang Tetapan), atau di dalam kota dengan butang gear atau kekunci Esc. Dunia berhenti sepenuhnya semasa menu dibuka dan bersambung selepas ditutup.

**Berfungsi sekarang**

| Halaman | Apa yang benar-benar berubah |
|---|---|
| Audio | Semua pelaras, butang senyap dan suis disimpan dan mengawal meja bunyi permainan (`src/audio/mixer.ts`). Bunyi dunia (`src/audio/world.ts`, `src/world/madinah/bunyi.ts`), lagu "Menuju Madinah" pada skrin sebelum dunia (`src/audio/music.ts`), azan (`src/audio/azan.ts`) dan sentuhan butang yang lembut |
| Grafik | Kualiti, ketajaman, bayang lembut dan cahaya, waktu langit |
| Kawalan | Kelajuan kamera, songsangkan atas dan bawah, senarai kekunci atau sentuhan |
| Paparan HUD | Tunjuk atau sembunyi kompas, peta kecil, tugasan dan akses pantas; saiz HUD 80–110%; kelegapan panel; utara sentiasa di atas |
| Permainan | Waktu Solat (azan apabila masuk waktu, kawasan, lima waktu hari ini), nama kawasan, panduan kawalan, kembali ke menu utama, tukar watak |
| Pembelajaran | Petunjuk tugasan, penunjuk arah pada kompas |
| Bahasa | BM, Inggeris, Arab (RTL penuh) |
| Kebolehcapaian | Kurangkan gerakan, teks besar, kontras tinggi |
| Simpanan & Data | Siapa yang log masuk, apa yang disimpan dan di mana, pulihkan semua tetapan asal |

**Dibuang (25 Dis, pemilik: lagu hanya sebelum masuk ke dunia):** suis Muzik Semasa Dialog, Jeda Muzik Semasa Bacaan Al-Quran dan Muzik Mengikut Kota, kerana di dalam dunia tiada lagu lagi. Senarai lagu, rawak dan butang lagu seterusnya muncul semula sendiri apabila ada lebih daripada satu lagu.

**Menunggu**

- **Rakaman azan:** kodnya siap; failnya menunggu keputusan pemilik tentang izin (`public/audio/SUMBER.md`). Rakaman azan Subuh dan bacaan Al-Quran belum ada. Tidak sekali-kali dijana komputer (keputusan pemilik, 25 Dis).
- Suara NPC: hanya riuh perlahan dan peniaga memanggil dari jauh di pasar, tanpa perkataan yang jelas. Tiada dialog bersuara.
- Tahap kuiz di halaman Pembelajaran, selepas kuiz dibina.
- Semakan pemilik untuk teks Arab (`docs/semakan/teks-arab.md`).
- Ujian pada peranti sebenar.
