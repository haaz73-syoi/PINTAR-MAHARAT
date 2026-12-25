#!/bin/sh
# Mampatkan bentuk duduk satu watak (keluaran duduk.py) untuk permainan: bentuk dan gerak sahaja, warnanya dipinjam
# daripada fail watak yang berdiri. Guna: duduk_kemas.sh <nama-duduk.glb> <fail tujuan> <gltf-transform>
set -e
W=$(mktemp -d)
"$3" resample "$1" "$W/a.glb" >/dev/null
"$3" meshopt "$W/a.glb" "$2" --quantization-volume scene >/dev/null
rm -r "$W"
