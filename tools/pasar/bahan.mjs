/*
 * Topeng bahan pasar. Model pasar pemilik (pasar.glb) hanya membawa warna palet: kayu, kain, plaster dan tembikar
 * semuanya satu bahan. Alat ini mengenal setiap keping bersambung (warna + saiz), kemudian menulis dua atribut bucu:
 *   _BAHAN  (u8 x4)  jenis/8, nombor rawak keping, teduh (0 terbuka .. 1 tertutup), tinggi dari tapak bakul atau tempayan (0..1 m)
 *   _ARAH   (i8 x4)  kayu, kain, daun: arah panjang keping. Bakul, tempayan: arah keluar dari paksinya.
 *           w: cahaya 14 pelita kedai yang sampai ke situ (punca kuasa dua, 1 = LAMPU_PENUH)
 * Benda bulat (tempayan, botol, bakul, buah) mendapat normal licin, supaya sisinya tidak nampak bersegi-segi.
 * Kedudukan, warna, UV dan bilangan segi tiga tidak disentuh; alat menolak menulis jika berubah.
 * Guna: GT=<folder gltf-transform> node tools/pasar/bahan.mjs <masuk.glb> <keluar.glb>
 */
import { createRequire } from 'module'
import fs from 'fs'
import path from 'path'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
const need = createRequire(path.join(process.env.GT ?? process.cwd(), 'x.js'))
const load = (n) => import(need.resolve(n))
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS, EXTMeshoptCompression } = await load('@gltf-transform/extensions')
const { MeshoptDecoder, MeshoptEncoder } = await load('meshoptimizer')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const [masuk, keluar] = process.argv.slice(2)

const [DINDING, KAYU, KAIN, BAKUL, TEMBIKAR, DAUN, KACA] = [0, 1, 2, 3, 4, 5, 6]
/** Petak palet (0..255) yang seluruhnya satu bahan. Yang lain: plaster, batu, logam dan barang kecil (0). */
const PALET = { 157: KAYU, 161: KAYU, 225: KAYU, 58: KAYU, 229: KAYU, 66: KAYU, 106: KAIN, 110: KAIN, 114: KAIN, 122: KAIN, 118: KAIN, 197: KAIN, 54: DAUN, 169: DAUN, 173: DAUN }
function jenis(c, [x, y, z], bawah) {
  const bulat = Math.abs(x - z) < 0.12 * Math.max(x, z)
  // Tempayan di lantai, periuk dan kendi di kaunter.
  if ((c === 118 || c === 141) && bulat && bawah < 0.05 && y > 0.5 && y < 0.8) return TEMBIKAR
  if ([2, 205].includes(c) && bulat && y > 0.17 && y > x * 0.75) return TEMBIKAR
  // Botol minyak wangi dan periuk berlicau.
  if (c === 70 || ([189, 185, 102, 50, 181].includes(c) && bulat && y > 0.12 && y > x * 0.75)) return KACA
  if (c === 185 && bulat && x > 0.4) return BAKUL
  // Alas kain di atas bakul.
  if (c === 50 && bulat && x > 0.4) return KAIN
  // Kain berlipat dan kain bergantung di kedai kain.
  if ([102, 185, 189].includes(c) && ((x > 0.6 && x < 0.8 && z > 0.4) || y > 1.2)) return KAIN
  return PALET[c] ?? DINDING
}

const doc = await io.read(masuk)
const node = doc.getRoot().listNodes().find((n) => n.getName() === 'Pasar_adobe')
const prim = node.getMesh().listPrimitives()[0]
const P = prim.getAttribute('POSITION'), Nn = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices().getArray()
const N = P.getCount(), s = node.getScale()[0], t = node.getTranslation()
const kedudukan = new Float32Array(N * 3), normal = new Float32Array(N * 3), warna = new Uint8Array(N)
const q = []
for (let i = 0; i < N; i++) {
  P.getElement(i, q); for (let k = 0; k < 3; k++) kedudukan[i * 3 + k] = q[k] * s + t[k]
  Nn.getElement(i, q); const l = Math.hypot(...q.slice(0, 3)) || 1; for (let k = 0; k < 3; k++) normal[i * 3 + k] = q[k] / l
  U.getElement(i, q); warna[i] = Math.floor(q[0] * 256)
}

