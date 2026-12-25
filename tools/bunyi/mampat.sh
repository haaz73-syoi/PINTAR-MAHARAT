#!/bin/bash
# RAWI: .wav -> .mp3 (semua pelayar, termasuk Safari). Guna: mampat.sh <folder .wav> <folder keluar> [kadar, lalai 64k]
set -e
mkdir -p "$2"
for f in "$1"/*.wav; do
  ffmpeg -v error -y -i "$f" -ac 1 -codec:a libmp3lame -b:a "${3:-64k}" -map_metadata -1 -write_xing 1 "$2/$(basename "${f%.wav}").mp3"
done
du -bc "$2"/*.mp3 | tail -20
