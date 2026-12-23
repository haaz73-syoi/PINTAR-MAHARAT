/*
 * Gunung (Jabal Uhud, Jabal Sila') untuk didaki: model pek RAWI-Madinah-V2 pemilik, bentuk tidak diubah.
 * Bahan-bahan per segi tiga (gambar 256 px) dicampur menjadi satu mesh dengan warna bucu yang licin;
 * batu dari dekat dilukis oleh shader (src/world/madinah/gunungMaterial.ts).
 *   node tools/gunung/proses.mjs <masuk.glb> <keluar.glb>
 * Kemudian: gltf-transform optimize ... --compress meshopt --simplify false --join false --flatten false
 *   --instance false --palette false --prune-attributes false
 * Perlu @gltf-transform/core, /extensions, meshoptimizer dan sharp (GT_DIR = folder pemasangannya).
 */
import { createRequire } from 'node:module'
const need = createRequire((process.env.GT_DIR ?? process.cwd()) + '/package.json')
const { NodeIO, Document } = need('@gltf-transform/core')
const { ALL_EXTENSIONS } = need('@gltf-transform/extensions')
const { MeshoptDecoder } = need('meshoptimizer')
const sharp = need('sharp')
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const [, , src, out] = process.argv
const doc = await io.read(src)
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

/** A material's mean colour (linear). */
async function mean(mat) {
  const f = mat.getBaseColorFactor()
  const t = mat.getBaseColorTexture()
  if (!t) return f.slice(0, 3)
  const { data } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const s = [0, 0, 0]
  for (let i = 0; i < data.length; i++) s[i % 3] += linear(data[i] / 255)
  return s.map((v, k) => (v / (data.length / 3)) * f[k])
}

const ids = new Map()
const pos = []
const tris = []
const tint = []
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh()
  if (!mesh) continue
  const w = node.getWorldMatrix()
  for (const p of mesh.listPrimitives()) {
    const colour = await mean(p.getMaterial())
    const a = p.getAttribute('POSITION')
    const e = []
    const map = []
    for (let i = 0; i < a.getCount(); i++) {
      a.getElement(i, e)
      const q = [0, 1, 2].map((k) => w[k] * e[0] + w[4 + k] * e[1] + w[8 + k] * e[2] + w[12 + k])
      const key = q.map((v) => v.toFixed(1)).join()
      if (!ids.has(key)) {
        ids.set(key, pos.length)
        pos.push(q)
      }
      map.push(ids.get(key))
    }
    const ix = p.getIndices().getArray()
    for (let i = 0; i < ix.length; i += 3) {
      const t = [map[ix[i]], map[ix[i + 1]], map[ix[i + 2]]]
      if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue
      tris.push(t)
      tint.push(colour)
    }
  }
}
const normal = pos.map(() => [0, 0, 0])
let colour = pos.map(() => [0, 0, 0, 0])
tris.forEach(([a, b, c], i) => {
  const u = pos[b].map((v, k) => v - pos[a][k])
  const v = pos[c].map((q, k) => q - pos[a][k])
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const area = Math.hypot(...n)
  for (const k of [a, b, c]) {
    for (let j = 0; j < 3; j++) {
      normal[k][j] += n[j]
      colour[k][j] += tint[i][j] * area
    }
    colour[k][3] += area
  }
})
colour = colour.map((c) => c.slice(0, 3).map((v) => v / (c[3] || 1)))
// Blend each point a little with its neighbours, so the patches of rock run into each other.
for (let pass = 0; pass < 2; pass++) {
  const sum = colour.map((c) => [...c, 1])
  for (const [a, b, c] of tris) for (const [p, q] of [[a, b], [b, c], [c, a], [b, a], [c, b], [a, c]]) {
    for (let j = 0; j < 3; j++) sum[p][j] += colour[q][j] * 0.5
    sum[p][3] += 0.5
  }
  colour = sum.map((c) => c.slice(0, 3).map((v) => v / c[3]))
}

const made = new Document()
const buffer = made.createBuffer()
const acc = (type, array) => made.createAccessor().setType(type).setArray(array).setBuffer(buffer)
const prim = made.createPrimitive()
  .setAttribute('POSITION', acc('VEC3', new Float32Array(pos.flat())))
  .setAttribute('NORMAL', acc('VEC3', new Float32Array(normal.flatMap((n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l) }))))
  .setAttribute('COLOR_0', acc('VEC3', new Float32Array(colour.flat())))
  .setIndices(acc('SCALAR', new Uint32Array(tris.flat())))
  .setMaterial(made.createMaterial('gunung').setRoughnessFactor(1).setMetallicFactor(0))
made.createScene().addChild(made.createNode('gunung').setMesh(made.createMesh('gunung').addPrimitive(prim)))
await io.write(out, made)
console.log(src, 'titik', pos.length, 'segi tiga', tris.length)
