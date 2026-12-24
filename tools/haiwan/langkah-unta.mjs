/*
 * Langkah unta (Walk dan Run) dibina semula terus dalam unta.glb. Badan, bulu, Idle dan Kneel
 * tidak disentuh.
 *
 * Kenapa: model asal pemilik berdiri dalam pose melangkah (siku dan lutut kiri 14 cm di belakang
 * yang kanan). Klip lama mewarisi beza itu, dan langkahnya lebih panjang daripada capaian kaki,
 * jadi tapak terangkat semasa sepatutnya memijak: unta nampak tempang. Di sini kedua-dua belah
 * memakai ukuran purata yang sama, tapak memijak betul-betul di bawah bahu dan pinggul, tumit
 * diangkat dahulu sebelum kaki diayun, dan badan condong ke kaki yang memijak.
 *
 *   node tools/haiwan/langkah-unta.mjs <masuk.glb> <keluar.glb>
 *
 * glTF: unta menghadap +z, kiri = +x, atas = +y, unit = meter.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'

const [SRC, DST] = process.argv.slice(2)
const file = readFileSync(SRC)
const jsonLength = file.readUInt32LE(12)
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString())
const bin = file.subarray(28 + jsonLength)

// ---------------------------------------------------------------- rangka
const nodes = gltf.nodes.map((n) => {
  const o = new THREE.Object3D()
  if (n.translation) o.position.fromArray(n.translation)
  if (n.rotation) o.quaternion.fromArray(n.rotation).normalize()
  if (n.scale) o.scale.fromArray(n.scale)
  return o
})
gltf.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c])))
const roots = nodes.filter((n) => !n.parent)
const update = () => roots.forEach((r) => r.updateMatrixWorld(true))
const index = Object.fromEntries(gltf.nodes.map((n, i) => [n.name, i]))
const bone = (name) => nodes[index[name]]
const LEGS = ['L.f', 'R.f', 'L.b', 'R.b']
const SPINE = ['pelvis', 'spine', 'chest', 'hump', 'neck1', 'neck2', 'neck3', 'head', 'tail1', 'tail2']
const BONES = [...SPINE, ...LEGS.flatMap((k) => ['top', 'mid', 'low', 'foot'].map((p) => `${p}.${k}`))]
for (const b of BONES) if (index[b] === undefined) throw new Error(`tiada tulang ${b}`)

update()
const at = (name) => new THREE.Vector3().setFromMatrixPosition(bone(name).matrixWorld)
const turnOf = (o) => o.getWorldQuaternion(new THREE.Quaternion())
const restTurn = Object.fromEntries(BONES.map((b) => [b, turnOf(bone(b))]))
const restLocal = Object.fromEntries(BONES.map((b) => [b, { q: bone(b).quaternion.clone(), p: bone(b).position.clone() }]))
const rest = Object.fromEntries(BONES.map((b) => [b, at(b)]))
const reset = () => BONES.forEach((b) => { bone(b).quaternion.copy(restLocal[b].q); bone(b).position.copy(restLocal[b].p) })
const setTurn = (name, q) => {
  const parent = turnOf(bone(name).parent)
  bone(name).quaternion.copy(parent.invert().multiply(q.clone().multiply(restTurn[name])))
  bone(name).updateMatrixWorld(true)
}

// ---------------------------------------------------------------- ukuran kaki: purata kiri dan kanan
const mean = (a, b) => (a + b) / 2
const HALF = {}
for (const e of ['f', 'b']) {
  const pair = (p) => [rest[`${p}.L.${e}`], rest[`${p}.R.${e}`]]
  const [fl, fr] = pair('foot')
  const long = (p, q, s) => rest[`${p}.${s}.${e}`].distanceTo(rest[`${q}.${s}.${e}`])
  HALF[e] = {
    footY: mean(fl.y, fr.y),
    l1: mean(long('mid', 'low', 'L'), long('mid', 'low', 'R')), l2: mean(long('low', 'foot', 'L'), long('low', 'foot', 'R')),
  }
}
const ease = (t) => THREE.MathUtils.smoothstep(t, 0, 1)
const boneDir = (name, child) => rest[child].clone().sub(rest[name]).normalize()
const REST_DIR = Object.fromEntries(LEGS.flatMap((k) => [['top', 'mid'], ['mid', 'low'], ['low', 'foot']].map(([a, b]) => [`${a}.${k}`, boneDir(`${a}.${k}`, `${b}.${k}`)])))
const aim = (name, dir) => setTurn(name, new THREE.Quaternion().setFromUnitVectors(REST_DIR[name], dir.clone().normalize()))
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const Z = new THREE.Vector3(0, 0, 1)
const rot = (axis, deg) => new THREE.Quaternion().setFromAxisAngle(axis, THREE.MathUtils.degToRad(deg))

/** Hujung tapak daripada sendi fetlok (unta.py: J["toe"]). */
const TOE = new THREE.Vector3(0, -0.11, 0.13)

