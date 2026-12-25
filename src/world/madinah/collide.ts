import * as THREE from 'three'
import { LAYOUT, SOLIDS, UPPER_SOLIDS, type Box } from './layout'
import { DOORS, ease } from './doors'
import { FURNITURE, FURNITURE_UP, HOUSE_PROPS } from './houses'
import { ROCKS } from './batu'
import MORE from './pepejal-tambahan.json'
import { landmarkSolids } from './aset'
import { v2Collide } from './tapakV2'
import { tentCollide } from './khemah'
import { keepInCountry } from './medan'
import { kini } from '../kota/kini'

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
  // Another city has solid things of its own (kota/fizik.ts).
  if (kini.kota) return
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

/* ---------- the map in squares: only what stands near a point is looked at ---------- */

const CELL = 8
/** A box is listed in every square it comes this near to (wider than any body). */
const MARGIN = 1.6
const NOTHING: Entry[] = []
type Entry = { box: Box; door?: (typeof DOORS)[number]; round?: number; prop?: boolean }

/** Round things that never move: cacti, the rocks of the lava fields, hitching posts (added by mounts.ts). */
export const ROUNDS: { x: number; z: number; r: number; height: number }[] = [
  ...LAYOUT.cacti.map(([x, z, , scale]) => ({ x, z, r: 1.12 * scale, height: 2 * scale })),
  ...ROCKS.map((k) => ({ x: k.x, z: k.z, r: k.size * 0.88, height: k.size * (0.15 + k.flat) })),
]

function squares(boxes: Box[], level: number) {
  const map = new Map<number, Entry[]>()
  const put = (e: Entry) => {
    const b = e.box
    for (let i = Math.floor((b.minX - MARGIN) / CELL); i <= Math.floor((b.maxX + MARGIN) / CELL); i++)
      for (let j = Math.floor((b.minZ - MARGIN) / CELL); j <= Math.floor((b.maxZ + MARGIN) / CELL); j++) {
        const k = i * 4096 + j
        const list = map.get(k)
        if (list) list.push(e)
        else map.set(k, [e])
      }
  }
  for (const box of boxes) put({ box })
  if (level === 0) {
    for (const box of HOUSE_PROPS.boxes) put({ box, prop: true })
    for (const { x, z, r, height } of ROUNDS) put({ box: { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, height }, round: r })
  }
  for (const door of DOORS) if (door.level === level && !door.dynamic) put({ box: door.box, door })
  return map
}

/** Parts of the owner's models that had no solid of their own (planters, plinths, posts, the foot of Baqi's wall): measured in the game. */
export const MORE_SOLIDS: Box[] = MORE.boxes.map(([a, b, c, d]) => ({ minX: a / 100, minZ: b / 100, maxX: c / 100, maxZ: d / 100, height: 1.6 }))

let maps: Map<number, Entry[]>[] = []
let counted = -1

/** The walls, furniture and doors in the square of a point (made once; again if something was added). */
function nearby(level: number, x: number, z: number): Entry[] {
  const n = SOLIDS.length + UPPER_SOLIDS.length + FURNITURE.length + FURNITURE_UP.length + DOORS.length + HOUSE_PROPS.boxes.length + ROUNDS.length
  if (n !== counted) {
    counted = n
    maps = [squares([...SOLIDS, ...FURNITURE, ...MORE_SOLIDS], 0), squares([...UPPER_SOLIDS, ...FURNITURE_UP], 1)]
  }
  return maps[level ? 1 : 0].get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? NOTHING
}

const probe = new THREE.Vector3()
/** Does anything that never moves stand within r of a point on the ground? (For strewing stones and grass.) */
export function builtOn(x: number, z: number, r: number) {
  if (kini.kota) return kini.kota.built(x, z, r)
  for (const { box: b } of nearby(0, x, z)) if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true
  for (const b of landmarkSolids(x, z, r + 1)) if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true
  probe.set(x, 0, z)
  tentCollide(probe, r)
  return probe.x !== x || probe.z !== z
}

/** A round obstacle that can move (an animal, a hitching post). */
export interface Circle {
  x: number
  z: number
  r: number
}

/** Moving round obstacles, filled in by the herd every frame (see mounts.ts). */
export const CIRCLES: { list: (Circle & { owner?: unknown })[] } = { list: [] }
/** The townspeople, each a circle that moves with them (ramai.ts); part of CIRCLES when they are near the traveller. */
export const PEOPLE: typeof CIRCLES = { list: [] }

/**
 * Push a circle of the given radius out of every box and round obstacle it overlaps (2D).
 * `above`: the thing is held this high (a horse's head), so lower things and other animals pass under it.
 */
export function collide(p: THREE.Vector3, level: number, radius: number, ignore?: unknown, above = 0) {
  const here = kini.kota
  for (let pass = 0; pass < 2; pass++) {
    const { x, z } = p
    if (here) {
      p.y += above
      here.collide(p, radius)
      p.y -= above
      if (!above) pushOutOfOthers(p, radius, ignore)
      if (p.x === x && p.z === z) break
      continue
    }
    for (const e of nearby(level, p.x, p.z)) {
      if (e.box.height <= above || (e.prop && !HOUSE_PROPS.shown) || (e.door && ease(e.door.t) >= 0.55)) continue
      if (e.round) pushOutOfRound(p, (e.box.minX + e.box.maxX) / 2, (e.box.minZ + e.box.maxZ) / 2, radius + e.round)
      else pushOutOfBox(p, e.box, radius)
    }
    if (level === 0) {
      for (const b of EXTRA_SOLIDS) if (b.height > above) pushOutOfBox(p, b, radius)
      for (const b of landmarkSolids(p.x, p.z, radius + 1)) pushOutOfBox(p, b, radius)
      // The V2 places (Quba'): turned walls and pillars, and door leaves where they are now.
      p.y += above
      v2Collide(p, radius)
      p.y -= above
      tentCollide(p, radius)
      // Another animal's body is low: a head passes over it.
      if (!above) pushOutOfOthers(p, radius, ignore)
    }
    // Nothing in the way: no need to look again.
    if (p.x === x && p.z === z) break
  }
  keepInCountry(p)
}

/** Whoever else is about: animals, posts, townspeople. */
function pushOutOfOthers(p: THREE.Vector3, radius: number, ignore: unknown) {
  for (const c of CIRCLES.list) {
    if (ignore !== undefined && c.owner === ignore) continue
    pushOutOfRound(p, c.x, c.z, radius + c.r)
  }
}

function pushOutOfRound(p: THREE.Vector3, x: number, z: number, min: number) {
  const dx = p.x - x
  const dz = p.z - z
  const d = Math.hypot(dx, dz)
  if (d >= min) return
  p.x = d < 1e-6 ? x + min : x + (dx / d) * min
  p.z = d < 1e-6 ? z : z + (dz / d) * min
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
