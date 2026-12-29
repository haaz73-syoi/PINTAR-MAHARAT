# Kotak dialog: dari mana gambarnya

Reka bentuk: fail HTML pemilik `RAWI-Dialog.html` (28 Dis 2026). Kotaknya dilukis semula dengan CSS dan SVG dalam `src/ui/kit/Dialog.tsx` dan `Dialog.css`; tiada kod atau gambar disalin daripada fail itu.

| Fail | Dari mana | Hak |
|---|---|---|
| `orang/*.webp` (55 potret, 328 × 400) | Model watak dan warga RAWI sendiri, diambil oleh `tools/pentas/potret-orang` dengan warna yang sama seperti dalam permainan | Milik RAWI |
| `latar.webp` | Potongan kecil lukisan HUD pemilik, `public/hud/album-senja.webp` | Milik pemilik |
| `renda.svg` | Corak bintang yang dilukis dalam kod, mengikut rupa rujukan pemilik | Milik RAWI |

- Logo dalam dialog ialah `public/brand/rawi-logo.webp` milik pemilik, dipotong dengan CSS sahaja (failnya tidak diubah).
- Fon teks: Lora, melalui `@fontsource/lora`, lesen SIL Open Font License 1.1.

## Ambil semula potret

Perlu dibuat apabila model, pakaian atau warna seseorang berubah.

```bash
npx vite --port 4190
```

```bash
node tools/pentas/potret-orang.cjs <folder PNG> [id,id,...]
```

Kemudian kecilkan PNG kepada 328 × 400 dan simpan sebagai WebP (mutu 84, latar lut sinar) dalam `orang/`. Setiap potret dimuat turun hanya apabila orang itu diajak bercakap.
