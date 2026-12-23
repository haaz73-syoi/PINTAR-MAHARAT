#!/bin/sh
# Mampatkan satu watak untuk permainan. Guna: kemas.sh <folder keluar warga.py> <nama> <folder tujuan> <gltf-transform> <python>
# Warna 2048 px, normal 1024, kasar 512 (WebP); bentuk dan gerak meshopt.
set -e
D=$1; N=$2; T=$3; G=$4; P=$5; W=$(mktemp -d)
$G resize "$D/$N-gerak.glb" "$W/a.glb" --pattern "*normal*" --width 1024 --height 1024 >/dev/null
$G resize "$W/a.glb" "$W/b.glb" --pattern "*kasar*" --width 512 --height 512 >/dev/null
$G webp "$W/b.glb" "$W/c.glb" --quality 86 >/dev/null
$G resample "$W/c.glb" "$W/d.glb" >/dev/null
$G meshopt "$W/d.glb" "$T/$N.glb" --quantization-volume scene >/dev/null
"$P" -I - "$D" "$N" "$T" <<'PY'
import json, sys
import numpy as np
from PIL import Image
d, n, t = sys.argv[1:]
m = Image.open(f"{d}/{n}-topeng.png").convert("RGB")
m.save(f"{t}/{n}-topeng.webp", lossless=True)
c = np.asarray(Image.open(f"{d}/{n}-warna.png").convert("RGB").resize(m.size, Image.BOX)) / 255.0
lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
lum = lin @ np.array([0.2126, 0.7152, 0.0722])
a = np.asarray(m) / 255.0
out = [round(float(lum[a[..., k] > 0.9].mean()), 4) if (a[..., k] > 0.9).any() else 0.2 for k in range(3)]
print(json.dumps({n: {"terang": out}}))
PY
rm -r "$W"
