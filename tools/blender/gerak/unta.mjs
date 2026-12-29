/*
 * RAWI: badan dan leher unta semasa berjalan dan berlari (27 Dis 2026). Langkah kakinya daripada
 * tools/haiwan/langkah-unta.mjs (24 Dis, tidak diubah); di sini hanya cara badan dan leher ikut langkah itu:
 * leher panjang menghayun ke depan dan ke belakang dua kali setiap gelung, dan gerak itu merambat dari
 * pangkal ke kepala; badan mengiring dan berpusing sedikit ke arah kaki yang memijak.
 *
 *   node tools/blender/gerak/unta.mjs <masuk.glb> <keluar.glb>
 */
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const asal = fileURLToPath(new URL('../../haiwan/langkah-unta.mjs', import.meta.url))
let kod = readFileSync(asal, 'utf8')
const ganti = (a, b) => {
  if (kod.split(a).length !== 2) throw new Error(`langkah-unta.mjs sudah berubah: ${a.slice(0, 60)}`)
  kod = kod.replace(a, b)
}
ganti("const q = rot(Z, roll).multiply(rot(X, pitch))\n  setTurn('pelvis', q)\n  for (const b of ['spine', 'chest', 'hump']) setTurn(b, q)",
  `const q = rot(Z, roll).multiply(rot(X, pitch))
  setTurn('pelvis', rot(Y, sway.pinggul).multiply(q))
  setTurn('spine', q)
  setTurn('chest', rot(Y, -sway.pinggul * 0.6).multiply(q))
  setTurn('hump', rot(Z, roll * 1.25).multiply(rot(X, pitch - sway.bonggol)))`)
ganti('.multiply(rot(Y, sway / 3))', '.multiply(rot(Y, sway.leher / 3))')
ganti('neck: [neck + pump * twice, -neck * 0.4, -neck * 0.3], head: head - pump * twice, sway: 1.5 * Math.sin(w - middle),',
  `neck: [neck + pump * lewat(0), -neck * 0.4 + pump * 0.45 * lewat(0.55), -neck * 0.3 - pump * 0.5 * lewat(1)],
      head: head - pump * 0.75 * lewat(1.1), sway: { leher: 3 * Math.sin(w - middle - 0.5), pinggul: 1.8 * Math.sin(w - middle), bonggol: 0.8 * lewat(0.7) },`)
ganti('const twice = Math.cos(2 * (w - middle))', 'const twice = Math.cos(2 * (w - middle))\n    const lewat = (d) => Math.cos(2 * (w - middle) - 0.6 - d)')
ganti('bob: 0.02, side: 0.035, roll: 1.4, pitch: 0.7, neck: 4, pump: 2.4', 'bob: 0.022, side: 0.042, roll: 2.1, pitch: 1.3, neck: 5, pump: 4.6')
ganti('bob: -0.04, side: 0.03, roll: 1.8, pitch: 1.2, neck: 16, pump: 4', 'bob: -0.04, side: 0.034, roll: 2.6, pitch: 1.9, neck: 18, pump: 6')
const kerja = new URL('../../haiwan/.langkah-unta-kerja.mjs', import.meta.url)
writeFileSync(kerja, kod)
try {
  await import(pathToFileURL(fileURLToPath(kerja)).href)
} finally {
  rmSync(kerja)
}
