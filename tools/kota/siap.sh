#!/usr/bin/env bash
# Enam kota: jana dari pek pemilik, padatkan, dan letak dalam game.
#   tools/kota/siap.sh <folder blender/ salinan pek> <python bpy> <gltf-transform> [0 1 2 3 4 5]
set -euo pipefail
SRC=$1; PY=$2; GT=$3; shift 3
HERE=$(cd "$(dirname "$0")/../.." && pwd)
WORK=${KOTA_WORK:-$(mktemp -d)}
IDS=(kufah makkah basrah damsyik fustat baghdad)
mkdir -p "$WORK" "$HERE/public/models/kota" "$HERE/src/world/kota/data"
one() {
  local id=${IDS[$1]}
  "$PY" "$HERE/tools/kota/bina.py" "$SRC" "$1" "$WORK" > "$WORK/$id.log" 2>&1
  "$GT" meshopt "$WORK/$id.glb" "$HERE/public/models/kota/$id.glb" --level high --quantize-position 16 --quantize-normal 8 --quantize-color 8 --quantize-generic 8 >> "$WORK/$id.log" 2>&1
  cp "$WORK/$id.json" "$HERE/src/world/kota/data/$id.json"
  rm -f "$WORK/$id.glb"
  echo "$id $(stat -c %s "$HERE/public/models/kota/$id.glb") bait"
}
if [ $# -eq 0 ]; then set -- 0 1 2 3 4 5; fi
n=0
for j in "$@"; do one "$j" & n=$((n+1)); if [ $((n % 3)) -eq 0 ]; then wait; fi; done
wait
