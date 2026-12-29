/*
 * Bentuk jauh masjid dan tempat lain di Madinah, dibuat daripada model penuhnya sendiri.
 *
 *   GT=<folder> node tools/madinah/jauh.mjs <kunci|semua> <folder keluar> [ralat m]
 *   (GT: folder yang ada @gltf-transform, meshoptimizer dan sharp)
 *
 * Bentuk lama ialah kotak tanpa tingkap: dari 140 m masjid "bertukar" di depan mata. Yang ini:
 *   1. membuang bahagian yang tidak nampak dari luar (sinar dari setiap segi tiga ke segala arah luar);
 *   2. meringkaskan bentuk sehingga ralat kira-kira satu piksel pada 140 m (20 cm);
 *   3. menyimpan warna sebenar setiap bahan pada bucu, jadi seluruh masjid ialah satu lukisan tanpa gambar.
 * Model penuh dibaca sahaja.
 */
import { createRequire } from 'node:module'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { MeshBVH, SAH } from 'three-mesh-bvh'
const need = createRequire(process.env.GT + '/x.js')
const load = (n) => import(need.resolve(n))
const { NodeIO, Document } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions')
const { quantize, reorder, meshopt } = await load('@gltf-transform/functions')
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await load('meshoptimizer')
const sharp = need('sharp')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])

const [, , pilih = 'semua', keluar, ralatS] = process.argv
/** Batu nisan Baqi' kecil: ralat yang lebih besar menghapuskannya. */
const ralat = (k) => +(ralatS ?? (k === 'baqi' ? 0.25 : 0.2))
const kecil = (k) => (k === 'baqi' ? +(process.env.KECIL ?? 0.3) : 0.8)
const AKAR = new URL('../../', import.meta.url).pathname
const TAPAK = JSON.parse(readFileSync(AKAR + 'src/world/madinah/tapak-v2.json', 'utf8')).sites.filter((s, i, a) => !s.backdrop && a.findIndex((q) => q.asset === s.asset) === i && (pilih === 'semua' || s.key === pilih))
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const DAUN = /^(palm|olive|leaf|fruit)$/
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

