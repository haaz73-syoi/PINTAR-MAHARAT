/*
 * Tulang jari untuk empat watak (pemilik, 27 Dis 2026: "cuba time lari tangan genggam").
 * Patung asal tiada tulang jari: seluruh tangan ikut satu tulang (hand). Alat ini menambah tiga sendi untuk jari
 * (jari1 buku jari, jari2, jari3) dan dua untuk ibu jari (ibu1 pangkal, ibu2), kemudian menulis genggaman ke dalam klip
 * Jog dan Run sahaja. Bentuk, tekstur dan klip lain tidak disentuh: tanpa genggaman, tangan sama seperti asal.
 * Selepas klip Jog atau Run dibakar semula dengan tampal.mjs, jalankan alat ini sekali lagi ke atas fail itu.
 * Guna: GT=<folder gltf-transform> node jari.mjs <masuk.glb> <keluar.glb> <watak>
 */
import { createRequire } from 'module'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
const need = createRequire(path.join(process.env.GT ?? process.cwd(), 'x.js'))
const load = (n) => import(need.resolve(n))
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS, EXTMeshoptCompression } = await load('@gltf-transform/extensions')
const { MeshoptDecoder, MeshoptEncoder } = await load('meshoptimizer')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const [masuk, keluar, watak] = process.argv.slice(2)

/** Darjah: jari [buku, tengah, hujung] ke arah tapak tangan; ibu [menjauhi tapak, menyilang jari, bengkok]. sendi: letak di sepanjang tangan (0 pergelangan, 1 hujung jari). */
const GENGGAM = {
  hamzah: { jari: [72, 92, 40], ibu: [38, 12, 15], sendi: [0.52, 0.74, 0.88] },
  idris: { jari: [74, 88, 50], ibu: [22, 40, 50], sendi: [0.52, 0.73, 0.87] },
  umar: { jari: [70, 85, 40], ibu: [30, 15, 25], sendi: [0.52, 0.74, 0.88] },
  asiah: { jari: [82, 105, 65], ibu: [35, 35, 40], sendi: [0.5, 0.72, 0.86] },
}
const G = { ...GENGGAM[watak], ...JSON.parse(process.env.GENGGAM ?? '{}') }

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const add = (a, b, s = 1) => a.map((v, i) => v + b[i] * s)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l) }
const purata = (P) => P.reduce((s, p) => add(s, p), [0, 0, 0]).map((v) => v / P.length)
const putar = (paksi, darjah) => { const h = (darjah * Math.PI) / 360, s = Math.sin(h); return [paksi[0] * s, paksi[1] * s, paksi[2] * s, Math.cos(h)] }
const kali = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]

/** Cap jari: bentuk, tekstur, dan semua klip selain Jog dan Run. */
const cap = (doc) => {
  const h = crypto.createHash('sha256')
  const isi = (a) => h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength))
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    for (const s of p.listSemantics()) if (!/JOINTS|WEIGHTS|SENDI|BERAT/i.test(s)) isi(p.getAttribute(s).getArray())
    isi(Uint32Array.from(p.getIndices().getArray()))
  }
  for (const t of doc.getRoot().listTextures()) h.update(t.getImage())
  for (const a of doc.getRoot().listAnimations()) if (!/^(Jog|Run)$/.test(a.getName())) for (const c of a.listChannels()) { h.update(a.getName() + c.getTargetNode().getName()); isi(c.getSampler().getOutput().getArray()) }
  return h.digest('hex').slice(0, 12)
}

const doc = await io.read(masuk)
const root = doc.getRoot()
const sebelum = cap(doc)
const buf = root.listBuffers()[0]
const nod = new Map(root.listNodes().map((n) => [n.getName(), n]))
const [skin] = root.listSkins()
const sendi = skin.listJoints()
// Klip Run atau Jog baru dibakar semula (tampal.mjs membuang genggamannya): tulang sudah ada, tulis genggaman sahaja.
const ada = sendi.some((j) => /^jari1/.test(j.getName()))
const IBM = sendi.map((_, i) => skin.getInverseBindMatrices().getElement(i, []))
const prims = root.listNodes().filter((n) => n.getSkin() === skin).flatMap((n) => n.getMesh().listPrimitives()).filter((p) => p.getAttribute('JOINTS_0'))
const puncak = prims.map((p) => {
  const [P, J, W, J2, W2] = ['POSITION', 'JOINTS_0', 'WEIGHTS_0', '_SENDI_B', '_BERAT_B'].map((s) => p.getAttribute(s) ?? p.getAttribute(s.toLowerCase()))
  return { p, P, set: [[J, W], ...(J2 ? [[J2, W2]] : [])] }
})
const pose = []

