import * as THREE from 'three'
import { valueNoise } from '../madinah/medan'
import type { KotaData, KotaId } from './kota'

/*
 * The land the six cities stand on. The pack's ground is a flat square that ends in the air; here
 * each city lies in its own country: the Euphrates, the Tigris and the Nile with their far banks,
 * the canals of Basrah and Damascus running on into the plain, the bare rock round Makkah, Qasiyun
 * behind Damascus, the Muqattam east of Fustat, and dunes. Inside the town the ground is flat, just as
 * the pack has it, so every wall and door keeps its place.
 *
 * Heights live on a grid whose lines lie close together where the land is steep. Feet stand on the
 * very triangles that are drawn (Field.at).
 */

export const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const find = (line: ArrayLike<number>, v: number) => {
  let lo = 0
  let hi = line.length - 2
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1
    if (line[m] <= v) lo = m
    else hi = m - 1
  }
  return lo
}

type Bend = { x?: (z: number) => number; z?: (x: number) => number }
export type Paint = (x: number, z: number, y: number) => [number, number, number, number]

/** A height field. Its rows (or columns) can be shifted, so its lines follow a river's bends. */
export class Field {
  xs: number[]
  zs: number[]
  h: Float32Array
  private rows: Float64Array | null = null
  private cols: Float64Array | null = null

  constructor(xs: number[], zs: number[], height: (u: number, w: number, x: number, z: number) => number, bend: Bend = {}) {
    this.xs = xs
    this.zs = zs
    if (bend.x) this.rows = Float64Array.from(zs, bend.x)
    if (bend.z) this.cols = Float64Array.from(xs, bend.z)
    this.h = new Float32Array(xs.length * zs.length)
    for (let j = 0; j < zs.length; j++)
      for (let i = 0; i < xs.length; i++) {
        const [x, z] = this.corner(i, j)
        this.h[j * xs.length + i] = height(xs[i], zs[j], x, z)
      }
  }

  private corner(i: number, j: number): [number, number] {
    return [this.xs[i] + (this.rows ? this.rows[j] : 0), this.zs[j] + (this.cols ? this.cols[i] : 0)]
  }

