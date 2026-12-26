#!/usr/bin/env bash
# Kaabah: lukis sulaman, jadikan tekstur, bina bentuk, padatkan.
#   tools/kota/kaabah/siap.sh <python bpy+numpy+scipy+PIL> <gltf-transform>
# Selepas itu, jika ukuran.py berubah: tools/kota/siap.sh ... 1 (perlanggaran Makkah).
set -euo pipefail
PY=$1; GT=$2
HERE=$(cd "$(dirname "$0")/../../.." && pwd)
W=${KAABAH_WORK:-$(mktemp -d)}
if [ -z "${BENTUK_SAHAJA:-}" ]; then
  node "$HERE/tools/kota/kaabah/lukis.cjs" "$W"
  "$PY" "$HERE/tools/kota/kaabah/olah.py" "$W" "$HERE/public/textures/kota/kaabah"
fi
"$PY" "$HERE/tools/kota/kaabah/bentuk.py" "$W/kaabah.glb"
"$GT" meshopt "$W/kaabah.glb" "$HERE/public/models/kota/kaabah.glb" --level high --quantize-position 16 --quantize-texcoord 14 --quantize-normal 10
ls -l "$HERE/public/models/kota/kaabah.glb"
