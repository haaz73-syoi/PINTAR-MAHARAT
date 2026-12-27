---
name: gait-motion
description: Rujukan dan alat untuk kitaran jalan, lari dan peralihan antara keduanya (sudut lutut, paha, tapak kaki, tinggi pinggul, ayunan bahu). Guna apabila membina atau membaiki gerakan jalan atau lari watak dalam Blender, atau apabila langkah nampak kaku, lutut tidak berkerja, atau peralihan jalan ke lari terpotong.
---

# Gait Motion

Kod asal (MIT) oleh Gait Motion contributors: `gait.py` (IK kaki dua ruas, tinggi pinggul, masa peralihan) dan `generate.py` (jadual sudut sendi dan BVH 27 sendi). README asal dalam bahasa Jepun.

## Cara guna

1. Semak: `python3 -B -m unittest` dalam folder ini.
2. Jana contoh: `python3 -B generate.py --out <folder baharu>` memberi `walk`, `run` dan `mix` (BVH dan CSV). Jangan jana di dalam repo.
3. Untuk watak RAWI, jangan guna BVH terus: badan dan kaki lain. Ambil **bentuk lengkungnya** (jadual `WALK` dan `RUN`), kemudian selesaikan semula kaki dengan ukuran watak itu supaya tapak kekal di tanah.

## Apa yang diambil

- Lutut: bengkok sedikit selepas tumit mendarat (menyerap berat), hampir lurus di tengah pijakan, melipat 60 darjah semasa kaki dihayun.
- Dua kaki berpijak serentak dua kali setiap kitar jalan; lari tiada, malah dua kali terapung.
- Pinggul dan dada berpusing berlawanan, dengan bahu tertinggal sedikit di belakang pinggul.
- Peralihan jalan ke lari: badan atas bermula dahulu, kaki menyusul, tepat pada masa satu kaki berpijak.
