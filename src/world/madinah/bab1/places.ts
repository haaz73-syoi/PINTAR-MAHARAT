/*
 * Where Bab 1 happens, worked out from the real layout (no guessed coordinates):
 * - the guesthouse: the one-storey house (style A) west of the market, its door facing the
 *   market (east); majlis at the front, bedroom behind on one side, store room on the other;
 * - the caravan ground at the arrival point, the horse's post beside it;
 * - the well in the date garden; three market stalls; the house of learning.
 */
import { HOUSE_WALL, HOUSES, HOUSE_OF_LEARNING, houseBox, houseToWorld, LAYOUT, type Box, type HousePlan } from '../layout'
import { POSTS } from '../mounts'
import type { TargetId } from './plan'

/** The guesthouse: the style A house nearest this point (west of the market). */
export const GUESTHOUSE: HousePlan = (() => {
  const near = (h: HousePlan) => Math.hypot(h.x + 50.7, h.z - 94.8)
  return HOUSES.filter((h) => h.style === 'A' && !h.upper).sort((a, b) => near(a) - near(b))[0]
})()

/** Its rooms, in the house's own frame (see layout.ts planHouse, style A). */
const G = (() => {
  const p = GUESTHOUSE
  const x0 = -p.W / 2 + HOUSE_WALL
  const x1 = p.W / 2 - HOUSE_WALL
  const zb = p.bz0 + HOUSE_WALL
  const split = p.parts[0]
  const xc = p.parts[1].at
  return { x0, x1, zb, sz: split.at, xc, zf: p.bz1 - HOUSE_WALL }
})()

const inHouse = (lx: number, lz: number) => houseToWorld(GUESTHOUSE, lx, lz)

/** The porch in front of the door: wooden posts and a shade, a bench, two jars. (House frame.) */
export const PORCH = {
  depth: 2.6,
  /** From the door: the bench runs along the front wall to one side. */
  benchFrom: GUESTHOUSE.doorX + 0.95,
  benchTo: Math.min(GUESTHOUSE.W / 2 - 0.4, GUESTHOUSE.doorX + 3.6),
  side: 1,
}
// The bench goes on the side of the door with more wall.
if (GUESTHOUSE.doorX > 0) {
  PORCH.side = -1
  PORCH.benchFrom = GUESTHOUSE.doorX - 0.95
  PORCH.benchTo = Math.max(-GUESTHOUSE.W / 2 + 0.4, GUESTHOUSE.doorX - 3.6)
}

export interface Place {
  id: TargetId
  /** Where to stand: within `reach` of (x, z). */
  x: number
  z: number
  reach: number
  /** A person (drawn as a figure, facing `face` radians) or a thing. */
  person: boolean
  face?: number
  /** Inside a house: only from inside it. */
  indoor?: boolean
}

const facing = (fromX: number, fromZ: number, toX: number, toZ: number) => Math.atan2(toX - fromX, toZ - fromZ)

// The host stands at the far end of the porch bench, just in front of it.
const host = inHouse(PORCH.benchTo - PORCH.side * 0.35, GUESTHOUSE.bz1 + 0.95)
const store = inHouse((G.xc + G.x1) / 2, (G.zb + G.sz) / 2 + 0.25)
const bed = inHouse((G.x0 + G.xc) / 2, G.zb + 1.4)
const [wellX, wellZ] = LAYOUT.well
const horsePost = POSTS[1]
/** The trough beside the horse's post, under a palm-leaf shade (the caravan's stable). */
export const TROUGH = { x: horsePost.x - 4.2, z: horsePost.z + 1.8, length: 2.6, width: 0.8 }
export const BENCH = { x: 7.4, z: 176.5, length: 2.4 }
export const SACKS = { x: 9.5, z: 168.5 }
const keeper = { x: 3.4, z: 172.6 }
/** Market stalls: world x = the stall's local z, world z = 95 - local x (Pasar.tsx). */
const stall = (lx: number, lz: number) => ({ x: lz, z: 95 - lx })
const kain = stall(2.35, -5.9)
const manuskrip = stall(7.05, -5.9)
const kurma = stall(-7.05, -5.9)
const L = HOUSE_OF_LEARNING
const teacher = { x: (L.minX + L.maxX) / 2 + 2, z: L.doorZ }
const desk = { x: L.maxX - 6, z: L.doorZ + 4.5 }

export const PLACES: Place[] = [
  { id: 'penjaga', ...keeper, reach: 2.2, person: true, face: facing(keeper.x, keeper.z, 0, 178) },
  { id: 'bangku', ...BENCH, reach: 1.9, person: false },
  { id: 'karung', ...SACKS, reach: 2.0, person: false },
  { id: 'palung', x: TROUGH.x, z: TROUGH.z, reach: 2.0, person: false },
  { id: 'tuan', x: host[0], z: host[1], reach: 2.0, person: true, face: GUESTHOUSE.rot },
  { id: 'stor', x: store[0], z: store[1], reach: 1.6, person: false, indoor: true },
  { id: 'katil', x: bed[0], z: bed[1], reach: 1.7, person: false, indoor: true },
  { id: 'telaga', x: wellX, z: wellZ, reach: 3.0, person: false },
  { id: 'kain', ...kain, reach: 2.8, person: true, face: Math.PI / 2 },
  { id: 'manuskrip', ...manuskrip, reach: 2.8, person: true, face: Math.PI / 2 },
  { id: 'kurma', ...kurma, reach: 2.8, person: true, face: Math.PI / 2 },
  { id: 'guru', ...teacher, reach: 2.8, person: true, face: Math.PI / 2 },
  { id: 'meja', ...desk, reach: 1.8, person: false },
]

export const placeOf = (id: TargetId) => PLACES.find((p) => p.id === id)!

/** Solid things Bab 1 adds outside: the trough, the bench, the porch posts and bench, the sacks. */
export const BAB1_SOLIDS: Box[] = (() => {
  const out: Box[] = []
  const box = (cx: number, cz: number, w: number, d: number, h: number): Box => ({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    height: h,
  })
  out.push(box(TROUGH.x, TROUGH.z, TROUGH.width, TROUGH.length, 0.7))
  out.push(box(BENCH.x, BENCH.z, 0.6, BENCH.length, 0.5))
  out.push(box(SACKS.x + 0.9, SACKS.z, 1.0, 1.6, 0.8))
  // Porch: the bench along the front wall, and the two outer posts.
  const p = GUESTHOUSE
  const a = Math.min(PORCH.benchFrom, PORCH.benchTo)
  const b = Math.max(PORCH.benchFrom, PORCH.benchTo)
  out.push(houseBox(p, a, b, p.bz1, p.bz1 + 0.55, 0.5))
  for (const px of porchPosts()) out.push(houseBox(p, px - 0.1, px + 0.1, p.bz1 + PORCH.depth - 0.1, p.bz1 + PORCH.depth + 0.1, 2.6))
  return out
})()

/** The porch's outer posts (house frame x), either side of the door, clear of the path in. */
export function porchPosts() {
  const p = GUESTHOUSE
  const half = Math.min(p.W / 2 - 0.3, Math.max(Math.abs(PORCH.benchTo - p.doorX), 2.6))
  return [p.doorX - half, p.doorX + half]
}

/** A free spot outside the guesthouse door, where a traveller who slept there wakes. */
export function wakeSpot() {
  const p = GUESTHOUSE
  const [x, z] = houseToWorld(p, p.doorX, p.bz1 + PORCH.depth + 1.4)
  return { x, z, heading: p.rot }
}
