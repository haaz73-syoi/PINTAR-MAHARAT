import * as THREE from 'three'
import { BOUNDS, PORTAL, SOLIDS, UPPER_SOLIDS, type Box } from './layout'
import { DOORS, ease } from './doors'
import { FURNITURE, FURNITURE_UP } from './houses'
import { landmarkSolids } from './aset'
import { v2Collide } from './tapakV2'
import { tentCollide } from './khemah'

/**
 * Everything solid now on a floor (0 the ground, 1 upstairs in a two-storey house):
 * walls, furniture, and the doors that are (mostly) closed.
 */
/** Solid things added by a chapter (Bab 1's trough, benches, porch), on the ground floor. */
export const EXTRA_SOLIDS: Box[] = []

/**
 * Everything solid on a floor. Given a point, the other masjids' solid parts are included when the
 * point is at (or within `reach` of) their place; without one they are left out.
 */
export function* solids(level: number, x?: number, z?: number, reach = 2) {
  if (level === 0) {
    yield* SOLIDS
    yield* FURNITURE
    yield* EXTRA_SOLIDS
    if (x !== undefined && z !== undefined) yield* landmarkSolids(x, z, reach)
  } else {
    yield* UPPER_SOLIDS
    yield* FURNITURE_UP
  }
  for (const d of DOORS) if (d.level === level && !d.dynamic && ease(d.t) < 0.55) yield d.box
}

/** A round obstacle that can move (an animal, a hitching post). */
export interface Circle {
  x: number
  z: number
  r: number
}

/** Moving round obstacles, filled in by the herd every frame (see mounts.ts). */
export const CIRCLES: { list: (Circle & { owner?: unknown })[] } = { list: [] }

/** Push a circle of the given radius out of every box and round obstacle it overlaps (2D). */
export function collide(p: THREE.Vector3, level: number, radius: number, ignore?: unknown) {
  for (let pass = 0; pass < 2; pass++) {
    for (const b of solids(level, p.x, p.z, radius + 1)) pushOutOfBox(p, b, radius)
    if (level === 0) {
      // The V2 places (Quba'): turned walls and pillars, and door leaves where they are now.
      v2Collide(p, radius)
      tentCollide(p, radius)
      for (const c of CIRCLES.list) {
        if (ignore !== undefined && c.owner === ignore) continue
        const dx = p.x - c.x
        const dz = p.z - c.z
        const d = Math.hypot(dx, dz)
        const min = radius + c.r
        if (d >= min || d < 1e-6) continue
        p.x = c.x + (dx / d) * min
        p.z = c.z + (dz / d) * min
      }
    }
  }
  p.x = Math.max(BOUNDS.x0 + 6, Math.min(BOUNDS.x1 - 6, p.x))
  p.z = Math.max(Math.max(PORTAL.z - 4, BOUNDS.z0 + 4), Math.min(BOUNDS.z1 - 4, p.z))
}

function pushOutOfBox(p: THREE.Vector3, b: Box, radius: number) {
  if (p.x < b.minX - radius || p.x > b.maxX + radius || p.z < b.minZ - radius || p.z > b.maxZ + radius) return
  const cx = Math.max(b.minX, Math.min(p.x, b.maxX))
  const cz = Math.max(b.minZ, Math.min(p.z, b.maxZ))
  const dx = p.x - cx
  const dz = p.z - cz
  const d = Math.hypot(dx, dz)
  if (d >= radius) return
  if (d > 1e-5) {
    p.x = cx + (dx / d) * radius
    p.z = cz + (dz / d) * radius
  } else {
    // Centre inside the box: leave by the nearest side.
    const options = [
      [b.minX - radius - p.x, 0],
      [b.maxX + radius - p.x, 0],
      [0, b.minZ - radius - p.z],
      [0, b.maxZ + radius - p.z],
    ].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]))
    p.x += options[0][0]
    p.z += options[0][1]
  }
}
