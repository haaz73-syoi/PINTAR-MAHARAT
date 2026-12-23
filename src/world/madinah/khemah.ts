import * as THREE from 'three'
import raw from './layout.json'
import sizes from './khemah.json'

/*
 * The Bedouin tents (bayt al-sha'r) of the caravan ground: where each stands and what is solid in it.
 * The models come from tools/blender/khemah/khemah.py, which also writes khemah.json (the solid
 * parts, in the tent's own frame: x along the tent, +z out of its open front). Drawn by Khemah.tsx.
 */
export type TentSize = 'besar' | 'kecil'
export type TentCloth = 'bulu' | 'cerah'

/** A solid part in the tent's frame: centre, half sizes, height. */
interface Part {
  x: number
  z: number
  hx: number
  hz: number
  top: number
}

export interface Tent {
  x: number
  z: number
  /** Turn about the vertical (radians). */
  rot: number
  c: number
  s: number
  size: TentSize
  cloth: TentCloth
  parts: Part[]
  /** Half the length, and how far the open front and the back wall are from the middle. */
  half: [number, number, number]
  /** The hearth (world). */
  fire: [number, number]
}

export const TENTS: Tent[] = (raw.tents as [number, number, number, TentSize, TentCloth][]).map(([x, z, deg, size, cloth]) => {
  const rot = THREE.MathUtils.degToRad(deg)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const of = sizes[size]
  const [fx, fz] = of.fire
  return {
    x,
    z,
    rot,
    c,
    s,
    size,
    cloth,
    parts: of.solids.map(([px, pz, w, d, top]) => ({ x: px, z: pz, hx: w / 2, hz: d / 2, top })),
    half: of.half as [number, number, number],
    fire: [x + fx * c + fz * s, z - fx * s + fz * c],
  }
})

/** Ropes and hearth reach this far from a tent's middle. */
const REACH = 8.2
/** Rugs lie this high on the sand. */
const RUG = 0.025
/** Anything wider than a person (an animal, a rider) stays out: ropes and a low roof. */
const TOO_WIDE = 0.5

const toLocal = (t: Tent, x: number, z: number) => {
  const dx = x - t.x
  const dz = z - t.z
  return { x: dx * t.c - dz * t.s, z: dx * t.s + dz * t.c }
}

const under = (t: Tent, x: number, z: number, more = 0) =>
  Math.abs(x) < t.half[0] + more && z < t.half[1] + more && z > -t.half[2] - more

export function nearTent(x: number, z: number, pad: number) {
  return TENTS.some((t) => Math.hypot(x - t.x, z - t.z) < REACH && under(t, toLocal(t, x, z).x, toLocal(t, x, z).z, 2 + pad))
}

/** Under a tent's roof. */
export function insideTent(x: number, z: number) {
  for (const t of TENTS) {
    if (Math.abs(x - t.x) > REACH || Math.abs(z - t.z) > REACH) continue
    const p = toLocal(t, x, z)
    if (under(t, p.x, p.z)) return true
  }
  return false
}

export function tentFloor(x: number, z: number) {
  return insideTent(x, z) ? RUG : 0
}

/** Push a circle out of the walls, poles and goods of the tents. */
export function tentCollide(p: THREE.Vector3, radius: number) {
  for (const t of TENTS) {
    if (Math.abs(p.x - t.x) > REACH + radius || Math.abs(p.z - t.z) > REACH + radius) continue
    const q = toLocal(t, p.x, p.z)
    const push = (b: Part) => {
      const nx = Math.max(b.x - b.hx, Math.min(q.x, b.x + b.hx))
      const nz = Math.max(b.z - b.hz, Math.min(q.z, b.z + b.hz))
      const dx = q.x - nx
      const dz = q.z - nz
      const d = Math.hypot(dx, dz)
      if (d >= radius) return
      if (d > 1e-6) {
        q.x = nx + (dx / d) * radius
        q.z = nz + (dz / d) * radius
        return
      }
      // Right inside: out by the nearest side.
      const gx = b.hx + radius - Math.abs(q.x - b.x)
      const gz = b.hz + radius - Math.abs(q.z - b.z)
      if (gx < gz) q.x += Math.sign(q.x - b.x || 1) * gx
      else q.z += Math.sign(q.z - b.z || 1) * gz
    }
    if (radius > TOO_WIDE) push({ x: 0, z: (t.half[1] - t.half[2]) / 2, hx: t.half[0], hz: (t.half[1] + t.half[2]) / 2, top: 3 })
    for (const b of t.parts) push(b)
    p.x = t.x + q.x * t.c + q.z * t.s
    p.z = t.z - q.x * t.s + q.z * t.c
  }
}

/** Distance along a ray (the camera's) to the first wall or roof of a tent, or Infinity. */
export function tentRayHit(o: THREE.Vector3, d: THREE.Vector3) {
  let best = Infinity
  for (const t of TENTS) {
    if (Math.abs(o.x - t.x) > 24 || Math.abs(o.z - t.z) > 24) continue
    const q = toLocal(t, o.x, o.z)
    const dx = d.x * t.c - d.z * t.s
    const dz = d.x * t.s + d.z * t.c
    const hit = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      let a = 0
      let b = Infinity
      for (const [p, v, lo, hi] of [[q.x, dx, x0, x1], [o.y, d.y, y0, y1], [q.z, dz, z0, z1]]) {
        if (Math.abs(v) < 1e-8) {
          if (p < lo || p > hi) return
          continue
        }
        const m = (lo - p) / v
        const n = (hi - p) / v
        a = Math.max(a, Math.min(m, n))
        b = Math.min(b, Math.max(m, n))
      }
      if (a <= b && a < best) best = a
    }
    for (const w of t.parts) if (w.top >= 2) hit(w.x - w.hx, w.x + w.hx, 0, w.top, w.z - w.hz, w.z + w.hz)
    // The roof: lower over the back half than over the front.
    hit(-t.half[0], t.half[0], 2.0, 2.7, 0, t.half[1] + 0.3)
    hit(-t.half[0], t.half[0], 1.75, 2.6, -t.half[2], 0)
  }
  return best
}
