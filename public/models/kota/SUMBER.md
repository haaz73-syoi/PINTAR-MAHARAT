# Enam kota: Kufah, Makkah, Basrah, Damsyik, Fustat, Baghdad

| Fail | Sumber | Cara |
|---|---|---|
| `kufah.glb`, `makkah.glb`, `basrah.glb`, `damsyik.glb`, `fustat.glb`, `baghdad.glb` | Pek **RAWI-Kota** milik pemilik (`~/Desktop/RAWI-REBUILD/RAWI-Kota` di laptop pemilik), dibina dengan skrip Blender dalam pek itu | `tools/kota/siap.sh` menjalankan skrip asal pemilik tanpa mengubahnya, kemudian `tools/kota/bina.py` menghaluskan bucu dinding, menyimpan bayang lembut pada bucu, mengumpulkan bahan, dan memampatkan (meshopt) |

- Bentuk, susun atur, kotak perlanggaran dan penanda datang daripada pek pemilik. Data setiap kota: `src/world/kota/data/<kota>.json`.
- Pokok, sungai, pasir, bukit, perahu dan jalan dilukis oleh game di tempat yang ditetapkan oleh pek.
- Fail asal pemilik tidak diubah. Setiap kota dimuat hanya apabila pemain pergi ke sana.
- Rupa kota ialah rekaan permainan; **semakan sejarah: belum** (menunggu pemilik).
