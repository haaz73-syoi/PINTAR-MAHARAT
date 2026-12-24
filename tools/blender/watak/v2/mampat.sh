#!/bin/bash
# mampat: masuk.glb keluar.glb
set -e; T=${GLTF:-gltf-transform}; d=$(mktemp -d)
$T webp "$1" $d/a.glb --quality 88 --slots "baseColorTexture" >/dev/null; $T webp $d/a.glb $d/b.glb --quality 80 --slots "normalTexture" >/dev/null
$T quantize $d/b.glb $d/c.glb --pattern "^(NORMAL|TEXCOORD|WEIGHTS|JOINTS)(_\d+)?$" >/dev/null; cp $d/c.glb "$2"; rm -r $d; ls -la "$2"; $T inspect "$2" 2>/dev/null | grep -a "KHR\|EXT\|image/" | cut -c1-170
# langkah akhir: geometri dimampatkan (fail jadi lebih kurang satu pertiga)
$T meshopt "$2" "$2.m.glb" --level medium >/dev/null && mv "$2.m.glb" "$2"; ls -la "$2"