if (ada) for (const j of sendi) { const q = j.getExtras().genggam; if (q) pose.push([j, q]) }
for (const s of ada ? [] : ['L', 'R']) {
  const ih = sendi.findIndex((j) => j.getName() === `hand.${s}`)
  const hand = sendi[ih]
  const M = IBM[ih]
  const dunia = hand.getWorldMatrix()
  // arah ke badan, dalam kerangka tangan
  const medial = unit([0, 1, 2].map((c) => -Math.sign(dunia[12]) * dunia[c * 4]))
  // titik kulit tangan (dikimpal ikut tempat), dalam kerangka tangan
  const titik = [], kunci = new Map(), jiran = []
  const siapa = puncak.map(({ P, set: [[J, W]] }) => {
    const id = new Int32Array(P.getCount()).fill(-1)
    for (let v = 0; v < id.length; v++) {
      const j = J.getElement(v, []), w = W.getElement(v, [])
      let b = 0
      j.forEach((x, k) => { if (x === ih) b += w[k] })
      if (b < 0.5) continue
      const q = P.getElement(v, [])
      const l = [0, 1, 2].map((r) => M[r] * q[0] + M[4 + r] * q[1] + M[8 + r] * q[2] + M[12 + r])
      const k = l.map((x) => Math.round(x * 5000)).join()
      if (!kunci.has(k)) { kunci.set(k, titik.length); titik.push(l); jiran.push(new Set()) }
      id[v] = kunci.get(k)
    }
    return id
  })
  puncak.forEach(({ p }, n) => {
    const I = p.getIndices().getArray()
    for (let i = 0; i < I.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const x = siapa[n][I[i + a]], y = siapa[n][I[i + b]]
      if (x >= 0 && y >= 0 && x !== y) { jiran[x].add(y); jiran[y].add(x) }
    }
  })
  // kulit tangan = yang bersambung dengan hujung jari; lengan baju tidak
  const d = [0, 1, 0]
  const hujung = titik.reduce((a, p, i) => (p[1] > titik[a][1] ? i : a), 0)
  const kulit = new Set([hujung])
  for (const i of kulit) for (const j of jiran[i]) if (titik[j][1] > 0.004) kulit.add(j)
  const L = titik[hujung][1]
  // dari hujung ke pergelangan: pulau yang hujungnya paling dekat dengan pergelangan ialah ibu jari
  const urut = [...kulit].sort((a, b) => titik[b][1] - titik[a][1])
  const induk = new Map(), cari = (x) => { while (induk.get(x) !== x) x = induk.get(x); return x }
  const pulau = new Map()
  let ibu = null, celah = 0, paling = Infinity
  for (const i of urut) {
    induk.set(i, i); pulau.set(i, { atas: titik[i][1], isi: [i] })
    for (const j of jiran[i]) {
      if (!induk.has(j)) continue
      let a = cari(i), b = cari(j)
      if (a === b) continue
      if (pulau.get(a).atas < pulau.get(b).atas) [a, b] = [b, a]
      const kecil = pulau.get(b)
      if (kecil.atas - titik[i][1] > 0.08 * L && kecil.isi.length > 25 && kecil.atas < paling) { paling = kecil.atas; ibu = new Set(kecil.isi); celah = titik[i][1] }
      induk.set(b, a); pulau.get(a).isi.push(...kecil.isi); pulau.delete(b)
    }
  }
  if (!ibu) throw new Error(`${watak} ${s}: ibu jari tidak dijumpai`)
  const jariT = [...kulit].filter((i) => !ibu.has(i) && titik[i][1] > celah)
  // lebar tangan: arah paling lebar bagi jari, berserenjang dengan d; n = arah tapak tangan
  const c0 = purata(jariT.map((i) => titik[i]))
  let sxx = 0, szz = 0, sxz = 0
  for (const i of jariT) { const x = titik[i][0] - c0[0], z = titik[i][2] - c0[2]; sxx += x * x; szz += z * z; sxz += x * z }
  const th = 0.5 * Math.atan2(2 * sxz, sxx - szz)
  let l = [Math.cos(th), 0, Math.sin(th)]
  let n = cross(l, d)
  if (dot(n, medial) < 0) n = n.map((v) => -v)
  const cIbu = purata([...ibu].map((i) => titik[i]))
  if (dot(l, add(cIbu, c0, -1)) < 0) l = l.map((v) => -v)       // l: ke sebelah ibu jari
  const engsel = cross(d, n)                                      // d berpusing ke arah tapak
  // garis tengah jari pada setiap sendi, sedikit ke tapak
  const tengah = (t) => { const q = jariT.filter((i) => Math.abs(titik[i][1] - t * L) < 0.035 * L); const P = q.length > 5 ? q.map((i) => titik[i]) : [...kulit].filter((i) => !ibu.has(i) && Math.abs(titik[i][1] - t * L) < 0.05 * L).map((i) => titik[i]); const c = purata(P); c[1] = t * L; const tebal = Math.max(...P.map((p) => dot(add(p, c, -1), n))); return add(c, n, 0.15 * tebal) }
  const [j1, j2, j3] = G.sendi.map(tengah)
  // ibu jari: pangkal di tapak, ruas kedua di tengah pulau
  const isi = [...ibu].map((i) => titik[i])
  const atas = isi.filter((p) => p[1] > Math.max(...isi.map((q) => q[1])) - 0.05 * L), bawah = isi.filter((p) => p[1] < celah + 0.06 * L)
  const hj = purata(atas), pk = purata(bawah), arah = unit(add(hj, pk, -1)), panjang = Math.hypot(...add(hj, pk, -1))
  const k1 = add(pk, arah, -0.16 * L), k2 = add(pk, arah, 0.42 * panjang)
  // berat ibu jari merebak licin ke tapak tangan (persamaan Laplace di atas jala)
  const h = new Float64Array(titik.length)
  const tetap = new Map()
  for (const i of kulit) {
    if (ibu.has(i)) { if (dot(add(titik[i], pk, -1), arah) > 0.02 * L) tetap.set(i, 1) }
    else if (titik[i][1] > celah + 0.03 * L || titik[i][1] < 0.16 * L) tetap.set(i, 0)
    else if (Math.hypot(...add(titik[i], pk, -1)) > 0.36 * L) tetap.set(i, 0)
  }
  for (const [i, v] of tetap) h[i] = v
  for (let r = 0; r < 300; r++) for (const i of kulit) if (!tetap.has(i)) { let t = 0; for (const j of jiran[i]) t += h[j]; h[i] = t / jiran[i].size }

  const ruas = [['jari1', j1, hand, [0, 0, 0]], ['jari2', j2, 0, j1], ['jari3', j3, 1, j2], ['ibu1', k1, hand, [0, 0, 0]], ['ibu2', k2, 3, k1]]
  const baru = []
  const mula = sendi.length
  for (const [nama, tempat, ibuBapa, asal] of ruas) {
    const j = doc.createNode(`${nama}.${s}`).setTranslation(add(tempat, asal, -1))
    ;(typeof ibuBapa === 'number' ? baru[ibuBapa] : ibuBapa).addChild(j)
    baru.push(j); sendi.push(j); skin.addJoint(j)
    IBM.push(M.map((v, i) => (i % 4 < 3 ? v - tempat[i % 4] * M[i - (i % 4) + 3] : v)))
  }
  // berat bagi satu titik: [tangan, jari1, jari2, jari3, ibu1, ibu2]
  const lebar = 0.055 * L
  const berat = (i) => {
    if (i < 0 || !kulit.has(i)) return null
    const p = titik[i], t = p[1]
    const u = smooth(-0.05 * L, 0.05 * L, dot(add(p, k2, -1), arah)), f = h[i], r = 1 - f
    const a = ibu.has(i) ? 0 : smooth(j1[1] - lebar * 1.3, j1[1] + lebar * 1.3, t), b = smooth(j2[1] - lebar, j2[1] + lebar, t), c = smooth(j3[1] - lebar * 0.8, j3[1] + lebar * 0.8, t)
    return [r * (1 - a), r * a * (1 - b), r * a * b * (1 - c), r * a * b * c, f * (1 - u), f * u]
  }
  puncak.forEach((q, n) => {
    for (const set of q.set) {
      const [J, W] = set
      set.J ??= Array.from({ length: J.getCount() }, (_, v) => J.getElement(v, []))
      set.W ??= Array.from({ length: J.getCount() }, (_, v) => W.getElement(v, []))
      for (let v = 0; v < siapa[n].length; v++) {
        const b = berat(siapa[n][v])
        if (!b || b[0] > 0.999) continue
        const campur = new Map()
        set.J[v].forEach((x, k) => {
          const w = set.W[v][k]
          if (w <= 0) return
          if (x !== ih) campur.set(x, (campur.get(x) ?? 0) + w)
          else b.forEach((f, m) => { if (f > 0) { const id = m ? mula + m - 1 : ih; campur.set(id, (campur.get(id) ?? 0) + w * f) } })
        })
        const top = [...campur].sort((a, c) => c[1] - a[1]).slice(0, 4), jum = top.reduce((a, c) => a + c[1], 0)
        set.J[v] = [0, 1, 2, 3].map((k) => top[k]?.[0] ?? 0)
        set.W[v] = [0, 1, 2, 3].map((k) => (top[k]?.[1] ?? 0) / jum)
        set.ubah = (set.ubah ?? 0) + 1
      }
    }
  })
  const [a1, a2, a3] = G.jari, [i1, i2, i3] = G.ibu
  // ibu jari: buka menjauhi tapak (memberi ruang kepada jari), kemudian menyilang di atas jari
  const buka = unit(cross(arah, n)), silang = unit(cross(arah, l.map((v) => -v)))
  pose.push([baru[0], putar(engsel, a1)], [baru[1], putar(engsel, a2)], [baru[2], putar(engsel, a3)], [baru[3], kali(putar(silang, i2), putar(buka, i1))], [baru[4], putar(unit(cross(arah, unit(add(l.map((v) => -v), n, -0.4)))), i3)])
  console.log(watak, s, 'panjang', L.toFixed(3), 'celah', (celah / L).toFixed(2), 'titik jari', jariT.length, 'ibu', ibu.size, 'tapak', n.map((v) => v.toFixed(2)).join(), 'medial', medial.map((v) => v.toFixed(2)).join())
}

