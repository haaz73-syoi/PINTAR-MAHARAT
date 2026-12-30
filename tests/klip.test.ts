import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { MeshoptDecoder } from 'meshoptimizer'
import { AnimationMixer, Object3D, type SkinnedMesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { addBareFeet } from '../src/world/madinah/bareFeet'
import { CHARACTERS } from '../src/world/madinah/characters'
import { makeHeroCarry } from '../src/world/madinah/heroCarry'
import { FRAMES } from '../src/world/madinah/ramai'

/*
 * The clips inside the game's own files: whole, unbroken, and as long as the code believes.
 * A broken clip does not fail to load; it throws the body to the horizon when it is blended in.
 */

interface Clip {
  /** First and last key (s). */
  from: number
  seconds: number
  /** Furthest any rotation is from a real one (0 = perfect), and the largest move of a bone (m). */
  off: number
  far: number
  moves: string[]
  turns: number
}

function clips(file: string): Record<string, Clip> {
  const b = readFileSync(`public/models/${file}`)
  const length = b.readUInt32LE(12)
  const g = JSON.parse(b.subarray(20, 20 + length).toString())
  const bin = b.subarray(28 + length)
  const views = new Map<number, Uint8Array>()
  const view = (i: number) => {
    let out = views.get(i)
    if (out) return out
    const v = g.bufferViews[i]
    const m = v.extensions?.EXT_meshopt_compression
    if (m) {
      out = new Uint8Array(m.count * m.byteStride)
      MeshoptDecoder.decodeGltfBuffer(out, m.count, m.byteStride, bin.subarray(m.byteOffset ?? 0, (m.byteOffset ?? 0) + m.byteLength), m.mode, m.filter)
    } else out = new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength))
    views.set(i, out)
    return out
  }
  const read = (i: number) => {
    const a = g.accessors[i]
    const n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type as string]!
    const src = view(a.bufferView)
    const size = a.componentType === 5126 ? 4 : a.componentType === 5122 ? 2 : 1
    const step = g.bufferViews[a.bufferView].byteStride ?? g.bufferViews[a.bufferView].extensions?.EXT_meshopt_compression?.byteStride ?? n * size
    const d = new DataView(src.buffer, src.byteOffset)
    const rows: number[][] = []
    for (let k = 0; k < a.count; k++)
      rows.push(Array.from({ length: n }, (_, c) => {
        const at = (a.byteOffset ?? 0) + k * step + c * size
        return size === 4 ? d.getFloat32(at, true) : size === 2 ? d.getInt16(at, true) / 32767 : d.getInt8(at) / 127
      }))
    return rows
  }
  const out: Record<string, Clip> = {}
  for (const a of g.animations) {
    const c: Clip = { from: Infinity, seconds: 0, off: 0, far: 0, moves: [], turns: 0 }
    for (const ch of a.channels) {
      const s = a.samplers[ch.sampler]
      const times = read(s.input)
      c.from = Math.min(c.from, times[0][0])
      c.seconds = Math.max(c.seconds, times.at(-1)![0])
      const rows = read(s.output)
      if (ch.target.path === 'rotation') {
        c.turns++
        for (const q of rows) c.off = Math.max(c.off, Math.abs(Math.hypot(...q) - 1))
      } else if (ch.target.path === 'translation') {
        c.moves.push(g.nodes[ch.target.node].name)
        for (const v of rows) c.far = Math.max(c.far, Math.hypot(...v))
      }
    }
    out[a.name] = c
  }
  return out
}

const HEROES = Object.values(CHARACTERS).map(({ url }) => url.replace('/models/', ''))
const PEOPLE = ['imran', 'nabil', 'sulaiman', 'hitam', 'purdah', 'gading', 'ihram-imran', 'ihram-nabil', 'ihram-sulaiman', 'solat-imran', 'solat-sulaiman'].map((n) => `npc/${n}.glb`)
const ANIMALS = ['barq', 'kuda-putih', 'unta'].map((n) => `haiwan/${n}.glb`)

beforeAll(() => MeshoptDecoder.ready)

