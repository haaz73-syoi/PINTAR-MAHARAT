import * as THREE from 'three'
import raw from './layout.json'
import { kini } from '../kota/kini'

/*
 * The open country round the town: dunes, the low hills on the horizon, Jabal Uhud and Jabal Sila'
 * (the owner's models, tools/gunung/proses.mjs). Everything here can be walked, ridden and climbed.
 * Heights are read from the very triangles that are drawn, so feet rest on what one sees.
 */
const TOWN = { x0: -raw.size / 2, x1: raw.east, z0: -raw.size / 2, z1: raw.size / 2 }
/** As far as one can go: past the last hill on every side, and all of Uhud to the north. */
export const COUNTRY = { x0: -1700, x1: 5200, z0: -4280, z1: 1700 }

/** Out of the town's own square, where the ground is no longer flat. */
export const inCountry = (x: number, z: number) => x < TOWN.x0 || x > TOWN.x1 || z < TOWN.z0 || z > TOWN.z1

/* ---------- noise ---------- */

function hash(x: number, z: number) {
  const k = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return k - Math.floor(k)
}

/** Smooth 0..1 noise for ground colour, dunes and hills. */
export function valueNoise(x: number, z: number) {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const fx = x - xi
  const fz = z - zi
  const u = fx * fx * (3 - 2 * fx)
  const v = fz * fz * (3 - 2 * fz)
  const a = hash(xi, zi)
  const b = hash(xi + 1, zi)
  const c = hash(xi, zi + 1)
  const d = hash(xi + 1, zi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/* ---------- the sand and its dunes ---------- */

/** Half the width of the ground: past the end of Uhud and out of sight in the haze. */
export const GROUND_EDGE = 7000

/**
 * Where the ground's grid lines fall along one axis, from -edge to edge: every `step` metres up to
 * `inner` either side of the centre, then `outer` cells each side growing to reach the edge.
 */
function groundLine(inner: number, step: number, edge: number, outer: number) {
  const n = Math.ceil(inner / step)
  const near = Array.from({ length: n + 1 }, (_, i) => (i * inner) / n)
  // Cells grow by the same factor each time; find it so the last one lands on the edge.
  let lo = 1
  let hi = 2
  for (let k = 0; k < 60; k++) {
    const r = (lo + hi) / 2
    const span = (step * (r ** outer - 1)) / (r - 1)
    if (span > edge - inner) hi = r
    else lo = r
  }
  const far: number[] = []
  let at = inner
  let cell = step
  for (let i = 0; i < outer; i++) {
    at += cell
    cell *= lo
    far.push(i === outer - 1 ? edge : at)
  }
  const half = [...near, ...far]
  return [...half.slice(1).reverse().map((v) => -v), ...half]
}

/** The ground's grid lines (cells of 8 m where people walk and the dunes begin, then wider and wider). */
export const LINE_X = groundLine(TOWN.x1 + 70, 8, GROUND_EDGE, 48)
export const LINE_Z = groundLine(TOWN.z1 + 70, 8, GROUND_EDGE, 60)

/** Height of the dunes at a corner of the grid: none in the town. */
export function dune(x: number, z: number) {
  const out = Math.max(TOWN.x0 - 45 - x, x - (TOWN.x1 + 45), Math.abs(z) - (TOWN.z1 + 25), 0)
  return Math.min(out / 60, 1) * (valueNoise(x / 70 + 9, z / 90) * 9 + valueNoise(x / 23, z / 23 + 5) * 2.5)
}

const cellOf = (line: number[], v: number) => {
  let lo = 0
  let hi = line.length - 2
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1
    if (line[m] <= v) lo = m
    else hi = m - 1
  }
  return lo
}

/** The sand as it is drawn (each cell of the grid is two triangles). */
export function sandHeight(x: number, z: number) {
  const i = cellOf(LINE_X, x)
  const j = cellOf(LINE_Z, z)
  const [x0, x1, z0, z1] = [LINE_X[i], LINE_X[i + 1], LINE_Z[j], LINE_Z[j + 1]]
  const u = (x - x0) / (x1 - x0)
  const v = (z - z0) / (z1 - z0)
  const b = dune(x0, z1)
  const d = dune(x1, z0)
  if (u + v <= 1) {
    const a = dune(x0, z0)
    return a + (d - a) * u + (b - a) * v
  }
  const c = dune(x1, z1)
  return c + (b - c) * (1 - u) + (d - c) * (1 - v)
}

/* ---------- mountains ---------- */

/** A drawn surface one can stand on: finds the triangle over a point of the ground. */
export class Surface {
  private cells = new Map<number, number[]>()
  private box = new THREE.Box3()
  private p: Float32Array
  private t: ArrayLike<number>
  private size: number

  constructor(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4, size: number) {
    const a = geometry.getAttribute('position')
    const v = new THREE.Vector3()
    this.p = new Float32Array(a.count * 3)
    this.t = geometry.index!.array
    this.size = size
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(matrix)
      v.toArray(this.p, i * 3)
      this.box.expandByPoint(v)
    }
    const { p, t } = this
    for (let k = 0; k < t.length; k += 3) {
      const [a, b, c] = [t[k] * 3, t[k + 1] * 3, t[k + 2] * 3]
      // Only what faces the sky.
      if ((p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]) <= 1e-6) continue
      const i1 = Math.floor(Math.max(p[a], p[b], p[c]) / size)
      const j1 = Math.floor(Math.max(p[a + 2], p[b + 2], p[c + 2]) / size)
      for (let i = Math.floor(Math.min(p[a], p[b], p[c]) / size); i <= i1; i++)
        for (let j = Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2]) / size); j <= j1; j++) {
          const key = i * 100003 + j
          const list = this.cells.get(key)
          if (list) list.push(k)
          else this.cells.set(key, [k])
        }
    }
  }

  /** Height of the surface under the sky at a point, or null beside it. */
  at(x: number, z: number): number | null {
    const { min, max } = this.box
    if (x < min.x || x > max.x || z < min.z || z > max.z) return null
    const list = this.cells.get(Math.floor(x / this.size) * 100003 + Math.floor(z / this.size))
    if (!list) return null
    const { p, t } = this
    let best: number | null = null
    for (const k of list) {
      const [a, b, c] = [t[k] * 3, t[k + 1] * 3, t[k + 2] * 3]
      const [bx, bz, cx, cz] = [p[b] - p[a], p[b + 2] - p[a + 2], p[c] - p[a], p[c + 2] - p[a + 2]]
      const d = bx * cz - cx * bz
      const u = ((x - p[a]) * cz - cx * (z - p[a + 2])) / d
      const v = (bx * (z - p[a + 2]) - (x - p[a]) * bz) / d
      if (u < -1e-5 || v < -1e-5 || u + v > 1.00001) continue
      const y = p[a + 1] + (p[b + 1] - p[a + 1]) * u + (p[c + 1] - p[a + 1]) * v
      if (best === null || y > best) best = y
    }
    return best
  }
}

