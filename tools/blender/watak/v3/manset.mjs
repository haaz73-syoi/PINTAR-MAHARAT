/*
 * Asiah: manset (lengan dalam) gelap di dalam lengan baju. Tangan v2 berakhir begitu sahaja di hujung lengan baju yang lebar,
 * jadi apabila lengan diangkat, lengan baju nampak kosong dan tangan nampak terputus. Manset menyambung pergelangan ke lengan baju.
 * Tiada bentuk sedia ada diubah: satu bahagian kecil ditambah, ikut rangka yang sama.
 * Guna: node manset.mjs <asiah-v3.glb> <keluar.glb>   (perlu GT, seperti tools/blender/gerak/tampal.mjs)
 */
import { createRequire } from 'module'
import path from 'path'
const need = createRequire(path.join(process.env.GT ?? process.cwd(), 'x.js'))
const load = (n) => import(need.resolve(n))
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS, EXTMeshoptCompression } = await load('@gltf-transform/extensions')
const { MeshoptDecoder, MeshoptEncoder } = await load('meshoptimizer')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const [masuk, keluar] = process.argv.slice(2)
const doc = await io.read(masuk), root = doc.getRoot(), mesh = root.listMeshes()[0]
if (mesh.listPrimitives().some((p) => p.getMaterial().getName() === 'Manset')) throw new Error('manset sudah ada')
const skin = root.listSkins()[0], sendi = skin.listJoints().map((j) => j.getName()), ibm = skin.getInverseBindMatrices()
const V = { sub: (a, b) => a.map((v, i) => v - b[i]), add: (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
V.unit = (a) => a.map((v) => v / Math.hypot(...a))
const pangkal = (nama) => { // tempat tulang dalam ruang jala
  const m = ibm.getElement(sendi.indexOf(nama), []), a = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]], b = [-m[12], -m[13], -m[14]]
  const det = (q) => V.dot(q[0], V.x(q[1], q[2])), D = det(a)
  return [0, 1, 2].map((k) => det(a.map((r, i) => r.map((v, j) => (j === k ? b[i] : v)))) / D)
}
const titik = (bahan) => { const p = mesh.listPrimitives().find((q) => q.getMaterial().getName() === bahan), P = p.getAttribute('POSITION'); return { P: Array.from({ length: P.getCount() }, (_, i) => P.getElement(i, [])) } }
const kulit = titik('Kulit').P, baju = titik('Watak').P
const N = 18, GELANG = [0.8, 0.86, 0.93, 1.0, 1.07, 1.17] // jarak dari siku; pergelangan = 1
const pos = [], sendiV = [], berat = [], idx = []
for (const s of ['L', 'R']) {
  const E = pangkal('forearm.' + s), W = pangkal('hand.' + s), d = V.sub(W, E), L = Math.hypot(...d), u = V.unit(d)
  const e1 = V.unit(V.x(u, [0, 0, 1])), e2 = V.x(u, e1)
  // keratan rentas: pusat, dan jejari bagi setiap arah
  const keratan = (P, t0, t1, had, pusat, pilih) => {
    const q = P.map((v) => V.sub(v, E)).filter((v) => { const t = V.dot(v, u) / L; return t > t0 && t < t1 && Math.hypot(V.dot(v, e1), V.dot(v, e2)) < had * L }).map((v) => [V.dot(v, e1), V.dot(v, e2)])
    const c = pusat ?? [0, 1].map((k) => (Math.min(...q.map((v) => v[k])) + Math.max(...q.map((v) => v[k]))) / 2)
    const r = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * Math.PI, w = 0.35; const z = q.map((v) => [v[0] - c[0], v[1] - c[1]]).filter((v) => Math.abs(Math.atan2(Math.sin(Math.atan2(v[1], v[0]) - a), Math.cos(Math.atan2(v[1], v[0]) - a))) < w).map((v) => Math.hypot(...v)); return z.length ? pilih(z) : null })
    const ada = r.filter((x) => x != null), purata = ada.reduce((x, y) => x + y, 0) / ada.length
    const isi = r.map((x) => x ?? purata)
    return { c, r: isi.map((x, i) => (isi[(i + N - 1) % N] + x * 2 + isi[(i + 1) % N]) / 4) }
  }
  const tangan = keratan(kulit, 0.98, 1.16, 0.4, null, (z) => Math.max(...z))
  // lengan baju pada jarak t: permukaan luar bagi setiap arah; manset sentiasa di dalamnya
  const baju_ = GELANG.map((t) => keratan(baju, t - 0.1, Math.min(1.24, t + 0.1), 0.45, [0, 0], (z) => Math.max(...z)).r)
  const lengan = { r: baju_[0] }
  console.log(s, 'pusat tangan', tangan.c.map((x) => (x / L).toFixed(2)).join(), 'jejari', tangan.r.map((x) => (x / L).toFixed(2)).join(' '), '| lengan baju', lengan.r.map((x) => (x / L).toFixed(2)).join(' '))
  const mula = pos.length / 3
  GELANG.forEach((t, g) => {
    const k = Math.min(1, g / 3), h = k * k * (3 - 2 * k) // 0 = rapat dengan lengan baju, 1 = pergelangan
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 2 * Math.PI, r = lengan.r[i] * 0.9 * (1 - h) + tangan.r[i] * (g === GELANG.length - 1 ? 1.05 : 1.1) * h
      let x = tangan.c[0] * h + Math.cos(a) * r, y = tangan.c[1] * h + Math.sin(a) * r
      const jauh = Math.hypot(x, y), arah = ((Math.atan2(y, x) / (2 * Math.PI)) * N + N) % N, had = Math.min(baju_[g][Math.floor(arah) % N], baju_[g][Math.ceil(arah) % N]) * (t > 1.1 ? 1 : 0.88)
      if (jauh > had) { x *= had / jauh; y *= had / jauh }
      const p = V.add(V.add(V.add(E, u, t * L), e1, x), e2, y)
      pos.push(...p)
      const b = Math.max(0, Math.min(1, (t - 0.8) / 0.22))
      sendiV.push(sendi.indexOf('forearm.' + s), sendi.indexOf('hand.' + s), 0, 0); berat.push(1 - b, b, 0, 0)
    }
  })
  for (let g = 0; g < GELANG.length - 1; g++) for (let i = 0; i < N; i++) { const a = mula + g * N + i, b = mula + g * N + ((i + 1) % N); idx.push(a, b, a + N, b, b + N, a + N) }
}
const nor = new Float32Array(pos.length)
for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = idx.slice(i, i + 3).map((k) => pos.slice(k * 3, k * 3 + 3)); const n = V.x(V.sub(b, a), V.sub(c, a)); for (const k of idx.slice(i, i + 3)) n.forEach((v, j) => (nor[k * 3 + j] += v)) }
// arah luar: jauh dari pusat gelang masing-masing
for (let g = 0; g < pos.length / 3 / N; g++) { const c = [0, 1, 2].map((j) => { let s = 0; for (let i = 0; i < N; i++) s += pos[(g * N + i) * 3 + j]; return s / N }); for (let i = 0; i < N; i++) { const o = (g * N + i) * 3; let n = V.unit([nor[o], nor[o + 1], nor[o + 2]]); if (V.dot(n, V.sub(pos.slice(o, o + 3), c)) < 0) n = n.map((v) => -v); nor.set(n, o) } }
const buf = root.listBuffers()[0], acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf)
const bahan = doc.createMaterial('Manset').setBaseColorFactor([0.0137, 0.0144, 0.0252, 1]).setRoughnessFactor(0.92).setMetallicFactor(0).setDoubleSided(true)
mesh.addPrimitive(doc.createPrimitive().setMaterial(bahan).setIndices(acc('SCALAR', new Uint16Array(idx))).setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', nor)).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(sendiV))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(berat))))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write(keluar, doc)
console.log('titik manset', pos.length / 3, 'segi tiga', idx.length / 3)