describe.each([...HEROES, ...PEOPLE, ...ANIMALS])('%s', (file) => {
  const all = () => Object.entries(clips(file))
  it('has whole clips: every turn a real turn, no bone thrown away', () => {
    for (const [name, c] of all()) {
      expect(c.off, name).toBeLessThan(0.02)
      expect(c.far, name).toBeLessThan(4)
      expect(c.turns, name).toBeGreaterThan(10)
    }
  })
  it('begins at nought, or the body stands frozen for a frame in every loop', () => {
    for (const [name, c] of all()) expect(c.from, name).toBeCloseTo(0, 4)
  })
  it('moves its hips in every step', () => {
    for (const [name, c] of all()) if (/^(Walk|Brisk|Jog|Run|Kneel)$/.test(name)) expect(c.moves.some((b) => /^(hips|pelvis)$/.test(b)), name).toBe(true)
  })
})

it('every traveller has all the steps the code mixes, or the body falls back to its carved pose', () => {
  for (const file of HEROES) expect(Object.keys(clips(file)), file).toEqual(expect.arrayContaining(['Idle', 'Walk', 'Brisk', 'Jog', 'Run']))
})

it('a runner closes the hands; walking and standing they are open (the owner, 27 Dec: "cuba time lari tangan genggam")', () => {
  const fingers = ['L', 'R'].flatMap((s) => ['jari1', 'jari2', 'jari3', 'ibu1', 'ibu2'].map((b) => `${b}.${s}`))
  for (const file of HEROES) {
    const b = readFileSync(`public/models/${file}`)
    const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString())
    const bones = g.skins[0].joints.map((j: number) => g.nodes[j].name)
    expect(bones, file).toEqual(expect.arrayContaining(fingers))
    for (const a of g.animations) {
      const moved = a.channels.map((c: { target: { node: number } }) => g.nodes[c.target.node].name).filter((n: string) => fingers.includes(n))
      expect(moved.sort(), `${file} ${a.name}`).toEqual(/^(Jog|Run)$/.test(a.name) ? [...fingers].sort() : [])
    }
  }
})

it('the crowd counts the frames that are there', () => {
  for (const file of PEOPLE)
    for (const [name, c] of Object.entries(clips(file))) if (name in FRAMES) expect(Math.round(c.seconds * 30), `${file} ${name}`).toBe(FRAMES[name as keyof typeof FRAMES])
})

describe('nothing ends inside an empty robe', () => {
  // rebuilt by tools/blender/watak/v3/seluar.mjs and manset.mjs: without them a runner's leg or hand looks cut off
  it.each([['hamzah', 'Seluar'], ['idris', 'Seluar'], ['umar', 'Seluar'], ['asiah', 'Manset']])('%s keeps the part "%s"', (hero, part) => {
    const b = readFileSync(`public${CHARACTERS[hero as keyof typeof CHARACTERS].url}`)
    const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString())
    const material = g.materials.findIndex((m: { name: string }) => m.name === part)
    expect(material).toBeGreaterThanOrEqual(0)
    expect(g.meshes.some((m: { primitives: { material: number }[] }) => m.primitives.some((p) => p.material === material))).toBe(true)
  })
})

