import * as THREE from 'three'
import type { Builder, Frame } from './kit'

/*
 * Hand-built mud walls. The outside of a house is one skin that runs round the four faces and
 * over the parapet: rounded corners, walls that lean in a little as they rise, a crest worn
 * uneven by rain, and windows that are true holes with deep sides. One skin has no joints,
 * so no light shows between its parts.
 * The skin only ever goes inwards from the plan (never out), so the collision boxes still hold.
 */

export type Side = 'front' | 'right' | 'back' | 'left'

/** An opening in a face: x from the face's middle (seen from outside), y of its foot. */
export interface Hole {
  x: number
  y: number
  w: number
  h: number
  /** How deep its sides go. Left open behind (a doorway) when `open`. */
  deep?: number
  open?: boolean
}

export interface Skin {
  W: number
  D: number
  x: number
  z: number
  y0: number
  /** The roof's height; the parapet stands on it. */
  roof: number
  parapet: number
  /** How much higher the parapet stands at the corners. */
  corner: number
  /** How far in from the plan the foot of the wall already stands. */
  inset?: number
  holes?: Partial<Record<Side, Hole[]>>
}

export const LEAN = 0.022
const ROUND = 0.34
const PARAPET_T = 0.3

const fract = (v: number) => v - Math.floor(v)
const rand = (x: number, y: number, z: number) => fract(Math.sin(x * 127.1 + y * 269.5 + z * 311.7) * 43758.5453)
const ease = (t: number) => t * t * (3 - 2 * t)
const step = (a: number, b: number, v: number) => ease(Math.max(0, Math.min(1, (v - a) / (b - a))))

/** Smooth noise, 0..1. */
export function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const iz = Math.floor(z)
  const fx = ease(x - ix)
  const fy = ease(y - iy)
  const fz = ease(z - iz)
  let v = 0
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 2; b++)
      for (let c = 0; c < 2; c++) v += (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (c ? fz : 1 - fz) * rand(ix + a, iy + b, iz + c)
  return v
}

/** Every house starts at another place in the picture. */
const shiftOf = (f: Frame) => (f.m.elements[12] * 1.37 + f.m.elements[14] * 2.11) % 23

/** How far in the skin stands at a height above the wall's foot (without the hand-made unevenness). */
export const leanAt = (above: number) => 0.02 + above * LEAN

interface Column {
  x: number
  z: number
  nx: number
  nz: number
  side: Side | null
  /** Along the face, from its middle. */
  u: number
  /** 1 at a corner, 0 along the wall. */
  bump: number
}

const SIDES: { side: Side; nx: number; nz: number }[] = [
  { side: 'front', nx: 0, nz: 1 },
  { side: 'right', nx: 1, nz: 0 },
  { side: 'back', nx: 0, nz: -1 },
  { side: 'left', nx: -1, nz: 0 },
]

/** Sorted cuts with no gap wider than `gap` between them. */
function filled(cuts: number[], gap: number) {
  const s = [...new Set(cuts.map((v) => Math.round(v * 1000) / 1000))].sort((a, b) => a - b)
  const out = [s[0]]
  for (let i = 1; i < s.length; i++) {
    const n = Math.ceil((s[i] - s[i - 1]) / gap - 1e-6)
    for (let k = 1; k <= n; k++) out.push(s[i - 1] + ((s[i] - s[i - 1]) * k) / n)
  }
  return out
}

function columns(k: Skin, R: number): Column[] {
  const out: Column[] = []
  for (const { side, nx, nz } of SIDES) {
    const across = nz !== 0
    const L = across ? k.W : k.D
    const depth = (across ? k.D : k.W) / 2
    const end = L / 2 - R
    const cuts = [-end, end]
    for (const e of [0.22, 0.75]) if (end - e > 0.2) cuts.push(-end + e, end - e)
    for (const h of k.holes?.[side] ?? []) cuts.push(h.x - h.w / 2, h.x + h.w / 2)
    // The face's own x runs to the right for someone looking at it from outside.
    const ux = nz
    const uz = -nx
    for (const u of filled(cuts, 2.4)) {
      const edge = end - Math.abs(u)
      out.push({ x: k.x + nx * depth + ux * u, z: k.z + nz * depth + uz * u, nx, nz, side, u, bump: 1 - step(0.02, 0.78, edge) })
    }
    // The rounded corner to the next face.
    const mx = k.x + nx * (depth - R) + ux * end
    const mz = k.z + nz * (depth - R) + uz * end
    for (const t of [0.25, 0.5, 0.75]) {
      const c = Math.cos((t * Math.PI) / 2)
      const s = Math.sin((t * Math.PI) / 2)
      const ax = nx * c + ux * s
      const az = nz * c + uz * s
      out.push({ x: mx + ax * R, z: mz + az * R, nx: ax, nz: az, side: null, u: 0, bump: 1 })
    }
  }
  return out
}