let short = 0 // berapa jauh tapak tidak sampai ke tanah (patut 0)
/**
 * z, lift: hujung tapak di tanah; tilt: tumit terangkat (darjah), berputar pada hujung tapak.
 * straight: berapa lurus kaki di bawah siku/lutut (1 = lurus). Siku dicari supaya kaki selurus itu,
 * jadi bahu dan pinggul yang mengalah, bukan lutut.
 */
function leg(k, z, lift, tilt, straight) {
  const h = HALF[k.at(-1)]
  const side = rest[`foot.${k}`].x
  const top = at(`top.${k}`)
  const turn = rot(X, tilt)
  const target = new THREE.Vector3(side, h.footY + TOE.y + lift, z).sub(TOE.clone().applyQuaternion(turn))
  const upper = rest[`mid.${k}`].clone().sub(rest[`top.${k}`])
  const r1 = Math.hypot(upper.y, upper.z)
  const dy = target.y - top.y
  const dz = target.z - top.z
  const span = Math.hypot(dy, dz)
  const r2 = straight * (h.l1 + h.l2)
  const open = Math.acos(THREE.MathUtils.clamp((r1 * r1 + span * span - r2 * r2) / (2 * r1 * span), -1, 1))
  // Siku menghala ke belakang, lutut belakang ke depan.
  const angle = Math.atan2(dz, -dy) + (k.endsWith('f') ? -open : open)
  aim(`top.${k}`, new THREE.Vector3(upper.x, -Math.cos(angle) * r1, Math.sin(angle) * r1))
  const root = at(`mid.${k}`)
  const reach = target.clone().sub(root)
  const far = reach.length()
  const d = Math.min(far, 0.9985 * (h.l1 + h.l2))
  if (lift === 0) short = Math.max(short, far - d)
  const u = reach.normalize()
  const a = Math.acos(THREE.MathUtils.clamp((h.l1 ** 2 + d * d - h.l2 ** 2) / (2 * h.l1 * d), -1, 1))
  // Lutut depan membengkok ke depan, buku lali belakang ke belakang.
  const pole = new THREE.Vector3(0, 0.12, k.endsWith('f') ? 1 : -1)
  pole.addScaledVector(u, -pole.dot(u)).normalize()
  const joint = root.clone().addScaledVector(u, h.l1 * Math.cos(a)).addScaledVector(pole, h.l1 * Math.sin(a))
  aim(`mid.${k}`, joint.clone().sub(root))
  aim(`low.${k}`, root.clone().addScaledVector(u, d).sub(joint))
  setTurn(`foot.${k}`, turn)
}

function body({ up, side, roll, pitch, neck, head, sway, tail }) {
  const hips = bone('pelvis')
  const want = rest.pelvis.clone().add(new THREE.Vector3(side, up, 0))
  hips.position.copy(hips.parent.worldToLocal(want))
  const q = rot(Z, roll).multiply(rot(X, pitch))
  setTurn('pelvis', q)
  for (const b of ['spine', 'chest', 'hump']) setTurn(b, q)
  let acc = q.clone().multiply(rot(Z, -roll * 0.7)) // kepala lebih tenang daripada badan
  for (const [i, b] of ['neck1', 'neck2', 'neck3'].entries()) {
    acc = acc.clone().multiply(rot(X, neck[i])).multiply(rot(Y, sway / 3))
    setTurn(b, acc)
  }
  setTurn('head', acc.clone().multiply(rot(X, head)))
  setTurn('tail1', q.clone().multiply(rot(X, tail[0])).multiply(rot(Y, tail[1])))
  setTurn('tail2', q.clone().multiply(rot(X, tail[0] * 1.4)).multiply(rot(Y, tail[1] * 1.6)))
}