describe.each(Object.entries(CHARACTERS))('%s in Madinah', (_id, hero) => {
  function modelAt(url: string) {
    const b = readFileSync('public' + url)
    return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString())
  }

  it('keeps the same phase lengths at 30 fps, with no extra frame at the start', () => {
    const data = clips(hero.url.replace('/models/', ''))
    for (const [name, frames] of Object.entries({ Idle: 270, Walk: 34, Brisk: 28, Jog: 24, Run: 24 })) {
      expect(data[name].seconds, name).toBeCloseTo(frames / 30, 4)
    }
  })

  it('binds the second set of robe weights and every bare-foot joint to the player', () => {
    const g = modelAt(hero.url)
    const feet = modelAt(hero.feet!.url)
    const names = g.skins[0].joints.map((i: number) => g.nodes[i].name)
    expect(new Set(names).size).toBe(39)
    for (const i of feet.skins[0].joints) expect(names).toContain(feet.nodes[i].name)
    const attrib = g.meshes[0].primitives[0].attributes
    for (const key of ['_SENDI_B', '_BERAT_B']) {
      expect(g.accessors[attrib[key]].count).toBe(g.accessors[attrib.POSITION].count)
    }
  })

  it('keeps the low hem intact when switching shoes and playing the clips', async () => {
    // Decode the shipped Meshopt geometry. Node has no bitmap decoder.
    vi.stubGlobal('self', globalThis)
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1 }))
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      const load = (url: string) => loader.parseAsync(Uint8Array.from(readFileSync('public' + url)).buffer, '')
      const [{ scene, animations }, feet] = await Promise.all([load(hero.url), load(hero.feet!.url)])
      const setBare = addBareFeet(scene, feet.scene, hero.feet!.cut)
      const body = scene.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh
      const foot = scene.getObjectByName('kaki') as SkinnedMesh
      const worn = body.geometry
      expect(foot.visible).toBe(false)
      setBare(true)
      expect(foot.visible).toBe(true)
      expect(body.geometry.index!.count).toBeLessThan(worn.index!.count)
      if (_id === 'asiah') {
        const hem = new Set<number>()
        const joints = worn.getAttribute('skinIndex')
        const v = new Vector3()
        for (const i of worn.index!.array) {
          if (!body.skeleton.bones[joints.getX(i)].name.startsWith('skirt')) continue
          if (body.getVertexPosition(i, v).applyMatrix4(body.matrixWorld).y < hero.feet!.cut) hem.add(i)
        }
        expect(hem.size).toBeGreaterThan(0)
        for (const i of body.geometry.index!.array) hem.delete(i)
        expect(hem.size).toBe(0)
      }
      const mixer = new AnimationMixer(scene)
      for (const clip of animations) {
        const action = mixer.clipAction(clip).play()
        mixer.update(clip.duration * 0.3)
        scene.updateMatrixWorld(true)
        for (const mesh of [body, foot]) {
          mesh.computeBoundingBox()
          const bounds = mesh.boundingBox!.clone().applyMatrix4(mesh.matrixWorld)
          expect(bounds.min.y, clip.name).toBeGreaterThan(-0.2)
          expect(bounds.max.y, clip.name).toBeLessThan(mesh === foot ? 1.2 : 2.3)
        }
        action.stop()
      }
      setBare(false)
      expect(foot.visible).toBe(false)
      expect(body.geometry).toBe(worn)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('releases the carried load without leaving a stuck arm or curled fingers', () => {
    const g = modelAt(hero.url)
    const all = g.nodes.map((n: { name?: string; translation?: number[]; rotation?: number[]; extras?: object }) => {
      const node = new Object3D()
      node.name = (n.name ?? '').replaceAll('.', '')
      if (n.translation) node.position.fromArray(n.translation)
      if (n.rotation) node.quaternion.fromArray(n.rotation)
      Object.assign(node.userData, n.extras)
      return node
    }) as Object3D[]
    const model = new Object3D()
    for (const [i, node] of all.entries()) for (const c of g.nodes[i].children ?? []) node.add(all[c])
    for (const node of all) if (!node.parent) model.add(node)
    model.rotation.y = 1.2
    model.scale.setScalar(hero.scale)
    const before = all.map((b) => b.quaternion.clone())
    const carry = makeHeroCarry(model)!
    for (let i = 0; i < 45; i++) {
      carry.undo()
      carry.apply(true, 1 / 30)
    }
    const hand = model.worldToLocal(model.getObjectByName('handR')!.getWorldPosition(new Vector3()))
    expect(hand.x).toBeLessThan(-0.42)
    expect(hand.z).toBeGreaterThan(0.16)
    expect(hand.y * hero.scale).toBeGreaterThan(0.56)
    expect(model.getObjectByName('jari1R')!.quaternion.w).toBeLessThan(0.95)
    for (let i = 0; i < 45; i++) {
      carry.undo()
      carry.apply(false, 1 / 30)
    }
    all.forEach((b, i) => expect(b.quaternion.equals(before[i]), b.name).toBe(true))
  })
})
