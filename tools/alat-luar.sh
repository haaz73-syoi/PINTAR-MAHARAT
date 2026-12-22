#!/usr/bin/env bash
# Muat turun dan pasang penuh alat watak 3D luar ke alat-luar/ (tidak masuk repo: lebih 7 GB).
# Versi dikunci pada commit yang sudah disemak (22 Dis 2026). Sumber: pos Meng To di Threads.
# Guna: bash tools/alat-luar.sh   (perlu git, Node 22+, Python 3.12+)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p alat-luar && cd alat-luar
ambil() { # nama repo commit
  [ -d "$1" ] && return 0
  git init -q "$1" && git -C "$1" fetch -q --depth 1 "https://github.com/$2" "$3" && git -C "$1" checkout -q FETCH_HEAD
}
ambil handcraft kevintngo/handcraft af2c578e6489afe88bf5dcc092a5da5cac11be68
ambil mesh-2-hair vibegameengine/mesh-2-hair c60789fc63832fad98aeb936698229a21e87273e
ambil humanoit azakhary/humanoit c00e22008417296d5a76f9c634ca7b3a8dabbcdd
ambil charbaby directed-games/charbaby cc93f6225e5e929a9e40f76e92c49c9fb28e04a9
ambil mengto-skills mengto/skills e822e1e038c94172ed35ecf986c81249795bb7a8
git -C mesh-2-hair submodule update --init --depth 1 packages/studio-engine
(cd handcraft && npm ci --ignore-scripts && npm run build)          # buka dist/index.html
(cd mesh-2-hair && npm install --ignore-scripts && npx vite build)  # npx vite preview
(cd humanoit && npm ci --ignore-scripts)                            # editor penuh: https://humanoit.dev/editor.html
# charbaby: perlu juga Blender 5.3 + sambungan mpfb, dan di Linux pustaka libegl1 libgles2.
(cd charbaby && python3 -m venv .venv && .venv/bin/pip install -e '.[dev,gpu]')