/**
 * Adds the outside of one block (faces, parapet, sides of its openings). Returns how far in
 * the skin stands at a place on a face, for small things set into it.
 */
export function skin(b: Builder, f: Frame, k: Skin) {
  const cols = columns(k, Math.min(ROUND, k.W / 5, k.D / 5))
  const base = k.inset ?? 0
  // The same place in the city always gets the same unevenness, whichever house it belongs to.
  const at = new THREE.Vector3()
  const uneven = (x: number, y: number, z: number, scale: number) => {
    at.set(x, y, z).applyMatrix4(f.m)
    return noise(at.x / scale + 7.3, at.y / scale, at.z / scale + 3.1)
  }
  const crest = cols.map((c) => k.roof + k.parapet + k.corner * c.bump + (uneven(c.x, k.roof, c.z, 1.3) - 0.5) * 0.13)
  const cuts = [k.y0, k.roof]
  for (const list of Object.values(k.holes ?? {})) for (const h of list) cuts.push(h.y, h.y + h.h)
  const rows = filled(cuts, 1.8)
  const inAt = (c: Column, y: number) => base + leanAt(y - k.y0) + uneven(c.x, y, c.z, 1.7) * 0.05

  // The plaster's picture is wrapped round the house: metres along the walls, metres up. The first
  // column is laid twice, so the wrapping can end where it began.
  const round = cols.map(() => 0)
  for (let i = 1; i < cols.length; i++) round[i] = round[i - 1] + Math.hypot(cols[i].x - cols[i - 1].x, cols[i].z - cols[i - 1].z)
  round.push(round[cols.length - 1] + Math.hypot(cols[0].x - cols[cols.length - 1].x, cols[0].z - cols[cols.length - 1].z))
  cols.push(cols[0])
  crest.push(crest[0])
  const from = shiftOf(f) + k.y0 * 3.7
  const position: number[] = []
  const drop: number[] = []
  const uv: number[] = []
  const put = (c: Column, i: number, inset: number, y: number, v = y) => {
    position.push(c.x - c.nx * inset, y, c.z - c.nz * inset)
    drop.push(crest[i] - y)
    uv.push(from + round[i], v)
  }
  const n = cols.length
  for (const y of rows) cols.forEach((c, i) => put(c, i, inAt(c, y), y))
  // Up to the crest, round over it, and down to the roof behind.
  const lip = 0.13
  const over: [number, number][] = [
    [0, 0],
    [0.12, 0.65],
    [0.4, 0.97],
    [0.85, 0.75],
    [1, 0],
  ]
  for (const [across, up] of over)
    cols.forEach((c, i) => put(c, i, inAt(c, k.roof) + 0.012 + across * PARAPET_T, crest[i] - lip + up * lip, crest[i] - lip + (across + up * 0.3) * 0.36))
  cols.forEach((c, i) => put(c, i, inAt(c, k.roof) + 0.02 + PARAPET_T, k.roof - 0.06, crest[i] + 0.7))

  const total = position.length / 3 / n
  const index: number[] = []
  const inHole = (a: Column, c: Column, y: number) => {
    if (!a.side || a.side !== c.side) return false
    const u = (a.u + c.u) / 2
    return (k.holes?.[a.side] ?? []).some((h) => Math.abs(u - h.x) < h.w / 2 && y > h.y && y < h.y + h.h)
  }
  for (let j = 0; j + 1 < total; j++) {
    for (let i = 0; i + 1 < n; i++) {
      const i1 = i + 1
      if (j + 1 < rows.length && inHole(cols[i], cols[i1], (rows[j] + rows[j + 1]) / 2)) continue
      const a = j * n + i
      const e = j * n + i1
      index.push(a, e, a + n, e, e + n, a + n)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('drop', new THREE.Float32BufferAttribute(drop, 1))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  // The two copies of the first column are one edge of one wall: they share the light.
  const normal = g.getAttribute('normal')
  const sum = new THREE.Vector3()
  for (let j = 0; j < total; j++) {
    const a = j * n
    const e = a + n - 1
    sum.set(normal.getX(a) + normal.getX(e), normal.getY(a) + normal.getY(e), normal.getZ(a) + normal.getZ(e)).normalize()
    for (const i of [a, e]) normal.setXYZ(i, sum.x, sum.y, sum.z)
  }
  b.add('mud', g, f)

  for (const { side, nx, nz } of SIDES) {
    const across = nz !== 0
    const depth = (across ? k.D : k.W) / 2
    const face = (u: number): Column => ({ x: k.x + nx * depth + nz * u, z: k.z + nz * depth - nx * u, nx, nz, side, u, bump: 0 })
    for (const h of k.holes?.[side] ?? []) reveal(b, f, h, face, inAt, k.roof + k.parapet)
  }
  return (side: Side, u: number, y: number) => {
    const { nx, nz } = SIDES.find((s) => s.side === side)!
    const depth = (nz !== 0 ? k.D : k.W) / 2
    return inAt({ x: k.x + nx * depth + nz * u, z: k.z + nz * depth - nx * u, nx, nz, side, u, bump: 0 }, y)
  }
}

export type SkinDepth = ReturnType<typeof skin>

/** The four sides of an opening, from the skin back into the wall, and the dark behind a window. */
function reveal(b: Builder, f: Frame, h: Hole, face: (u: number) => Column, inAt: (c: Column, y: number) => number, top: number) {
  const deep = h.deep ?? 0.24
  const x0 = h.x - h.w / 2
  const x1 = h.x + h.w / 2
  const y0 = h.y
  const y1 = h.y + h.h
  const ring: [number, number][] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]
  const p = (u: number, y: number, back: boolean) => {
    const c = face(u)
    const inset = back ? deep : inAt(c, y)
    return [c.x - c.nx * inset, y, c.z - c.nz * inset]
  }
  const position: number[] = []
  const drop: number[] = []
  const index: number[] = []
  for (let i = 0; i < 4; i++) {
    // A doorway has no sill of its own.
    if (h.open && i === 0) continue
    const [ua, ya] = ring[i]
    const [ub, yb] = ring[(i + 1) % 4]
    const at = position.length / 3
    position.push(...p(ua, ya, false), ...p(ub, yb, false), ...p(ub, yb, true), ...p(ua, ya, true))
    drop.push(top - ya, top - yb, top - yb, top - ya)
    index.push(at, at + 1, at + 2, at, at + 2, at + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('drop', new THREE.Float32BufferAttribute(drop, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  b.add('mud', g, f)
  if (h.open) return
  const back = new THREE.BufferGeometry()
  back.setAttribute('position', new THREE.Float32BufferAttribute(ring.flatMap(([u, y]) => p(u, y, true)), 3))
  back.setIndex([0, 1, 2, 0, 2, 3])
  back.computeVertexNormals()
  b.add('dark', back, f)
}

/** A free-standing wall (round a yard): rounded ends and top, standing on y0, centred on x/z. */
export function mudWall(b: Builder, f: Frame, w: number, h: number, d: number, x: number, y0: number, z: number) {
  const long = w >= d
  const L = long ? w : d
  const t = long ? d : w
  const nu = Math.max(1, Math.ceil(L / 2.2))
  // Seen from its end: up one side, over the top, down the other.
  const half = t / 2
  const section: [number, number][] = [
    [0, 0],
    [0.02, h * 0.5],
    [0.035, h - 0.12],
    [0.07, h - 0.035],
    [half, h],
  ]
  const outline = [...section.map(([i, y]) => [half - i, y]), ...section.slice(0, -1).reverse().map(([i, y]) => [i - half, y])]
  const position: number[] = []
  const drop: number[] = []
  const uv: number[] = []
  const at = new THREE.Vector3()
  const m = outline.length
  const from = shiftOf(f) + x + z
  // Up one side, over, and on down the other.
  const over = outline.map(() => 0)
  for (let j = 1; j < m; j++) over[j] = over[j - 1] + Math.hypot(outline[j][0] - outline[j - 1][0], outline[j][1] - outline[j - 1][1])
  // Along the wall; its ends taper, so a corner of the yard is round and not cut with a knife.
  const taper: [number, number][] = [
    [0, 0.42],
    [0.045, 0.74],
    [0.13, 0.95],
  ]
  const runs: [number, number][] = [...taper]
  for (let i = 0; i <= nu; i++) runs.push([0.26 + ((L - 0.52) * i) / nu, 1])
  runs.push(...taper.map(([a, k]): [number, number] => [L - a, k]).reverse())
  const last = runs.length - 1
  for (const [along, wide] of runs) {
    const u = -L / 2 + along
    for (const [j, [s0, y]] of outline.entries()) {
      const s = s0 * wide
      const px = x + (long ? u : s)
      const pz = z + (long ? s : -u)
      at.set(px, y, pz).applyMatrix4(f.m)
      const k = noise(at.x / 1.5, at.y / 1.5 + 5, at.z / 1.5)
      const thin = 1 - (0.05 * k) / half
      const py = y0 + y - (y > h * 0.6 ? 0.07 * noise(at.x / 0.9, 2, at.z / 0.9) : 0)
      position.push(x + (long ? u : s * thin), py, z + (long ? s * thin : -u))
      drop.push(h - y)
      // The far side runs the other way along, so both read upright.
      uv.push(from + (j < m / 2 ? u : -u), j < m / 2 ? over[j] : over[m - 1] - over[j])
    }
  }
  const index: number[] = []
  for (let i = 0; i < last; i++)
    for (let j = 0; j + 1 < m; j++) {
      const a = i * m + j
      index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('drop', new THREE.Float32BufferAttribute(drop, 1))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  b.add('mud', g, f)
  // Its two ends.
  for (const e of [0, last]) {
    const cap: number[] = []
    const capDrop: number[] = []
    for (let j = 0; j < m; j++) {
      cap.push(...position.slice((e * m + j) * 3, (e * m + j) * 3 + 3))
      capDrop.push(drop[e * m + j])
    }
    const fan: number[] = []
    for (let j = 1; j + 1 < m; j++) fan.push(...(e ? [0, j + 1, j] : [0, j, j + 1]))
    const c = new THREE.BufferGeometry()
    c.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3))
    c.setAttribute('drop', new THREE.Float32BufferAttribute(capDrop, 1))
    c.setIndex(fan)
    c.computeVertexNormals()
    b.add('mud', c, f)
  }
}

/** A round pier of mud at a corner of a yard: it hides the joint of the two walls, a little fatter at its foot. */
export function mudPier(b: Builder, f: Frame, x: number, z: number, r: number, h: number) {
  const around = 18
  // From the ground up, over a soft shoulder, to the middle of the top: height and radius.
  const rings: [number, number][] = [
    [0, r * 1.1],
    [h * 0.25, r * 1.02],
    [h * 0.6, r],
    [h - 0.16, r * 0.97],
    [h - 0.05, r * 0.86],
    [h, r * 0.6],
    [h + 0.025, 0.001],
  ]
  const position: number[] = []
  const drop: number[] = []
  const uv: number[] = []
  const at = new THREE.Vector3()
  const from = shiftOf(f) + x * 1.7 + z
  let along = 0
  rings.forEach(([y, radius], j) => {
    if (j) along += Math.hypot(y - rings[j - 1][0], radius - rings[j - 1][1])
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2
      const [cx, cz] = [Math.cos(a), Math.sin(a)]
      at.set(x + cx * r, y, z + cz * r).applyMatrix4(f.m)
      const lump = 1 + (noise(at.x / 0.7, at.y / 0.9 + 5, at.z / 0.7) - 0.5) * 0.1
      position.push(x + cx * radius * lump, y, z + cz * radius * lump)
      drop.push(h - y)
      uv.push(from - a * r, along)
    }
  })
  const index: number[] = []
  const w = around + 1
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i < around; i++) {
      const a = j * w + i
      index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('drop', new THREE.Float32BufferAttribute(drop, 1))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  // The seam's two edges share one direction, so no line shows up the back.
  const n = g.getAttribute('normal') as THREE.BufferAttribute
  for (let j = 0; j < rings.length; j++) {
    const [p, q] = [j * w, j * w + around]
    at.set(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize()
    n.setXYZ(p, at.x, at.y, at.z)
    n.setXYZ(q, at.x, at.y, at.z)
  }
  b.add('mud', g, f)
}
