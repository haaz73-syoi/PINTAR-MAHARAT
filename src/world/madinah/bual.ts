/*
 * The camera while two people talk (the owner's dialogue drawing, 28 Dec 2026): from beside them, the
 * traveller on one side and the other on the other, close, with both heads above the box. Where walls,
 * people or animals leave no such place, the ordinary camera stays.
 */
import * as THREE from 'three'
import { solids } from './collide'
import { tentRayHit } from './khemah'
import { UPPER_SOLIDS, groundHeight, type Box } from './layout'
import { kini } from '../kota/kini'
import { HERD } from './mounts'
import { CROWD } from './ramai'
import { v2RayHit } from './tapakV2'

export interface Lawan {
  x: number
  z: number
  duduk?: boolean
}
/** Whom the traveller is talking to; set by whoever opened the talk. */
export const bual: { bab1: Lawan | null; misi: Lawan | null } = { bab1: null, misi: null }
/** Farther than this from each other they are not standing together (m). */
const BERSAMA = 5.5
export function lawanBual(x: number, z: number) {
  const o = bual.bab1 ?? bual.misi
  return o && Math.hypot(o.x - x, o.z - z) < BERSAMA ? o : null
}

/** Distance along the ray to the box's surface, or Infinity. */
export function rayBox(o: THREE.Vector3, d: THREE.Vector3, b: Box) {
  let t0 = 0
  let t1 = Infinity
  const axes: [number, number, number, number][] = [
    [o.x, d.x, b.minX, b.maxX],
    [o.y, d.y, b.base ?? 0, b.height],
    [o.z, d.z, b.minZ, b.maxZ],
  ]
  for (const [oo, dd, lo, hi] of axes) {
    if (Math.abs(dd) < 1e-8) {
      if (oo < lo || oo > hi) return Infinity
      continue
    }
    let a = (lo - oo) / dd
    let c = (hi - oo) / dd
    if (a > c) [a, c] = [c, a]
    t0 = Math.max(t0, a)
    t1 = Math.min(t1, c)
    if (t0 > t1) return Infinity
  }
  return t0
}

/** What the camera looks at, and where it stands. */
export interface Sudut {
  sasar: THREE.Vector3
  mata: THREE.Vector3
}
/** How far the traveller is turned towards the camera's back (radians): the first that is clear is taken. */
const PUSING = [0.5, 0.75, 0.25, 1, 0]
/** Nearer than this one sees only faces. */
const DEKAT = 1.9

const ray = new THREE.Vector3()
const dari = new THREE.Vector3()
/** How far one sees from here, up to max. */
function jarakLapang(o: THREE.Vector3, d: THREE.Vector3, max: number, level: number) {
  let t = max
  const di = (b: Box) => o.x > b.minX && o.x < b.maxX && o.z > b.minZ && o.z < b.maxZ
  const uji = (b: Box) => {
    // A person's own post, or the counter they stand at, is not in the way of their face.
    if (!b.seeThrough && b.height - (b.base ?? 0) >= 1.2 && !di(b)) t = Math.min(t, rayBox(o, d, b))
  }
  for (const b of solids(level, o.x, o.z, max + 2)) uji(b)
  if (level === 0) {
    if (!kini.kota) for (const b of UPPER_SOLIDS) uji(b)
    t = Math.min(t, v2RayHit(o, d, t), tentRayHit(o, d))
  }
  return t
}
/** Somebody, or an animal, stands between the camera and those two. */
function terhalang(mata: THREE.Vector3, p: Lawan, q: Lawan) {
  const [mx, mz] = [(p.x + q.x) / 2 - mata.x, (p.z + q.z) / 2 - mata.z]
  const ada = (x: number, z: number, r: number) => {
    const t = Math.min(1, Math.max(0, ((x - mata.x) * mx + (z - mata.z) * mz) / (mx * mx + mz * mz)))
    return Math.hypot(x - mata.x - mx * t, z - mata.z - mz * t) < r + 0.55 * t
  }
  for (const o of CROWD.people) if (Math.hypot(o.pos.x - q.x, o.pos.z - q.z) > 0.6 && ada(o.pos.x, o.pos.z, 0.45)) return true
  for (const a of HERD) if (ada(a.pos.x, a.pos.z, 1.1)) return true
  return false
}

/** A place beside the two of them, or null when there is none. `y` is the floor they stand on. */
export function sudutBual(p: Lawan, q: Lawan, y: number, level = 0): Sudut | null {
  const jarak = Math.hypot(q.x - p.x, q.z - p.z)
  if (jarak < 0.05) return null
  const [ux, uz] = [(q.x - p.x) / jarak, (q.z - p.z) / jarak]
  const sasar = new THREE.Vector3((p.x + q.x) / 2, y + (q.duduk ? 0.92 : 1.08), (p.z + q.z) / 2)
  const jauh = Math.max(2.75, jarak * 1.5)
  let terbaik: Sudut | null = null
  let lapang = DEKAT
  // The traveller on the left as drawn; from the other side only when that one is shut in.
  for (const sisi of [1, -1])
    for (const a of PUSING) {
      const [c, s] = [Math.cos(a) * sisi, Math.sin(a)]
      ray.set(-uz * c - ux * s, 0.13, ux * c - uz * s).normalize()
      const nampak = Math.min(jauh, jarakLapang(sasar, ray, jauh + 0.3, level) - 0.3)
      if (nampak <= lapang + 0.05) continue
      const mata = sasar.clone().addScaledVector(ray, nampak)
      mata.y = Math.max(mata.y, (level ? y : groundHeight(mata.x, mata.z)) + 0.4)
      if (terhalang(mata, p, q)) continue
      // Each face must be seen, not only the space between them.
      if (
        [p, q].some((o) => {
          dari.set(o.x, y + (o.duduk ? 1.1 : 1.4), o.z)
          const d = mata.clone().sub(dari)
          const penuh = d.length()
          return jarakLapang(dari, d.normalize(), penuh, level) < penuh - 0.05
        })
      )
        continue
      if (nampak >= jauh - 0.01) return { sasar, mata }
      lapang = nampak
      terbaik = { sasar, mata }
    }
  return terbaik
}
