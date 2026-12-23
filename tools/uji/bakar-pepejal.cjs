// Dari hasil imbasan (imbas-pepejal.cjs), buat kotak pepejal bagi bahagian model Blender yang belum ada perlanggaran:
//   node tools/uji/bakar-pepejal.cjs imbas.json  ->  src/world/madinah/pepejal-tambahan.json  (sentimeter: minX, minZ, maxX, maxZ)
const fs = require('fs'), path = require('path')
const CELL = 0.15
// Pokok sayur kebun, tangga dan daun kurma sengaja dibiar lembut.
const TAKE = /Quba|Baqi|Scene\/|Pasar|Wuduk|^kebun\|/, SKIP = /Salim|tanaman/
const { titik } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const cells = new Map()
for (const [x, z, , who] of titik) if (TAKE.test(who) && !SKIP.test(who)) cells.set(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`, [Math.floor(x / CELL), Math.floor(z / CELL)])
// Lubang satu petak antara dua petak pepejal ditutup.
for (const [i, j] of [...cells.values()]) for (const [a, b] of [[1, 0], [0, 1]]) if (cells.has(`${i + 2 * a},${j + 2 * b}`)) cells.set(`${i + a},${j + b}`, [i + a, j + b])
const left = new Set(cells.keys()), out = []
for (const [i, j] of [...cells.values()].sort((p, q) => p[1] - q[1] || p[0] - q[0])) {
  if (!left.has(`${i},${j}`)) continue
  const grow = (first) => { let w = 1, d = 1
    const wide = () => { while ([...Array(d)].every((_, k) => left.has(`${i + w},${j + k}`))) w++ }
    const deep = () => { while ([...Array(w)].every((_, k) => left.has(`${i + k},${j + d}`))) d++ }
    if (first) { wide(); deep() } else { deep(); wide() } return [w, d] }
  const [p, q] = [grow(true), grow(false)], [w, d] = p[0] * p[1] >= q[0] * q[1] ? p : q
  for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) left.delete(`${i + a},${j + b}`)
  out.push([i, j, i + w, j + d].map((v) => Math.round(v * CELL * 100)))
}
const dest = path.join(__dirname, '../../src/world/madinah/pepejal-tambahan.json')
const old = process.argv[3] === 'tambah' ? JSON.parse(fs.readFileSync(dest, 'utf8')).boxes : []
fs.writeFileSync(dest, JSON.stringify({ _nota: 'Dijana oleh tools/uji/bakar-pepejal.cjs. Jangan sunting dengan tangan.', boxes: [...old, ...out] }))
console.log(cells.size, 'petak ->', out.length, 'kotak baharu, jumlah', old.length + out.length)
