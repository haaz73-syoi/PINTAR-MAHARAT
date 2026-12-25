#!/usr/bin/env bash
# Barang misi: Blender -> dua fail ringan untuk game.
#   bash tools/blender/misi/siap.sh <python dengan bpy> <gltf-transform> [folder kerja]
# barang.glb   : barang di atas meja aktiviti (dimuat hanya bila meja dibuka)
# perabot.glb  : perabot di dunia (sudut guru, tempat membaca sejarah)
set -euo pipefail
PY=$1; GT=$2; W=${3:-$(mktemp -d)}; DIR=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$DIR/../../.." && pwd)
OUT=$REPO/public/models/misi; mkdir -p "$OUT" "$W"
DUNIA="tempat_baca meja_tulis rak kusyen bangku buku_guru rihal kitab_buka serambi pelita"
MEJA=$(grep -A1 '^@barang' "$DIR/barang.py" | sed -n 's/^def \([a-z_]*\)().*/\1/p' | grep -v -x -e tempat_baca -e meja_tulis -e rak -e kusyen -e bangku -e buku_guru -e serambi | tr '\n' ' ')
(cd "$W" && "$PY" "$DIR/barang.py" -- "$W/meja.glb" $MEJA > "$W/meja.txt" 2>&1) &
(cd "$W" && "$PY" "$DIR/barang.py" -- "$W/dunia.glb" $DUNIA > "$W/dunia.txt" 2>&1) &
wait
for p in "meja barang" "dunia perabot"; do set -- $p
  "$GT" weld "$W/$1.glb" "$W/$1-1.glb" > /dev/null
  "$GT" quantize "$W/$1-1.glb" "$W/$1-2.glb" --quantize-position 14 --quantize-normal 8 --quantize-texcoord 12 --quantize-color 8 > /dev/null
  "$GT" meshopt "$W/$1-2.glb" "$OUT/$2.glb" --level medium > /dev/null
  echo "$2 $(stat -c %s "$OUT/$2.glb") bait"
done