  at(x: number, z: number) {
    const { xs, zs, rows, cols, h } = this
    let i: number
    let j: number
    let u: number
    let v: number
    if (cols) {
      i = find(xs, x)
      u = Math.max(0, Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i])))
      const w = z - (cols[i] + (cols[i + 1] - cols[i]) * u)
      j = find(zs, w)
      v = Math.max(0, Math.min(1, (w - zs[j]) / (zs[j + 1] - zs[j])))
    } else {
      j = find(zs, z)
      v = Math.max(0, Math.min(1, (z - zs[j]) / (zs[j + 1] - zs[j])))
      const w = rows ? x - (rows[j] + (rows[j + 1] - rows[j]) * v) : x
      i = find(xs, w)
      u = Math.max(0, Math.min(1, (w - xs[i]) / (xs[i + 1] - xs[i])))
    }
    const n = xs.length
    const b = h[(j + 1) * n + i]
    const d = h[j * n + i + 1]
    if (u + v <= 1) {
      const a = h[j * n + i]
      return a + (d - a) * u + (b - a) * v
    }
    const c = h[(j + 1) * n + i + 1]
    return c + (b - c) * (1 - u) + (d - c) * (1 - v)
  }

  covers(x: number, z: number) {
    return x >= this.xs[0] && x <= this.xs[this.xs.length - 1] && z >= this.zs[0] && z <= this.zs[this.zs.length - 1]
  }

  /** The drawn surface; cells that lie wholly under `floor` are left out. */
  geometry(paint: Paint, floor = -Infinity) {
    const nx = this.xs.length
    const nz = this.zs.length
    const pos = new Float32Array(nx * nz * 3)
    const col = new Float32Array(nx * nz * 3)
    const wind = new Float32Array(nx * nz)
    const uv = new Float32Array(nx * nz * 2)
    for (let j = 0, k = 0; j < nz; j++)
      for (let i = 0; i < nx; i++, k++) {
        const [x, z] = this.corner(i, j)
        const y = this.h[k]
        pos.set([x, y, z], k * 3)
        uv.set([x, z], k * 2)
        const [r, g, b, w] = paint(x, z, y)
        col.set([r, g, b], k * 3)
        wind[k] = w
      }
    const idx: number[] = []
    for (let j = 0; j + 1 < nz; j++)
      for (let i = 0; i + 1 < nx; i++) {
        const a = j * nx + i
        const [b, c, d] = [a + nx, a + nx + 1, a + 1]
        if (Math.max(this.h[a], this.h[b], this.h[c], this.h[d]) < floor) continue
        idx.push(a, b, d, b, c, d)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('wind', new THREE.BufferAttribute(wind, 1))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
}

/** Grid lines from -edge to edge: every `step` metres up to `inner`, then wider and wider; plus lines wanted at `marks`. */
export function lines(inner: number, step: number, edge: number, outer: number, marks: number[] = [], from = -Infinity, to = Infinity) {
  const half: number[] = []
  const n = Math.ceil(inner / step)
  for (let i = 0; i <= n; i++) half.push((i * inner) / n)
  let lo = 1
  let hi = 2
  for (let k = 0; k < 60; k++) {
    const r = (lo + hi) / 2
    if ((step * (r ** outer - 1)) / (r - 1) > edge - inner) hi = r
    else lo = r
  }
  let at = inner
  let cell = step
  for (let i = 0; i < outer; i++) {
    at += cell
    cell *= lo
    half.push(i === outer - 1 ? edge : at)
  }
  const near = marks.length ? (v: number) => marks.some((m) => Math.abs(m - v) < 0.45) : () => false
  const all = [...half.slice(1).map((v) => -v), ...half].filter((v) => !near(v))
  return [...all, ...marks].filter((v) => v >= from && v <= to).sort((a, b) => a - b)
}

/* ---------------------------------------------------------------- rock */

const ridged = (x: number, z: number, s: number) => {
  const n = 1 - Math.abs(2 * valueNoise(x / s, z / s) - 1)
  return n * n
}

/** Broken rock, 0 … about 1: ridges on ridges, their lines bent so no direction shows. */
export function crag(x: number, z: number) {
  const wx = x + (valueNoise(x / 37 + 3, z / 37 + 4) - 0.5) * 26 + (valueNoise(x / 13, z / 13 + 7) - 0.5) * 7
  const wz = z + (valueNoise(x / 37 + 8, z / 37 + 1) - 0.5) * 26 + (valueNoise(x / 13 + 5, z / 13) - 0.5) * 7
  return ridged(wx, wz, 96) * 0.46 + ridged(wx + 31, wz, 44) * 0.27 + ridged(wx, wz + 17, 21) * 0.16 + ridged(wx + 9, wz, 10.5) * 0.08
}

/** Ledges: the slope is broken into steps of uneven height. */
const strata = (h: number, x: number, z: number) => h + 1.15 * Math.sin(h * 0.62 + valueNoise(x / 31, z / 31) * 9) * smooth(2, 14, h)

const angle = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

/** Makkah lies in a valley between bare mountains; one leaves it by the north-east and the south-west. */
function makkah(x: number, z: number) {
  const d0 = Math.hypot(Math.max(Math.abs(x) - 73, 0), Math.max(Math.abs(z) - 71, 0))
  if (d0 <= 0) return -5
  const d = Math.max(0, d0 - valueNoise(x / 21 + 2, z / 21) * 9)
  const way = Math.atan2(x, -z)
  const out = Math.min(angle(way, 0.72), angle(way, 0.72 + Math.PI))
  const open = smooth(0.1, 0.36, out + (valueNoise(x / 60, z / 60) - 0.5) * 0.12)
  const c = crag(x, z)
  const h = 9 * smooth(0, 13, d) * (0.5 + c) + 50 * smooth(2, 105, d) * (0.35 + c) + 150 * smooth(110, 480, d) * (0.25 + c * 0.9)
  return -5 * (1 - open) * smooth(0, 6, d) - 1.2 * (1 - smooth(0, 4, d)) + strata(h, x, z) * open
}

/** Qasiyun and the ranges behind it, north of Damascus. */
function qasiyun(x: number, z: number) {
  const foot = -48 - 34 * smooth(-22, -52, x)
  const d0 = foot - z
  if (d0 <= 0) return -5
  const d = Math.max(0, d0 - valueNoise(x / 25 + 2, z / 25) * 8)
  const c = crag(x + 200, z)
  const peak = Math.exp(-(((x - 42) / 95) ** 2))
  const h = 5 * smooth(0, 12, d) * (0.4 + c) + (30 + 26 * peak) * smooth(0, 88, d) * (0.42 + c * 0.85) + 175 * smooth(90, 520, d) * (0.3 + c * 0.8)
  return -1.2 * (1 - smooth(0, 4, d)) + strata(h, x, z)
}

/** The Muqattam: a pale limestone plateau east of Fustat. */
function muqattam(x: number, z: number) {
  const d0 = x - 138 - valueNoise(z / 70 + 5, 2) * 34
  if (d0 <= 0) return -5
  const c = crag(x, z + 300)
  const wall = 13 * smooth(0, 26, d0) * (0.5 + c) + 44 * smooth(14, 88, d0) * (0.55 + c * 0.6)
  const top = 46 + valueNoise(x / 60, z / 60) * 9
  return -1.2 * (1 - smooth(0, 5, d0)) + strata(Math.min(wall, top), x, z) * smooth(620, 420, Math.abs(z))
}

/** One of the two small hills by the Haram: Safa and Marwah. */
export interface Knoll {
  x: number
  z: number
  l: number
  w: number
  h: number
}

/* ---------------------------------------------------------------- each city's country */

export interface River {
  /** +1: it lies east of the town; -1: west. */
  sign: 1 | -1
  bank: number
  wide: number
  /** Where the jetty reaches out over it. */
  dock: number
  /** Metres a second along +z. */
  flow: number
}

interface Country {
  river?: River
  /** A canal along z = 0: half its width, and which way it runs. */
  canal?: { half: number; flow: number }
  rock?: (x: number, z: number) => number
  /** Rock colours, dark to light. */
  stone?: [string, string, string]
  /** 0 desert … 1 the orchards of Damascus. */
  green: number
  dunes: number
}

const COUNTRY: Record<KotaId, Country> = {
  kufah: { river: { sign: 1, bank: 81, wide: 92, dock: 24, flow: 0.3 }, green: 0.05, dunes: 1 },
  makkah: { rock: makkah, stone: ['#4c423d', '#6c5c50', '#8b7664'], green: 0, dunes: 0.12 },
  basrah: { canal: { half: 10, flow: 0.16 }, green: 0.42, dunes: 0.35 },
  damsyik: { canal: { half: 6, flow: 0.5 }, rock: qasiyun, stone: ['#7d6a56', '#a38c70', '#c7b08d'], green: 1, dunes: 0.3 },
  fustat: { river: { sign: -1, bank: 61, wide: 92, dock: -1, flow: -0.32 }, rock: muqattam, stone: ['#a08a68', '#c2aa82', '#dcc69c'], green: 0.05, dunes: 0.8 },
  baghdad: { river: { sign: 1, bank: 66, wide: 92, dock: 43, flow: 0.34 }, green: 0.16, dunes: 0.6 },
}

/** How far beyond the town one can go. */
const BEYOND = 175
const WATER_RIVER = -0.447
const WATER_CANAL = -0.375

export interface Land {
  sand: Field
  rock: { field: Field; stone: [string, string, string] }[]
  water: { field: Field; flow: [number, number]; at: (x: number, z: number) => number } | null
  river: River | null
  canal: { half: number; flow: number } | null
  /** Height of the bare ground. */
  at: (x: number, z: number) => number
  /** Metres from the water's edge (below zero: over the water). */
  toWater: (x: number, z: number) => number
  green: (x: number, z: number) => number
  paint: Paint
  /** Level town ground: no slopes, no dunes. */
  flat: (x: number, z: number) => boolean
  keep: (p: { x: number; z: number }) => void
}

export function buildLand(data: KotaData): Land {
  const id = data.id
  const here = COUNTRY[id]
  const [X, Y] = data.half
  const { river, canal } = here
  const past = (v: number, edge: number) => Math.max(0, Math.abs(v) - edge)

  const bendX = river ? (z: number) => river.sign * 46 * (1 - Math.cos(past(z, Y + 40) / 300)) : undefined
  const bendZ = canal ? (x: number) => 34 * (1 - Math.cos(past(x, X + 34) / 260)) * (x > 0 ? 1 : -1) : undefined

  /** Metres out over the river (below zero on the town's side). */
  const over = (x: number, z: number) => (river ? river.sign * (x - bendX!(z)) - river.bank : canal ? canal.half - Math.abs(z - bendZ!(x)) : -99)

  const dune = (x: number, z: number) => {
    const side = river ? Math.max(0, -river.sign * x - X - 18) : past(x, X + 18)
    const out = Math.max(side, past(z, Y + 18))
    if (out <= 0) return 0
    // Low by the water, where the floods level the land.
    const r = over(x, z)
    const dry = r > -99 ? smooth(6, 95, -r) : 1
    return Math.min(out / 70, 1) * dry * here.dunes * (valueNoise(x / 70 + 9, z / 90) * 9 + valueNoise(x / 23, z / 23 + 5) * 2.4)
  }

  const bed = (r: number, wide: number) => {
    if (r <= 0) return 0
    if (r < wide / 2) return -1.75 * smooth(-0.1, 3.6, r) - 0.9 * smooth(3, 14, r)
    const back = wide - r
    if (back > 0) return -1.75 * smooth(-3, 6, back) - 0.9 * smooth(5, 16, back)
    return 0
  }

  const height = (u: number, w: number, x: number, z: number) => {
    if (river) {
      const r = river.sign * u - river.bank
      if (r <= 0) return dune(x, z)
      if (r < river.wide) return bed(r, river.wide)
      const far = r - river.wide
      return 0.5 * smooth(0, 9, far) + smooth(60, 260, far) * here.dunes * valueNoise(x / 80, z / 95) * 8
    }
    if (canal) {
      const r = canal.half - Math.abs(w)
      if (r <= 0) return dune(x, z)
      return -1.55 * smooth(-0.1, Math.min(2.6, canal.half * 0.5), r)
    }
    return dune(x, z)
  }

  const EDGE = 2600
  const shore = [-6, -3, -1.2, 0, 0.45, 0.95, 1.6, 2.4, 3.4, 5, 8, 14]
  const markX = river ? [...shore, ...shore.map((v) => river.wide - v), river.wide + 9].map((v) => river.sign * (river.bank + v)) : []
  const markZ = canal ? [-5, -2, 0, 0.35, 0.8, 1.4, 2.1, 3].flatMap((v) => [canal.half - v, v - canal.half]) : []
  const xs = lines(X + 60, 7, EDGE, 26, markX)
  const zs = lines(Y + 60, 7, EDGE, 26, markZ)
  const sand = new Field(xs, zs, height, { x: bendX, z: bendZ })

  const rock: Land['rock'] = []
  if (here.rock) {
    const span = id === 'damsyik' ? { x: lines(230, 5.5, 900, 18), z: lines(200, 5.5, 900, 16, [], -900, -38) } : id === 'fustat' ? { x: lines(330, 6, 700, 8, [], 118, 700), z: lines(330, 7, 640, 10) } : { x: lines(210, 5, 900, 18), z: lines(210, 5, 900, 18) }
    rock.push({ field: new Field(span.x, span.z, (_u, _w, x, z) => here.rock!(x, z)), stone: here.stone! })
  }
  for (const k of data.hills.filter((h) => h.zone !== '00-Kawasan-Kota' && id === 'makkah')) rock.push({ field: knoll({ x: k.at[0], z: k.at[1], l: k.l, w: k.w, h: k.h }), stone: here.stone! })

  let water: Land['water'] = null
  if (river || canal) {
    const near = river ? [-3, 0, 1.2, 3, 7, 16, 30].flatMap((v) => [v, river.wide - v]).map((v) => river.sign * (river.bank + v)).sort((a, b) => a - b) : xs
    const cross = canal ? [-canal.half - 1, -canal.half + 1.5, -canal.half + 4, 0, canal.half - 4, canal.half - 1.5, canal.half + 1].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 0.3) : zs
    const wide = river ? river.wide : canal!.half * 2
    const deepAt = river ? 16 : canal!.half
    water = {
      field: new Field(near, cross, () => (river ? WATER_RIVER : WATER_CANAL), { x: bendX, z: bendZ }),
      flow: river ? [0, river.flow] : [canal!.flow, 0],
      at: (x, z) => {
        const r = over(x, z)
        return smooth(0, deepAt, Math.min(r, wide - r))
      },
    }
  }

  /** Farmland by the water: palm gardens and fields, greenest at the bank. */
  const green = (x: number, z: number) => {
    const r = over(x, z)
    // Never one even lawn: worn bare between the houses, thick in patches.
    const patch = valueNoise(x / 27 + 4, z / 27) * 0.6 + valueNoise(x / 8.5, z / 8.5 + 3) * 0.4
    let g = here.green * (0.12 + 0.88 * smooth(0.28, 0.72, patch))
    if (r > -99) {
      const near = river && r > river.wide ? smooth(river.wide + 230, river.wide + 60, r) : r > 0 ? 0.4 : smooth(river ? 26 : 16, 1, -r) * (Math.max(past(x, X), past(z, Y)) > 0 ? 1 : 0.65)
      g = Math.max(g, near * (0.55 + 0.45 * valueNoise(x / 17, z / 17 + 8)))
    }
    return Math.min(1, g)
  }

  const paint: Paint = (x, z, y) => {
    const n = valueNoise(x / 38, z / 38) * 0.6 + valueNoise(x / 11 + 40, z / 11) * 0.4
    const k = 0.84 + n * 0.24 + Math.min(Math.max(y, 0), 8) * 0.012
    const g = green(x, z)
    const r = over(x, z)
    // Dark and damp where the water comes and goes.
    const damp = r > -99 ? smooth(-1.6, 0.6, Math.min(r, river ? river.wide - r : 99)) : 0
    const wet = 1 - damp * 0.52
    const out = Math.max(river ? Math.max(0, -river.sign * x - X) : past(x, X), past(z, Y))
    const wind = Math.max(0.1 + 0.9 * smooth(0, 95, out) * here.dunes * (1 - g), g * 0.34)
    return [k * wet * (1 - g * 0.53), k * wet * (0.985 - g * 0.2), k * wet * (0.96 - g * 0.55), wind]
  }

  const at = (x: number, z: number) => {
    let y = sand.at(x, z)
    for (const { field } of rock) if (field.covers(x, z)) y = Math.max(y, field.at(x, z))
    return y
  }

  const [ex, ez] = [X + BEYOND, Y + BEYOND]
  return {
    sand,
    rock,
    water,
    river: river ?? null,
    canal: canal ?? null,
    at,
    toWater: (x, z) => -over(x, z),
    green,
    paint,
    flat: (x, z) => Math.abs(x) < X + 18 && Math.abs(z) < Y + 18 && Math.abs(at(x, z)) < 0.02,
    keep: (p) => {
      p.x = Math.max(-ex, Math.min(ex, p.x))
      p.z = Math.max(-ez, Math.min(ez, p.z))
      // Out of the town nothing stands along the bank: the water itself stops one there.
      if (river && Math.abs(p.z) > Y - 1) {
        const r = over(p.x, p.z)
        if (r > -0.5) p.x -= river.sign * (r + 0.5)
      }
      if (canal && Math.abs(p.x) > X - 1) {
        const mid = bendZ!(p.x)
        const off = p.z - mid
        if (Math.abs(off) < canal.half + 0.5) p.z = mid + (off < 0 ? -1 : 1) * (canal.half + 0.5)
      }
    },
  }
}

/** A small rocky hill one can climb. */
function knoll(k: Knoll) {
  const reach = [k.l * 0.72, k.w * 0.85]
  const line = (half: number, mid: number) => Array.from({ length: Math.ceil(half / 0.42) * 2 + 1 }, (_, i, ) => mid - half + (i * half) / Math.ceil(half / 0.42))
  return new Field(line(reach[0], k.x), line(reach[1], k.z), (_u, _w, x, z) => {
    const dx = (x - k.x) / (k.l / 2)
    const dz = (z - k.z) / (k.w / 2)
    const e = Math.hypot(dx, dz) + (valueNoise(x / 3.1 + 2, z / 3.1) - 0.5) * 0.34
    const body = 1 - smooth(0.12, 1.12, e)
    const c = ridged(x + 4, z, 7.5) * 0.5 + ridged(x, z + 3, 3.4) * 0.32 + ridged(x, z, 1.7) * 0.18
    const h = k.h * body * (0.66 + c * 0.55)
    return h + 0.22 * Math.sin(h * 2.6 + valueNoise(x / 4, z / 4) * 6) * smooth(0.4, 1.6, h) - 0.55 * (1 - smooth(0, 0.22, body))
  })
}
