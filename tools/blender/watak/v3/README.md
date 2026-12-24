# Watak v3 (24 Dis 2026): cara jalan dan bahu Hamzah

Permintaan pemilik: "baiki cara jalan karakter, NPC jalan lagi lawa, bahu hamzah nampak pelik. umar dengan idris lawa".

**Muka, kepala dan rambut tidak disentuh** (Hamzah, Idris, Umar daripada v1; Asiah daripada v2). `bahu.py` berhenti dengan ralat jika satu titik di kepala Hamzah bergerak.

| Fail | Kerja |
| --- | --- |
| `rangka.py` | 10 tulang jubah di pinggang (cara NPC, `npc/warga.py`), kelim dipotong lurus, betis bersambung ke kaki |
| `bahu.py` | Hamzah sahaja: bahu menurun lembut, dua benjolan di perut diratakan, jalur dan warna selempang yang terpalit pada lengan dibersihkan |
| `gerak.py` | Idle, Walk (1.6 m), Brisk (2.1 m), Run (3.2 m, kaki sama seperti asal). Fungsi `animate_v2.py` dan `npc/warga_gerak.py` dipakai tanpa diubah |
| `cantum.py` | gerakan dimasukkan ke fail watak; bentuk dan tekstur tidak dieksport semula |
| `bina.sh` | semua langkah, kemudian mampat |

Setiap fail ada **dua set berat tulang**: jubah bergantung di pinggang (berdiri, berjalan) dan jubah ikut paha dan betis seperti v1 (lari, tunggang). `src/world/madinah/robe.ts` mengadun kedua-duanya dengan lembut.
Set kedua bernama `_SENDI_B` dan `_BERAT_B`. Jangan namakan `JOINTS_1`: gltf-transform akan mencampurkan kedua-dua set dan badan pecah semasa lari.