export type Mountain = 'uhud' | 'sila'
/** Where each model stands in the world (tapak-v2.json). */
export const MOUNTAINS: Record<Mountain, { model: string; at: [number, number, number] }> = {
  uhud: { model: '/models/gunung/uhud.glb', at: [85, 0, -322] },
  sila: { model: '/models/gunung/sila.glb', at: [-1166.738, 0, -465.943] },
}
/** Filled in as the models arrive (Gunung.tsx). */
export const SURFACES: Partial<Record<Mountain, Surface>> = {}

/** A smooth mountain ridge as one height field (no saw-tooth cones). */
function ridge(cx: number, cz: number, length: number, depth: number, height: number, seed: number) {
  const g = new THREE.PlaneGeometry(length, depth, 96, 18).rotateX(-Math.PI / 2)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = p.getZ(i)
    const along = 1 - Math.pow(Math.abs(x) / (length / 2), 2.2)
    const across = Math.max(0, 1 - Math.pow(Math.abs(z) / (depth / 2), 1.6))
    const rough = 0.62 + valueNoise(x / 90 + seed, z / 70) * 0.3 + valueNoise(x / 26 + seed, z / 24) * 0.12
    p.setY(i, Math.max(0, along) * across * rough * height - 4)
  }
  g.computeVertexNormals()
  g.translate(cx, 0, cz)
  return g
}

/** Low hills to the south and the sides. */
let low: { geometry: THREE.BufferGeometry; surface: Surface }[] | null = null
export function lowHills() {
  low ??= [ridge(-200, 1450, 1500, 300, 70, 7), ridge(1250, -200, 300, 1400, 80, 11), ridge(-1250, -100, 300, 1400, 65, 13)].map((geometry) => ({
    geometry,
    surface: new Surface(geometry, new THREE.Matrix4(), 24),
  }))
  return low
}

/** The mountain underfoot, if any. */
export function mountainAt(x: number, z: number): Mountain | null {
  if (!inCountry(x, z)) return null
  const sand = sandHeight(x, z)
  for (const k of ['uhud', 'sila'] as const) if ((SURFACES[k]?.at(x, z) ?? -Infinity) > sand) return k
  return null
}

/** The ground out in the country (dunes, hills, mountains), or null in the town. */
export function countryHeight(x: number, z: number): number | null {
  if (!inCountry(x, z)) return null
  let y = sandHeight(x, z)
  for (const s of [SURFACES.uhud, SURFACES.sila, ...lowHills().map((h) => h.surface)]) {
    const h = s?.at(x, z)
    if (h !== undefined && h !== null && h > y) y = h
  }
  return y
}

/** Keeps a traveller within the country, and off Uhud and Sila' until their models are there to stand on. */
export function keepInCountry(p: { x: number; z: number }) {
  if (kini.kota) return kini.kota.keep(p)
  p.x = Math.max(SURFACES.sila ? COUNTRY.x0 : -430, Math.min(COUNTRY.x1, p.x))
  p.z = Math.max(SURFACES.uhud ? COUNTRY.z0 : -640, Math.min(COUNTRY.z1, p.z))
}
