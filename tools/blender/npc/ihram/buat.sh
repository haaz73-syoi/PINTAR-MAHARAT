#!/bin/sh
# Lelaki berihram di Makkah, dari fail watak pemilik hingga model permainan.
#   buat.sh <nama> <RAWI-Nama.blend> <folder data mpfb> <folder kerja> <umur: young|old> <berat> <gltf-transform> <python bpy>
# Folder kerja menyimpan badan, kain dan model; hasilnya dalam <folder kerja>/siap/.
# Simulasi kain mesti berjalan seorang diri: dua serentak menjadi sangat perlahan.
set -e
N=$1; B=$(realpath "$2"); M=$(realpath "$3"); K=$(realpath "$4"); UMUR=$5; BERAT=$6; GT=$7; P=$8
T=$(cd "$(dirname "$0")" && pwd); cd "$K"; mkdir -p keluar siap
cp "$T/kain.py" "$T/../kain/jahit.py" "$T/../kain/jahit.cpp" .
[ -x jahit ] || g++ -O3 -march=native -ffast-math -fopenmp -std=c++17 -o jahit jahit.cpp
$P -I "$T/badan.py" "$B" "$M" "$K/$N-badan.npz" asal=caucasian umur=$UMUR berat=$BERAT
$P kain.py izar $N-badan.npz $N-izar.npz
$P kain.py rida $N-badan.npz $N-rida.npz $N-izar.npz 130      # bahu kanan terbuka (idtiba')
$P kain.py tutup $N-badan.npz $N-tutup.npz $N-izar.npz 130    # kedua-dua bahu tertutup (solat)
model() { # <rupa> <gerak>
  $P -I "$T/model.py" "$B" "$K" $N "$K/keluar" 2048 $1
  A=$([ $1 = tawaf ] && echo ihram || echo solat)-$N
  $P -I "$T/gerak.py" keluar/$A-rangka.glb keluar/$A-gerak.glb keluar/$A.json $2
  sh "$T/../kemas.sh" keluar $A siap "$GT" "$P"               # cetak "terang" untuk src/world/madinah/npc.json
}
model tawaf Idle,Walk,Doa
model solat Idle,Doa,Duduk,Solat