/**
 * loop: meter setiap gelung (dua langkah); duty: bahagian gelung tapak di tanah; lead: kaki belakang
 * mendarat sebelum kaki depan di sebelah yang sama (unta berjalan hampir 'pace', bukan serentak).
 */
function gait({ loop, duty, push, front, hind, lead, lift, drop, bob, side, roll, pitch, neck, pump, head, tail }) {
  const stance = loop * duty
  const back = (-stance * (1 - duty)) / duty // kelajuan tapak di tanah, diukur dalam satu ayunan
  return (u) => {
    const w = 2 * Math.PI * u
    const middle = 2 * Math.PI * (duty / 2 - lead / 2) // tengah pijakan sebelah kanan
    const right = Math.cos(w - middle) // +1: berat di sebelah kanan (-x)
    const twice = Math.cos(2 * (w - middle))
    body({
      up: -drop + bob * twice, side: -side * right, roll: roll * right, pitch: pitch * Math.sin(2 * (w - middle)),
      neck: [neck + pump * twice, -neck * 0.4, -neck * 0.3], head: head - pump * twice, sway: 1.5 * Math.sin(w - middle),
      tail: [tail[0], tail[1] * Math.sin(w)],
    })
    for (const k of LEGS) {
      // Di bawah sendi atasnya: bahu bagi kaki depan, pinggul bagi kaki belakang.
      const home = rest[`top.${k}`].z + (k.endsWith('f') ? front : hind)
      const ph = (((u + (k.startsWith('R') ? 0 : 0.5) + (k.endsWith('b') ? lead : 0)) % 1) + 1) % 1
      const s = (ph - duty) / (1 - duty)
      const firm = k.endsWith('f') ? 0.99 : 0.965
      if (s < 0) leg(k, home + stance / 2 - (stance * ph) / duty, 0, push * ease((ph / duty - 0.62) / 0.38) ** 1.5, firm)
      else {
        // Ayunan: keluar dan mendarat pada kelajuan tanah, jadi tiada hentakan.
        const s2 = s * s
        const s3 = s2 * s
        const z = (2 * s3 - 3 * s2 + 1) * (-stance / 2) + (s3 - 2 * s2 + s) * back + (3 * s2 - 2 * s3) * (stance / 2) + (s3 - s2) * back
        // Tapak terlipat selepas diangkat, kemudian mendatar semula sebelum mendarat.
        const fold = push * (1 - ease(s / 0.8)) + (k.endsWith('f') ? 22 : 12) * Math.sin(Math.PI * Math.min(1, s / 0.8)) ** 2
        leg(k, home + z, lift * Math.sin(Math.PI * s) ** 1.5 + 1e-6, fold, firm - (k.endsWith('f') ? 0.2 : 0.13) * Math.sin(Math.PI * ease(s)))
      }
    }
  }
}