/* Keping bersambung: bucu yang sama tempat dan sama warna ialah satu. */
const id = new Map(), siapa = new Int32Array(N), bapa = []
for (let i = 0; i < N; i++) {
  const k = `${warna[i]}:${[0, 1, 2].map((v) => Math.round(kedudukan[i * 3 + v] * 2000))}`
  if (!id.has(k)) { id.set(k, bapa.length); bapa.push(bapa.length) }
  siapa[i] = id.get(k)
}
const cari = (a) => { while (bapa[a] !== a) a = bapa[a] = bapa[bapa[a]]; return a }
for (let i = 0; i < I.length; i += 3) for (const k of [1, 2]) { const a = cari(siapa[I[i]]), b = cari(siapa[I[i + k]]); if (a !== b) bapa[b] = a }
const keping = new Map()
for (let i = 0; i < N; i++) { const r = cari(siapa[i]); if (!keping.has(r)) keping.set(r, []); keping.get(r).push(i) }

/* Teduh: berapa banyak langit yang tertutup, cahaya masih tembus separuh melalui kain dan daun. */
const g = new THREE.BufferGeometry()
g.setAttribute('position', new THREE.BufferAttribute(kedudukan, 3))
g.setIndex(new THREE.BufferAttribute(Uint32Array.from(I), 1))
const bahan = new Uint8Array(N * 4), arah = new Int8Array(N * 4)
const kira = {}
let nombor = 0
for (const L of keping.values()) {
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], c = [0, 0, 0]
  for (const i of L) for (let k = 0; k < 3; k++) { const v = kedudukan[i * 3 + k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); c[k] += v / L.length }
  const j = jenis(warna[L[0]], [0, 1, 2].map((k) => hi[k] - lo[k]), lo[1])
  kira[j] = (kira[j] ?? 0) + 1
  // Arah panjang keping: paksi utama (kuasa berulang pada kovarians).
  let d = [0.21, 0.93, 0.3]
  if (j === KAYU || j === KAIN || j === DAUN) {
    const m = [0, 0, 0, 0, 0, 0, 0, 0, 0]
    for (const i of L) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) m[a * 3 + b] += (kedudukan[i * 3 + a] - c[a]) * (kedudukan[i * 3 + b] - c[b])
    for (let k = 0; k < 60; k++) { const w = [0, 1, 2].map((a) => m[a * 3] * d[0] + m[a * 3 + 1] * d[1] + m[a * 3 + 2] * d[2]); const l = Math.hypot(...w) || 1; d = w.map((v) => v / l) }
  }
  // (Batang kurma berlapis-lapis: setiap gelang tetap berdiri.)
  if (warna[L[0]] === 66) d = [0, 1, 0]
  const rawak = Math.floor(((Math.sin(++nombor * 12.9898) * 43758.5453) % 1 + 1) % 1 * 255)
  const tengah = [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2]
  for (const i of L) {
    let a = d
    if (j === BAKUL || j === TEMBIKAR || j === KACA) { const x = kedudukan[i * 3] - tengah[0], z = kedudukan[i * 3 + 2] - tengah[1], l = Math.hypot(x, z); a = l < 1e-3 ? [0, 0, 0] : [x / l, 0, z / l] }
    bahan[i * 4] = j * 32
    bahan[i * 4 + 1] = rawak
    if (j === BAKUL || j === TEMBIKAR) bahan[i * 4 + 3] = Math.round(Math.min(1, kedudukan[i * 3 + 1] - lo[1]) * 255)
    for (let k = 0; k < 3; k++) arah[i * 4 + k] = Math.round(a[k] * 127)
  }
}
console.log('keping', keping.size, 'jenis', kira)

