#!/usr/bin/env bash
# RAWI: pasang skill yang TIDAK boleh disalin ke dalam repo awam ini (tiada lesen untuk skill itu sendiri).
# Ia diambil terus daripada repo pembuatnya, pada versi yang sudah dibaca, ke folder skill peribadi komputer ini.
# Guna:  bash tools/skill/pasang.sh              Conceptual Smooth Rigging (selamat dijalankan berulang kali)
#        bash tools/skill/pasang.sh motion-lab   data contoh Motion Lab (muat turun ~750 MB, simpan 42 MB; tidak masuk repo)
set -euo pipefail
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
if [ "${1:-}" = motion-lab ]; then
  ML="$(cd "$(dirname "$0")/../.." && pwd)/.claude/skills/motion-lab"
  if [ -f "$ML/fit/rig/mira3/rig.npz" ]; then echo "data Motion Lab sudah ada di $ML/fit"; exit 0; fi
  git clone -q --depth 1 --branch v1.0.0 --no-checkout https://git.patch.gg/blendi/motion-lab.git "$T/m" 2>/dev/null
  [ "$(git -C "$T/m" rev-parse HEAD)" = 7fc0425371abedb0ee3f83027c1f0d1d2f44f523 ] || { echo "versi sumber sudah berubah; pemasangan dibatalkan."; exit 1; }
  git -C "$T/m" archive HEAD fit/rig fit/pose | tar -x -C "$ML"
  echo "data Motion Lab dipasang di $ML/fit (diabaikan oleh git)"; exit 0
fi
NAMA=conceptual-smooth-rigging
REPO=https://github.com/gokayfem/conceptual-smooth-rigging.git
VERSI=82c346f   # versi yang dibaca dan diuji pada 27 Dis 2026; baca semula sebelum menukarnya
KE="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}/$NAMA"
if [ -f "$KE/.versi" ] && [ "$(cat "$KE/.versi")" = "$VERSI" ]; then echo "$NAMA sudah dipasang ($VERSI) di $KE"; exit 0; fi
if [ -e "$KE" ] && [ ! -f "$KE/.versi" ]; then echo "$KE sudah ada dan bukan dipasang oleh skrip ini; tidak disentuh."; exit 1; fi
git clone -q "$REPO" "$T/r"
git -C "$T/r" -c advice.detachedHead=false checkout -q "$VERSI"
[ -f "$T/r/skills/$NAMA/SKILL.md" ] || { echo "SKILL.md tiada dalam repo sumber; pemasangan dibatalkan."; exit 1; }
mkdir -p "$KE"
cp -R "$T/r/skills/$NAMA/." "$KE/"
echo "$VERSI" > "$KE/.versi"
echo "$NAMA dipasang ($VERSI) di $KE. Mulakan semula Claude Code supaya ia muncul."
