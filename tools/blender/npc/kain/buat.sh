#!/bin/sh
# Jahit dan jatuhkan pakaian tiga wanita dari awal (±6 minit). Guna: buat.sh <RAWI-Maryam.blend> <folder kerja> <python dengan bpy>
# Setiap larian berbeza beberapa milimeter (dikira serentak), jadi .npz yang disimpan di sini ialah yang dipakai game.
# Fail Blender pemilik hanya dibaca. Hasil: hitam.npz, purdah.npz, gading.npz dan corak kaftan dalam folder ini; gaya.py membacanya.
set -e
BLEND=$(realpath "$1"); W=$2; P=$(realpath -s "$3"); SINI=$(cd "$(dirname "$0")" && pwd); export NPC=$(dirname "$SINI")
mkdir -p "$W"; cp "$SINI"/*.py "$SINI"/*.cpp "$W"; cd "$W"
F="-O3 -march=native -ffast-math -fopenmp -std=c++17"; g++ $F -o jahit jahit.cpp; g++ $F -o kain kain.cpp
"$P" bahagian.py "$BLEND" bahagian.npz
# jubah longgar untuk ketiga-tiganya; kaftan dan sayapnya di atas jubah itu
"$P" jubah.py j1
"$P" jubah.py k1 lapis=j1.npz hem=1.75 bawah=.20 belah=.62 skin=.007 ease=1.04 fr=110
"$P" lengan.py k2 k1.npz
"$P" badan2.py j1.npz b1.npz; "$P" badan2.py k1.npz b3.npz k2.npz
# selendang hitam: kasar, kemudian halus
export BADAN=b1.npz; S="W=.86 kanan=.24 silang=.33 ekor=.26 hx=-.090 hy=-.025 jj=.12"
"$P" lilit.py w1c $S frames=230; "$P" halus.py w1f w1c.npz $S fr=50
# khimar dan purdah
"$P" khimar.py w2e b1.npz .0115 W=1.08; "$P" khimar.py w2g b1.npz .0064 w2e.npz W=1.08 fr=36 sub=48 kembang=1.34
# tudung gading
"$P" gading.py w3d b3.npz; "$P" gading.py w3f b3.npz w3d.npz h=.0046 fr2=36
"$P" corak.py
"$P" -c "from PIL import Image
for n in ('kaftan','lengan-kaftan'): Image.open(n+'.png').save('$SINI/'+n+'.webp',quality=92,method=5)"
"$P" siap.py . "$SINI"