/* Normal licin bagi benda bulat: purata muka yang bertemu, kecuali di bucu tajam (bibir, leher). */
const BUAH = new Set([62, 165, 217, 221, 78, 181, 205])
let licin = 0
{
  const muka = [], ikut = new Map(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), a = new THREE.Vector3()
  const v = (i) => new THREE.Vector3().fromArray(kedudukan, i * 3)
  for (let i = 0; i < I.length; i += 3) {
    const [p, q, r] = [v(I[i]), v(I[i + 1]), v(I[i + 2])]
    e1.subVectors(q, p); e2.subVectors(r, p)
    a.crossVectors(e1, e2)
    muka.push(a.clone())
    for (let k = 0; k < 3; k++) { const w = siapa[I[i + k]]; if (!ikut.has(w)) ikut.set(w, []); ikut.get(w).push(i / 3) }
  }
  const asal = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3()
  for (let i = 0; i < N; i++) {
    const j = bahan[i * 4] / 32
    const buah = BUAH.has(warna[i]) && j === DINDING
    if (![BAKUL, TEMBIKAR, KACA].includes(j) && !buah) continue
    asal.fromArray(normal, i * 3)
    const had = Math.cos(((buah ? 80 : 52) * Math.PI) / 180)
    n.set(0, 0, 0)
    for (const f of ikut.get(siapa[i])) { m.copy(muka[f]); const l = m.length(); if (l > 1e-10 && m.dot(asal) / l > had) n.add(m) }
    if (n.lengthSq() < 1e-14) continue
    n.normalize()
    n.toArray(normal, i * 3)
    Nn.setElement(i, [n.x, n.y, n.z, 0].slice(0, Nn.getElementSize()))
    licin++
  }
}
console.log('normal licin', licin)

const bvh = new MeshBVH(g, { indirect: true })
const SINAR = +(process.env.SINAR ?? 40), JAUH = 5
const titik = Array.from({ length: SINAR }, (_, k) => { const r = Math.sqrt((k + 0.5) / SINAR), a = k * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)] })
/* Pelita kedai: pusat setiap kaca yang menyala. */
const nyala = doc.getRoot().listNodes().find((x) => x.getName() === 'Pasar_Cahaya madu')
const pelita = []
{
  const p = nyala.getMesh().listPrimitives()[0].getAttribute('POSITION'), z = nyala.getScale()[0], g0 = nyala.getTranslation(), e = []
  for (let i = 0; i < p.getCount(); i++) {
    p.getElement(i, e)
    const w = [0, 1, 2].map((k) => e[k] * z + g0[k])
    let l = pelita.find((v) => Math.hypot(v.lo[0] - w[0], v.lo[2] - w[2]) < 0.6)
    if (!l) pelita.push((l = { lo: [...w], hi: [...w] }))
    for (let k = 0; k < 3; k++) { l.lo[k] = Math.min(l.lo[k], w[k]); l.hi[k] = Math.max(l.hi[k], w[k]) }
  }
  for (const l of pelita) l.o = new THREE.Vector3(...[0, 1, 2].map((k) => (l.lo[k] + l.hi[k]) / 2))
}
console.log('pelita', pelita.length, pelita.slice(0, 2).map((l) => l.o.toArray().map((v) => +v.toFixed(2)).join(',')))
const LAMPU_PENUH = 3, CAPAI = 6.5
const ke = new THREE.Vector3()
/** Cahaya pelita di satu bucu: lembut di sisi, hilang di sebalik dinding dan kain. */
function lampu(o, n) {
  let e = 0
  for (const l of pelita) {
    ke.subVectors(l.o, o)
    const d = ke.length()
    if (d > CAPAI) continue
    ke.divideScalar(d)
    const muka = Math.max(0, 0.22 + 0.78 * n.dot(ke))
    if (muka === 0) continue
    ray.origin.copy(o).addScaledVector(n, 0.015)
    ray.direction.copy(ke)
    if (d > 0.34 && bvh.raycastFirst(ray, THREE.DoubleSide, 0, d - 0.32)) continue
    e += (muka * (1 - (d / CAPAI) ** 2) ** 2) / (d * d + 0.12)
  }
  return Math.min(1, Math.sqrt(e / LAMPU_PENUH))
}
const ray = new THREE.Ray(), n = new THREE.Vector3(), tx = new THREE.Vector3(), ty = new THREE.Vector3(), o = new THREE.Vector3()
const sudah = new Map()
for (let i = 0; i < N; i++) {
  n.fromArray(normal, i * 3)
  o.fromArray(kedudukan, i * 3)
  const k = `${Math.round(o.x * 200)},${Math.round(o.y * 200)},${Math.round(o.z * 200)},${Math.round(n.x * 6)},${Math.round(n.y * 6)},${Math.round(n.z * 6)}`
  let teduh = sudah.get(k)
  if (teduh === undefined) {
    tx.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(); ty.crossVectors(n, tx)
    ray.origin.copy(o).addScaledVector(n, 0.012)
    teduh = 0
    for (const [a, b, c] of titik) {
      ray.direction.set(0, 0, 0).addScaledVector(tx, a).addScaledVector(ty, b).addScaledVector(n, c).normalize()
      const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, JAUH)
      if (!h) continue
      const j = bahan[h.face.a * 4] / 32
      teduh += (1 - (h.distance / JAUH) ** 2) * (j === KAIN ? 0.55 : j === DAUN ? 0.6 : 1)
    }
    teduh = [teduh / SINAR, lampu(o, n)]
    sudah.set(k, teduh)
  }
  bahan[i * 4 + 2] = Math.min(255, Math.round(teduh[0] * 32) * 8)
  arah[i * 4 + 3] = Math.min(127, Math.round(teduh[1] * 32) * 4)
}

