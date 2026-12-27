/*
 * Tukar klip gerak dalam fail permainan. Bentuk, muka, tekstur dan rangka tidak disentuh: disemak bait demi bait,
 * dan skrip berhenti jika satu titik pun berubah.
 * Guna: node tampal.mjs <permainan.glb> <gerak.glb> <keluar.glb> [Klip,Klip]   (tanpa senarai: semua klip dalam gerak.glb; perlu @gltf-transform/core, extensions, functions, meshoptimizer)
 */
import { createRequire } from 'module'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
const need = createRequire(path.join(process.env.GT ?? process.cwd(), 'x.js'))
const load = (n) => import(need.resolve(n))
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS, EXTMeshoptCompression } = await load('@gltf-transform/extensions')
const { resample } = await load('@gltf-transform/functions')
const { MeshoptDecoder, MeshoptEncoder } = await load('meshoptimizer')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const [asal, gerak, keluar, senarai] = process.argv.slice(2)
const mahu = senarai?.split(',')

const cap = (doc) => {
  const h = crypto.createHash('sha256')
  const r = doc.getRoot()
  for (const m of r.listMeshes())
    for (const p of m.listPrimitives()) {
      for (const s of p.listSemantics()) {
        const a = p.getAttribute(s).getArray()
        h.update(s).update(Buffer.from(a.buffer, a.byteOffset, a.byteLength))
      }
      const i = p.getIndices()?.getArray()
      if (i) h.update(Buffer.from(Uint32Array.from(i).buffer))
    }
  for (const t of r.listTextures()) h.update(t.getImage())
  for (const s of r.listSkins()) h.update(Buffer.from(Float32Array.from(s.getInverseBindMatrices().getArray()).buffer))
  return h.digest('hex')
}

const doc = await io.read(asal)
const baru = await io.read(gerak)
const sebelum = cap(doc)
const root = doc.getRoot()
const nod = new Map(root.listNodes().map((n) => [n.getName(), n]))
const lama = new Map(root.listAnimations().map((a) => [a.getName(), a]))
const buf = root.listBuffers()[0]
for (const a of baru.getRoot().listAnimations()) {
  const nama = a.getName()
  if (mahu && !mahu.includes(nama)) continue
  const urut = root.listAnimations().map((x) => x.getName())
  const old = lama.get(nama)
  if (old) {
    for (const s of old.listSamplers()) s.dispose()
    for (const c of old.listChannels()) c.dispose()
  }
  const n = old ?? doc.createAnimation(nama)
  const masa = new Map()
  for (const c of a.listChannels()) {
    const target = nod.get(c.getTargetNode().getName())
    if (!target || c.getTargetPath() === 'scale') continue
    // tempat tulang selain pinggul tidak pernah bergerak: biarkan ikut rangka
    if (c.getTargetPath() === 'translation' && !/^(hips|pelvis|root|akar)$/i.test(target.getName())) continue
    const s = c.getSampler()
    const t = s.getInput()
    if (!masa.has(t)) masa.set(t, doc.createAccessor().setType('SCALAR').setArray(Float32Array.from(t.getArray())).setBuffer(buf))
    const o = s.getOutput()
    // nilai sebenar, juga apabila fail asal menyimpannya sebagai nombor bulat yang dimampatkan
    const nilai = []
    for (let i = 0; i < o.getCount(); i++) {
      const e = o.getElement(i, [])
      if (e.length === 4 && Math.abs(Math.hypot(...e) - 1) > 0.02) throw new Error(`putaran rosak: ${nama} ${target.getName()}`)
      nilai.push(...e)
    }
    const out = doc.createAccessor().setType(o.getType()).setArray(Float32Array.from(nilai)).setBuffer(buf)
    const samp = doc.createAnimationSampler().setInput(masa.get(t)).setOutput(out).setInterpolation(s.getInterpolation())
    n.addSampler(samp).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(c.getTargetPath()).setSampler(samp))
  }
  console.log(nama, old ? 'ditukar' : 'baharu', n.listChannels().length, 'saluran', urut.length)
}
// Blender mengira bingkai dari 1, permainan dari 0: tanpa ini setiap gelung beku selama satu bingkai
for (const a of root.listAnimations()) {
  const lama = [...new Set(a.listSamplers().map((s) => s.getInput()))]
  const mula = Math.min(...lama.map((t) => t.getArray()[0]))
  if (mula < 1e-6) continue
  const baru = new Map(lama.map((t) => [t, doc.createAccessor().setType('SCALAR').setArray(Float32Array.from(t.getArray(), (v) => v - mula)).setBuffer(buf)]))
  for (const s of a.listSamplers()) s.setInput(baru.get(s.getInput()))
}
await doc.transform(resample({ tolerance: 1e-4 }))
for (const e of root.listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose()
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
for (const x of root.listAccessors()) if (x.listParents().length < 2) x.dispose()
await io.write(keluar, doc)
const selepas = cap(await io.read(keluar))
if (selepas !== sebelum) throw new Error('bentuk atau tekstur berubah: fail tidak boleh dipakai')
console.log('bentuk sama', sebelum.slice(0, 12), Math.round(fs.statSync(asal).size / 1024), '->', Math.round(fs.statSync(keluar).size / 1024), 'KB')
