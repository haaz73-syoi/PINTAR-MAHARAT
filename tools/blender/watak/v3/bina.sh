#!/bin/bash
# Guna: PY=<python dengan bpy> GT=<gltf-transform> bash bina.sh <watak> <asal.glb tidak dimampat> <folder kerja>
set -e
D=$(cd "$(dirname "$0")" && pwd); W=$1; A=$2; K=$3; T=$D/../..
cd "$D"
$PY rangka.py "$W" "$A" "$K/$W-rangka.glb" "$K/$W.json"
$PY gerak.py "$K/$W-rangka.glb" "$K/$W-gerak.glb" "$K/$W.json" "$T/watak/animate_v2.py" "$T/npc/warga_gerak.py"
$PY cantum.py "$K/$W-rangka.glb" "$K/$W-gerak.glb" "$K/$W-penuh.glb"
$GT meshopt "$K/$W-penuh.glb" "$D/../../../../public/models/watak/$W-v3.glb" --level medium