// ---------------------------------------------------------------- bakar klip
const FPS = 30
const CLIPS = {
  Walk: { frames: 34, pose: gait({ loop: 1.75, duty: 0.6, push: 34, front: 0.04, hind: 0.04, lead: 0.1, lift: 0.12, drop: 0.045, bob: 0.02, side: 0.035, roll: 1.4, pitch: 0.7, neck: 4, pump: 2.4, head: -2, tail: [8, 10] }) },
  Run: { frames: 20, pose: gait({ loop: 4, duty: 0.28, push: 40, front: 0.02, hind: 0.02, lead: 0.05, lift: 0.3, drop: 0.085, bob: -0.04, side: 0.03, roll: 1.8, pitch: 1.2, neck: 16, pump: 4, head: -8, tail: [20, 6] }) },
}
const extra = [] // { bytes, accessor }
const addAccessor = (array, type, minmax) => {
  const a = { componentType: 5126, count: array.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], type }
  if (minmax) Object.assign(a, { min: [Math.min(...array)], max: [Math.max(...array)] })
  extra.push({ bytes: Buffer.from(new Float32Array(array).buffer), accessor: a })
  return -extra.length // sementara; dinomborkan semula di bawah
}
for (const [name, { frames, pose }] of Object.entries(CLIPS)) {
  short = 0
  const turns = Object.fromEntries(BONES.map((b) => [b, []]))
  const hips = []
  for (let f = 0; f <= frames; f++) {
    reset()
    update()
    pose((f % frames) / frames)
    for (const b of BONES) {
      const q = bone(b).quaternion.toArray()
      const last = turns[b].slice(-4)
      turns[b].push(...(last.length && q.reduce((n, v, i) => n + v * last[i], 0) < 0 ? q.map((v) => -v) : q))
    }
    hips.push(...bone('pelvis').position.toArray())
  }
  const times = addAccessor(Array.from({ length: frames + 1 }, (_, f) => f / FPS), 'SCALAR', true)
  const samplers = []
  const channels = []
  const add = (b, path, output) => channels.push({ sampler: samplers.push({ input: times, output, interpolation: 'LINEAR' }) - 1, target: { node: index[b], path } })
  for (const b of BONES) add(b, 'rotation', addAccessor(turns[b], 'VEC4'))
  add('pelvis', 'translation', addAccessor(hips, 'VEC3'))
  gltf.animations[gltf.animations.findIndex((a) => a.name === name)] = { name, samplers, channels }
  console.log(`${name}: ${frames} bingkai; tapak paling jauh dari tanah semasa memijak ${(short * 1000).toFixed(1)} mm`)
}

// ---------------------------------------------------------------- tulis semula fail: data klip lama dibuang
const keep = new Map()
const use = (i) => {
  if (!keep.has(i)) keep.set(i, keep.size)
  return keep.get(i)
}
for (const m of gltf.meshes) for (const p of m.primitives) {
  for (const k in p.attributes) p.attributes[k] = use(p.attributes[k])
  if (p.indices !== undefined) p.indices = use(p.indices)
  for (const t of p.targets ?? []) for (const k in t) t[k] = use(t[k])
}
for (const s of gltf.skins ?? []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = use(s.inverseBindMatrices)
for (const a of gltf.animations) for (const s of a.samplers) Object.assign(s, { input: use(s.input), output: use(s.output) })
const chunks = []
let size = 0
const push = (bytes) => {
  const start = size
  const pad = (4 - (bytes.length % 4)) % 4
  chunks.push(bytes, Buffer.alloc(pad))
  size += bytes.length + pad
  return start
}
const views = []
const moved = new Map()
const view = (i) => {
  if (moved.has(i)) return moved.get(i)
  const v = structuredClone(gltf.bufferViews[i])
  const packed = v.extensions?.EXT_meshopt_compression ?? v
  const from = packed.byteOffset ?? 0
  packed.byteOffset = push(bin.subarray(from, from + packed.byteLength))
  moved.set(i, views.push(v) - 1)
  return moved.get(i)
}
const accessors = []
for (const [old, now] of keep) {
  if (old >= 0) {
    const a = gltf.accessors[old]
    accessors[now] = a.bufferView === undefined ? a : { ...a, bufferView: view(a.bufferView) }
  } else {
    const { bytes, accessor } = extra[-old - 1]
    accessors[now] = { ...accessor, bufferView: views.push({ buffer: 0, byteOffset: push(bytes), byteLength: bytes.length }) - 1 }
  }
}
for (const im of gltf.images ?? []) if (im.bufferView !== undefined) im.bufferView = view(im.bufferView)
gltf.accessors = accessors
gltf.bufferViews = views
gltf.buffers[0].byteLength = size
const json = Buffer.from(JSON.stringify(gltf))
const jsonPad = Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)
const head = Buffer.alloc(20)
head.write('glTF', 0)
head.writeUInt32LE(2, 4)
head.writeUInt32LE(28 + json.length + jsonPad.length + size, 8)
head.writeUInt32LE(json.length + jsonPad.length, 12)
head.write('JSON', 16)
const binHead = Buffer.alloc(8)
binHead.writeUInt32LE(size, 0)
binHead.write('BIN\0', 4)
writeFileSync(DST, Buffer.concat([head, json, jsonPad, binHead, ...chunks]))
console.log(`${DST}: ${file.length} -> ${28 + json.length + jsonPad.length + size} bait`)
