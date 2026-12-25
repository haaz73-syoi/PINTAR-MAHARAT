import * as THREE from 'three'
import raw from './layout.json'
import model from './khemah.json'
import { kini } from '../kota/kini'

/*
 * The tents of the caravan ground: where each stands and what is solid in it. The model is the owner's
 * (RAWI-Khemah-Karavan.blend); tools/blender/khemah/karavan.py writes khemah.json from it (the solid
 * parts, in the tent's own frame: x along the tent, +z out of its open front). Drawn by KhemahBadwi.tsx.
 */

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
  /** The hearth (world). */
  fire: [number, number]
}

const PARTS: Part[] = model.solids.map(([x, z, w, d, top]) => ({ x, z, hx: w / 2, hz: d / 2, top }))
/** Half the length, and how far the open front and the back wall are from the middle. */
export const TENT_HALF = model.half as [number, number, number]
const [HX, FRONT, REAR] = TENT_HALF
const [RX0, RZ0, RX1, RZ1, RUG] = model.rug

export const TENTS: Tent[] = (raw.tents as [number, number, number][]).map(([x, z, deg]) => {
  const rot = THREE.MathUtils.degToRad(deg)
  const c = Math.cos(rot)
  const s = Math.sin(rot)
  const [fx, fz] = model.fire
  return { x, z, rot, c, s, fire: [x + fx * c + fz * s, z - fx * s + fz * c] }
})

/** Ropes and hearth reach this far from a tent's middle. */
const REACH = 8.2
/** Anything wider than a person (an animal, a rider) stays out: ropes and a low roof. */
const TOO_WIDE = 0.5

const toLocal = (t: Tent, x: number, z: number) => {
  const dx = x - t.x
  const dz = z - t.z
  return { x: dx * t.c - dz * t.s, z: dx * t.s + dz * t.c }
}

const under = (x: number, z: number, more = 0) => Math.abs(x) < HX + more && z < FRONT + more && z > -REAR - more

export function nearTent(x: number, z: number, pad: number) {
  if (kini.kota) return false
  return TENTS.some((t) => {
    const p = toLocal(t, x, z)
    return under(p.x, p.z, 2 + pad)
  })
}

const within = (x: number, z: number, test: (x: number, z: number) => boolean) =>
  !kini.kota &&
  TENTS.some((t) => {
    if (Math.abs(x - t.x) > REACH || Math.abs(z - t.z) > REACH) return false
    const p = toLocal(t, x, z)
    return test(p.x, p.z)
  })

/** Under a tent's roof. */
export const insideTent = (x: number, z: number) => within(x, z, under)

/** The top of the rug inside, the sand everywhere else. */
export const tentFloor = (x: number, z: number) => (within(x, z, (u, v) => u > RX0 && u < RX1 && v > RZ0 && v < RZ1) ? RUG : 0)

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
    if (radius > TOO_WIDE) push({ x: 0, z: (FRONT - REAR) / 2, hx: HX, hz: (FRONT + REAR) / 2, top: 3 })
    for (const b of PARTS) push(b)
    p.x = t.x + q.x * t.c + q.z * t.s
    p.z = t.z - q.x * t.s + q.z * t.c
  }
}

/** Distance along a ray (the camera's) to the first wall or roof of a tent, or Infinity. */
export function tentRayHit(o: THREE.Vector3, d: THREE.Vector3) {
  let best = Infinity
  if (kini.kota) return best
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
    for (const w of PARTS) if (w.top >= 2) hit(w.x - w.hx, w.x + w.hx, 0, w.top, w.z - w.hz, w.z + w.hz)
    // The roof, in steps from the ridge down to the eaves.
    for (const [z0, z1, y0, y1] of [[0, 0.8, 2.8, 3.3], [0.8, 1.6, 2.5, 3.0], [1.6, 2.4, 2.2, 2.7]]) {
      hit(-HX, HX, y0, y1, z0, z1)
      hit(-HX, HX, y0, y1, -z1, -z0)
    }
  }
  return best
}