for (const [j, q] of pose) j.setExtras({ genggam: q })
if (!ada) skin.setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(new Float32Array(IBM.flat())).setBuffer(buf))
for (const { set } of puncak) for (const x of set) {
  const [J, W] = x
  if (!x.ubah) continue
  // jenis nombor asal dikekalkan
  J.setArray(new (J.getArray().constructor)(x.J.flat()))
  W.setArray(W.getNormalized() ? (() => { const C = W.getArray().constructor, m = C === Uint8Array ? 255 : 65535; return new C(x.W.flatMap((w) => { const r = w.map((v) => Math.round(v * m)); r[0] += m - r.reduce((a, b) => a + b); return r })) })() : new Float32Array(x.W.flat()))
}
if (G.jari[0]) for (const nama of ['Jog', 'Run']) {
  const a = root.listAnimations().find((x) => x.getName() === nama)
  for (const c of a.listChannels()) if (/^(jari|ibu)\d/.test(c.getTargetNode().getName())) { c.getSampler().dispose(); c.dispose() }
  const T = Math.max(...a.listSamplers().map((x) => x.getInput().getMax([])[0]))
  const masa = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, T])).setBuffer(buf)
  for (const [node, q] of pose) {
    const out = doc.createAccessor().setType('VEC4').setArray(new Float32Array([...q, ...q])).setBuffer(buf)
    const sm = doc.createAnimationSampler().setInput(masa).setOutput(out).setInterpolation('LINEAR')
    a.addSampler(sm).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath('rotation').setSampler(sm))
  }
}
for (const e of root.listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose()
if (!process.env.LONGGAR) doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
for (const x of root.listAccessors()) if (x.listParents().length < 2) x.dispose()
await io.write(keluar, doc)
const selepas = cap(await io.read(keluar))
if (selepas !== sebelum) throw new Error('bentuk, tekstur atau klip lain berubah: fail tidak boleh dipakai')
console.log('bentuk sama', sebelum, puncak.map((q) => q.set.map((x) => x.ubah ?? 0).join('/')).join(' '), 'titik diberi tulang jari |', Math.round(fs.statSync(masuk).size / 1024), '->', Math.round(fs.statSync(keluar).size / 1024), 'KB')
