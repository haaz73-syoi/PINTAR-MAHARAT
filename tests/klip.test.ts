import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { MeshoptDecoder } from 'meshoptimizer'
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

const HEROES = ['hamzah', 'idris', 'umar', 'asiah'].map((n) => `watak/${n}-v3.glb`)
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
    const b = readFileSync(`public/models/watak/${hero}-v3.glb`)
    const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString())
    const material = g.materials.findIndex((m: { name: string }) => m.name === part)
    expect(material).toBeGreaterThanOrEqual(0)
    expect(g.meshes.some((m: { primitives: { material: number }[] }) => m.primitives.some((p) => p.material === material))).toBe(true)
  })
})