const buf = doc.getRoot().listBuffers()[0]
prim.setAttribute('_BAHAN', doc.createAccessor('bahan').setType('VEC4').setArray(bahan).setNormalized(true).setBuffer(buf))
prim.setAttribute('_ARAH', doc.createAccessor('arah').setType('VEC4').setArray(arah).setNormalized(true).setBuffer(buf))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write(keluar, doc)

// Semak: fail yang ditulis mesti sama bentuk, warna dan urutan.
const baru = (await io.read(keluar)).getRoot().listNodes().find((x) => x.getName() === 'Pasar_adobe')
const p2 = baru.getMesh().listPrimitives()[0]
const sama = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
// (Mampatan boleh memusingkan urutan tiga bucu dalam satu segi tiga; segi tiga itu tetap sama.)
const pusing = (x) => { const y = Array.from(x); for (let i = 0; i < y.length; i += 3) { const [a, b, c] = y.slice(i, i + 3); const t = a === b || b === c || a === c ? [a, b, c].sort((p, q) => p - q) : a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b]; for (let k = 0; k < 3; k++) y[i + k] = t[k] } return y }
const semak = {
  kedudukan: sama(p2.getAttribute('POSITION').getArray(), P.getArray()),
  normal: sama(p2.getAttribute('NORMAL').getArray(), Nn.getArray()),
  uv: sama(p2.getAttribute('TEXCOORD_0').getArray(), U.getArray()),
  segi: sama(pusing(p2.getIndices().getArray()), pusing(I)),
  bahan: sama(p2.getAttribute('_BAHAN').getArray(), bahan),
  arah: sama(p2.getAttribute('_ARAH').getArray(), arah),
}
const ok = Object.values(semak).every(Boolean)
if (!ok) console.log(semak)
console.log(ok ? 'SAMA' : 'BERUBAH', 'segi', I.length / 3, 'saiz', fs.statSync(masuk).size, '->', fs.statSync(keluar).size)
if (!ok) { fs.unlinkSync(keluar); process.exit(1) }