for (const s of TAPAK) {
  const mula = Date.now()
  const dari = `${AKAR}public/models/madinah-v2/${s.asset}.glb`
  const doc = await io.read(dari)
  /* Warna purata setiap bahan (linear). */
  const warna = new Map()
  for (const m of doc.getRoot().listMaterials()) {
    const f = m.getBaseColorFactor(), t = m.getBaseColorTexture()
    let c = [1, 1, 1]
    if (t) {
      const { data } = await sharp(Buffer.from(t.getImage())).removeAlpha().resize(32, 32).raw().toBuffer({ resolveWithObject: true })
      c = [0, 0, 0]
      for (let i = 0; i < data.length; i++) c[i % 3] += linear(data[i] / 255) / (data.length / 3)
    }
    warna.set(m, c.map((v, k) => v * f[k]))
  }
  /* Segi tiga dalam ruang model. */
  const P = [], C = [], D = []
  const v = new THREE.Vector3(), M = new THREE.Matrix4()
  const potong = s.cut ?? []
  const lawat = (n, sorok) => {
    sorok ||= (s.hide ?? []).some((h) => n.getName().startsWith(h))
    if (sorok) return
    const mesh = n.getMesh()
    if (mesh) {
      M.fromArray(n.getWorldMatrix())
      for (const p of mesh.listPrimitives()) {
        const a = p.getAttribute('POSITION'), ix = p.getIndices(), e = [], c = warna.get(p.getMaterial()) ?? [1, 1, 1]
        const daun = DAUN.test(p.getMaterial()?.getName() ?? '') ? 1 : 0
        const N = ix ? ix.getCount() : a.getCount()
        for (let i = 0; i < N; i += 3) {
          const t = []
          for (let k = 0; k < 3; k++) { a.getElement(ix ? ix.getScalar(i + k) : i + k, e); v.fromArray(e).applyMatrix4(M); t.push(v.x, v.y, v.z) }
          const dalam = potong.some(([x0, y0, z0, x1, y1, z1]) => [0, 3, 6].every((o) => t[o] > x0 && t[o] < x1 && t[o + 1] > y0 && t[o + 1] < y1 && t[o + 2] > z0 && t[o + 2] < z1))
          if (dalam) continue
          P.push(...t); C.push(c); D.push(daun)
        }
      }
    }
    for (const k of n.listChildren()) lawat(k, sorok)
  }
  for (const sc of doc.getRoot().listScenes()) for (const n of sc.listChildren()) lawat(n, false)
  const T = D.length
  /* 1. Nampak dari luar? */
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3))
  const susun = new Uint32Array(T * 3).map((_, i) => i)
  g.setIndex(new THREE.BufferAttribute(susun.slice(), 1))
  const bvh = new MeshBVH(g, { maxLeafTris: 4, strategy: SAH })
  const ARAH = []
  for (const el of [3, 24]) for (let k = 0; k < 8; k++) { const a = ((k + (el === 24 ? 0.5 : 0)) / 8) * Math.PI * 2, y = Math.sin((el * Math.PI) / 180), r = Math.cos((el * Math.PI) / 180); ARAH.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)) }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Vector3(), n = new THREE.Vector3(), ray = new THREE.Ray()
  // Pengiraan sinar yang paling lama; disimpan di folder keluar supaya ralat boleh dilaras tanpa mengulangnya.
  const simpan = `${keluar}/${s.key}.nampak.json`
  const ada = existsSync(simpan) ? JSON.parse(readFileSync(simpan, 'utf8')) : null
  const siap = ada?.T === T
  const kekal = siap ? ada.kekal : []
  let biasa = 0
  for (let t = 0; t < (siap ? 0 : T); t++) {
    A.fromArray(P, t * 9); B.fromArray(P, t * 9 + 3); Q.fromArray(P, t * 9 + 6)
    n.subVectors(B, A).cross(v.subVectors(Q, A))
    const luas = n.length() / 2
    if (luas < 1e-7) continue
    n.normalize()
    const titik = luas > 1 ? [[1 / 3, 1 / 3], [0.8, 0.1], [0.1, 0.8], [0.1, 0.1]] : [[1 / 3, 1 / 3]]
    let nampak = false
    for (const [b, c] of titik) {
      const x = A.x + (B.x - A.x) * b + (Q.x - A.x) * c, y = A.y + (B.y - A.y) * b + (Q.y - A.y) * c, z = A.z + (B.z - A.z) * b + (Q.z - A.z) * c
      for (let q = 0; q < ARAH.length; q++) {
        const d = ARAH[(q + biasa) % ARAH.length]
        const sisi = d.dot(n)
        if (Math.abs(sisi) < 0.03) continue
        ray.origin.set(x, y, z).addScaledVector(n, sisi > 0 ? 0.01 : -0.01)
        ray.direction.copy(d)
        if (!bvh.raycastFirst(ray, THREE.DoubleSide)) { nampak = true; biasa = (q + biasa) % ARAH.length; break }
      }
      if (nampak) break
    }
    if (nampak) kekal.push(t)
  }
  writeFileSync(simpan, JSON.stringify({ T, kekal }))
  console.log(`  sinar ${((Date.now() - mula) / 1000).toFixed(0)} s, nampak ${kekal.length} / ${T}`)
  /* 2. Ringkaskan: dinding dan daun berasingan (daun nipis hilang jika dicantas seperti serpihan). */
  const hasil = { p: [], c: [] }
  for (const daun of [0, 1]) {
    const peta = new Map(), pos = [], col = [], idx = []
    for (const t of kekal) {
      if (D[t] !== daun) continue
      const c = C[t], kc = c.map((x) => Math.round(x * 255)).join()
      for (let k = 0; k < 3; k++) {
        const o = t * 9 + k * 3, key = `${Math.round(P[o] * 500)},${Math.round(P[o + 1] * 500)},${Math.round(P[o + 2] * 500)},${kc}`
        let i = peta.get(key)
        if (i === undefined) { peta.set(key, (i = pos.length / 3)); pos.push(P[o], P[o + 1], P[o + 2]); col.push(c) }
        idx.push(i)
      }
    }
    if (!idx.length) continue
    const bersih = []
    for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i] !== idx[i + 2] && idx[i + 1] !== idx[i + 2]) bersih.push(idx[i], idx[i + 1], idx[i + 2])
    const fp = new Float32Array(pos)
    /* Barang yang lebih kecil daripada kecil() (m) tidak sampai beberapa piksel dari 140 m. */
    const induk = new Int32Array(fp.length / 3).map((_, i) => i)
    const akar = (i) => { while (induk[i] !== i) i = induk[i] = induk[induk[i]]; return i }
    for (let i = 0; i < bersih.length; i += 3) { const a = akar(bersih[i]); induk[akar(bersih[i + 1])] = a; induk[akar(bersih[i + 2])] = a }
    const kotak = new Map()
    for (let i = 0; i < induk.length; i++) { const r = akar(i); let b = kotak.get(r); if (!b) kotak.set(r, (b = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9])); for (let c = 0; c < 3; c++) { b[c] = Math.min(b[c], fp[i * 3 + c]); b[c + 3] = Math.max(b[c + 3], fp[i * 3 + c]) } }
    const besar = (i) => { const b = kotak.get(akar(i)); return Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) > kecil(s.key) }
    if (!daun) { const q = bersih.splice(0); for (let i = 0; i < q.length; i += 3) if (besar(q[i])) bersih.push(q[i], q[i + 1], q[i + 2]) }
    let [baru] = daun
      ? MeshoptSimplifier.simplifySloppy(new Uint32Array(bersih), fp, 3, null, Math.floor(bersih.length / 3 * 0.09) * 3, 1)
      : MeshoptSimplifier.simplify(new Uint32Array(bersih), fp, 3, 0, ralat(s.key), ['ErrorAbsolute', 'Prune'])
    console.log(`  ${daun ? 'daun' : 'dinding'}: ${bersih.length / 3} -> ${baru.length / 3}`)
    for (let i = 0; i < baru.length; i++) { hasil.p.push(pos[baru[i] * 3], pos[baru[i] * 3 + 1], pos[baru[i] * 3 + 2]); hasil.c.push(col[baru[i]]) }
  }
  /* 3. Arah permukaan: licin pada kubah, tajam pada sudut (45 darjah). */
  const R = hasil.p.length / 9, fn = [], jiran = new Map()
  for (let t = 0; t < R; t++) {
    A.fromArray(hasil.p, t * 9); B.fromArray(hasil.p, t * 9 + 3); Q.fromArray(hasil.p, t * 9 + 6)
    fn.push(new THREE.Vector3().subVectors(B, A).cross(v.subVectors(Q, A)))
    for (let k = 0; k < 3; k++) { const key = [0, 1, 2].map((c) => Math.round(hasil.p[t * 9 + k * 3 + c] * 500)).join(); let l = jiran.get(key); if (!l) jiran.set(key, (l = [])); l.push(t) }
  }
  const satu = fn.map((f) => f.clone().normalize())
  const peta = new Map(), pos = [], nor = [], col = [], idx = []
  for (let t = 0; t < R; t++) for (let k = 0; k < 3; k++) {
    const p = hasil.p.slice(t * 9 + k * 3, t * 9 + k * 3 + 3)
    n.set(0, 0, 0)
    for (const j of jiran.get(p.map((x) => Math.round(x * 500)).join())) if (satu[j].dot(satu[t]) > 0.6) n.add(fn[j])
    n.normalize()
    const c = hasil.c[t * 3 + k]
    const key = [...p.map((x) => Math.round(x * 500)), ...n.toArray().map((x) => Math.round(x * 8)), ...c.map((x) => Math.round(x * 255))].join()
    let i = peta.get(key)
    if (i === undefined) { peta.set(key, (i = pos.length / 3)); pos.push(...p); nor.push(n.x, n.y, n.z); col.push(...c.map((x) => Math.round(Math.min(1, x) * 255)), 255) }
    idx.push(i)
  }
  const out = new Document(), buf = out.createBuffer()
  const acc = (type, a) => out.createAccessor().setType(type).setArray(a).setBuffer(buf)
  const prim = out.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(nor))).setAttribute('COLOR_0', acc('VEC4', new Uint8Array(col)).setNormalized(true))
    .setIndices(acc('SCALAR', pos.length / 3 < 65536 ? new Uint16Array(idx) : new Uint32Array(idx)))
    .setMaterial(out.createMaterial('Palette jauh').setRoughnessFactor(0.85).setMetallicFactor(0).setDoubleSided(true))
  out.createScene('Jauh').addChild(out.createNode(s.asset + '-jauh').setMesh(out.createMesh(s.asset).addPrimitive(prim)))
  await out.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }))
  const ke = `${keluar}/${s.asset}-jauh2.glb`
  await io.write(ke, out)
  console.log(`${s.key}: ${T} segi, ${kekal.length} nampak dari luar -> ${idx.length / 3} segi, ${pos.length / 3} bucu, ${statSync(ke).size} B, ${((Date.now() - mula) / 1000).toFixed(0)} s`)
}
