/*
 * Hamzah, Idris, Umar: seluar (sirwal) di dalam jubah. Kaki v2 berakhir di tengah betis, jadi apabila jubah terangkat semasa lari,
 * kaki nampak terpotong seperti batang kayu. Dua tiub kecil menyambung betis ke paha dan membengkok di lutut.
 * Tiada bentuk sedia ada diubah: satu bahagian ditambah, ikut rangka yang sama.
 * Warnanya warna jubah sendiri (median tekstur di bahagian depan), kerana lutut kadang-kadang menolak keluar melalui kain depan:
 * dengan warna yang sama ia kelihatan seperti lipatan kain. Paha dibuat nipis atas sebab yang sama.
 *   hamzah 0.585,0.288,0.106   idris 0.172,0.047,0.011   umar 0.472,0.214,0.062
 * Guna: node seluar.mjs <watak-v3.glb> <keluar.glb> <merah,hijau,biru linear>   (perlu GT, seperti tools/blender/gerak/tampal.mjs)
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
const [masuk, keluar, warna] = process.argv.slice(2)
const doc = await io.read(masuk), root = doc.getRoot(), mesh = root.listMeshes()[0]
if (root.listMaterials().some((m) => m.getName() === 'Seluar')) throw new Error('seluar sudah ada')
const skin = root.listSkins()[0], sendi = skin.listJoints().map((j) => j.getName()), ibm = skin.getInverseBindMatrices()
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((v) => v / Math.hypot(...a))
const pangkal = (nama) => { // tempat tulang dalam ruang jala
  const m = ibm.getElement(sendi.indexOf(nama), []), a = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]], b = [-m[12], -m[13], -m[14]]
  const det = (q) => dot(q[0], silang(q[1], q[2])), D = det(a)
  return [0, 1, 2].map((k) => det(a.map((r, i) => r.map((v, j) => (j === k ? b[i] : v)))) / D)
}
const prim = mesh.listPrimitives()[0], P = prim.getAttribute('POSITION'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0')
const N = 14, pos = [], js = [], ws = [], idx = [], nor = []
for (const s of ['L', 'R']) {
  const paha = pangkal('thigh.' + s), lutut = pangkal('shin.' + s), buku = pangkal('foot.' + s), iB = sendi.indexOf('shin.' + s), iP = sendi.indexOf('thigh.' + s)
  const L = Math.hypot(...sub(buku, lutut)), u = unit(sub(buku, lutut)), e1 = unit(silang(u, [0, 0, 1])), e2 = silang(u, e1)
  // betis sedia ada: pusat dan jejari di bahagian atasnya
  const q = []
  for (let i = 0; i < P.getCount(); i++) {
    const w = W.getElement(i, []), j = J.getElement(i, []); if (j[w.indexOf(Math.max(...w))] !== iB) continue
    const v = sub(P.getElement(i, []), lutut), t = dot(v, u) / L, x = dot(v, e1), y = dot(v, e2)
    if (t > 0.3 && t < 0.78 && Math.hypot(x, y) < 0.22 * L) q.push([x, y])
  }
  const c = [0, 1].map((k) => (Math.min(...q.map((v) => v[k])) + Math.max(...q.map((v) => v[k]))) / 2), r = Math.max(...q.map((v) => Math.hypot(v[0] - c[0], v[1] - c[1])))
  console.log(s, 'titik betis', q.length, 'pusat', c.map((v) => (v / L).toFixed(3)).join(), 'jejari', (r / L).toFixed(3))
  // [pusat, jejari, berat paha]
  const betis = (t, k, b) => [add(add(add(lutut, u, t * L), e1, c[0] * Math.min(1, t / 0.4)), e2, c[1] * Math.min(1, t / 0.4)), k, b]
  const atas = (t, k, b) => [add(paha, sub(lutut, paha), t), k, b]
  const gelang = [betis(0.72, r * 1.1, 0), betis(0.7, r * 1.2, 0), betis(0.5, r * 1.2, 0), betis(0.28, r * 1.15, 0.02), betis(0.1, r * 1.05, 0.25), atas(1, r, 0.5), atas(0.9, r * 0.95, 0.78), atas(0.75, r * 0.8, 0.98), atas(0.6, r * 0.5, 1)]
  const mula = pos.length / 3
  for (const [p, k, b] of gelang) for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * Math.PI, n = add(e1.map((v) => v * Math.cos(a)), e2, Math.sin(a))
    pos.push(...add(p, n, k)); nor.push(...n); js.push(iB, iP, 0, 0); ws.push(1 - b, b, 0, 0)
  }
  for (let g = 0; g < gelang.length - 1; g++) for (let i = 0; i < N; i++) { const a = mula + g * N + i, b = mula + g * N + ((i + 1) % N); idx.push(a, b, a + N, b, b + N, a + N) }
}
const buf = root.listBuffers()[0], acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf)
const bahan = doc.createMaterial('Seluar').setBaseColorFactor([...warna.split(',').map(Number), 1]).setRoughnessFactor(0.95).setMetallicFactor(0).setDoubleSided(true)
mesh.addPrimitive(doc.createPrimitive().setMaterial(bahan).setIndices(acc('SCALAR', new Uint16Array(idx))).setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nor))).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(js))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(ws))))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write(keluar, doc)
console.log('titik seluar', pos.length / 3)
