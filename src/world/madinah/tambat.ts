import { BAB1_SOLIDS } from './bab1/places'
import { nearTent } from './khemah'
import { HOUSES, LAYOUT, SOLIDS, groundHeight, houseToWorld, insideHouse, type Box } from './layout'
import { addPosts, bodyFits, forbidden, HERD, POSTS, type Post } from './mounts'
import { OLD_LAMPS } from './pelita'
import { V2_SITES, toWorld, v2SiteAt } from './tapakV2'

/*
 * A hitching post at every house and every mosque (owner, 23 Dec 2026), so a mount can be tied
 * wherever its rider gets off. The places are worked out from the map: beside the door (or the yard's
 * gate), clear of the way in, walls, palms, lamps and roads, with standing room for an animal.
 * Masjid Nabawi's gates, the market, the garden and the caravan ground have theirs in mounts.ts.
 */

/** An animal's body needs a circle this wide; it stands this far from the post. */
const BODY = 0.75
const STAND = [2.3, 1.8, 2.8]
/** Two posts closer than this are in each other's way. */
const APART = 2
const CAMEL = HERD[0]

const solids: Box[] = [...SOLIDS, ...BAB1_SOLIDS]
const doorways = HOUSES.map((p) => houseToWorld(p, p.gateX ?? p.doorX, (p.gateX !== null ? p.D / 2 : p.bz1) + 0.9))

const gap = (b: Box, x: number, z: number) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ))

/** Metres from the nearest road's edge (below zero on it). */
export function toRoads(x: number, z: number) {
  let best = Infinity
  for (const [pts, w] of [[LAYOUT.road, 11], [LAYOUT.roadEast, 7], ...LAYOUT.roadsOut] as [[number, number][], number][])
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i]
      const dx = pts[i + 1][0] - ax
      const dz = pts[i + 1][1] - az
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t) - w / 2)
    }
  return best
}

/** Would a post at (x, z) stand free, out of everyone's way, with room for an animal beside it? */
function free(x: number, z: number, near: Box[], taken: Post[]) {
  if (near.some((b) => gap(b, x, z) < 0.45)) return false
  if (forbidden(x, z) || insideHouse(x, z) || nearTent(x, z, 0.5) || toRoads(x, z) < -1) return false
  if (doorways.some(([a, b]) => Math.hypot(a - x, b - z) < 1.35)) return false
  if (LAYOUT.cacti.some(([a, b]) => Math.hypot(a - x, b - z) < 1.2)) return false
  if (OLD_LAMPS.some((l) => l.kind === 'unggun' && Math.hypot(l.x - x, l.z - z) < 3)) return false
  if (taken.some((p) => Math.hypot(p.x - x, p.z - z) < APART)) return false
  const y = groundHeight(x, z)
  for (const r of STAND)
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2
      const [u, v] = [x + Math.sin(a) * r, z + Math.cos(a) * r]
      if (near.some((b) => gap(b, u, v) < BODY) || forbidden(u, v) || Math.abs(groundHeight(u, v) - y) > 0.4) continue
      if (taken.some((p) => Math.hypot(p.x - u, p.z - v) < BODY + 0.2)) continue
      // The camel, the longest of them, fits here whole, nose to tail, facing the post.
      if (!bodyFits(CAMEL, u, v, a + Math.PI)) continue
      return true
    }
  return false
}

const around = (x: number, z: number, r: number) => solids.filter((b) => gap(b, x, z) < r)

/** The post of each house (by house index), and of each mosque (by its key). */
export const HOUSE_POSTS: (Post | null)[] = []
export const MOSQUE_POSTS: Record<string, Post[]> = {}

const taken: Post[] = [...POSTS]
const put = (x: number, z: number) => {
  const p: Post = { x, z, y: groundHeight(x, z) }
  taken.push(p)
  return p
}

for (const p of HOUSES) {
  const yard = p.gateX !== null
  const door = p.gateX ?? p.doorX
  const front = yard ? p.D / 2 : p.bz1
  const [cx, cz] = houseToWorld(p, door, front)
  const near = around(cx, cz, 13)
  // On the side of the door with more wall first; close to the wall first.
  const side = door > 0 ? -1 : 1
  let found: Post | null = null
  search: for (const out of [0.9, 1.4, 2, 2.8, 3.8])
    for (const along of [2, 2.6, 3.3, 4.2, 5.2, 6.4])
      for (const s of [side, -side]) {
        const [x, z] = houseToWorld(p, door + s * along, front + out)
        if (!free(x, z, near, taken)) continue
        found = put(x, z)
        break search
      }
  HOUSE_POSTS.push(found)
}

for (const site of V2_SITES) {
  // A mosque has a way in to its prayer hall; the washrooms, hills and Baqi' have none.
  if (site.shared || site.grid || site.quiet || site.backdrop || !site.markers.prayer || !site.walk.length) continue
  const [sx, , sz] = site.walk[0]
  const [ex, , ez] = site.walk[1]
  const len = Math.hypot(ex - sx, ez - sz)
  const [dx, dz] = [(ex - sx) / len, (ez - sz) / len]
  const [wx, wz] = toWorld(site, sx, sz)
  const near = around(wx, wz, 26)
  const list: Post[] = (MOSQUE_POSTS[site.key] = [])
  // One on each side of the way in, on the ground outside the stairs.
  for (const s of [-1, 1])
    search: for (const back of [0, -1.5, -3, 1.5, -4.5, -6.5, -9])
      for (const off of [3.5, 4.5, 6, 8, 10]) {
        const [x, z] = toWorld(site, sx + dx * back - dz * off * s, sz + dz * back + dx * off * s)
        const on = v2SiteAt(x, z)
        if (on && groundHeight(x, z) > 0.4) continue
        if (on && solidThere(on, x, z)) continue
        if (!free(x, z, near, taken)) continue
        list.push(put(x, z))
        break search
      }
}

/** A wall or pillar of the place within an animal's reach of the point. */
function solidThere(site: (typeof V2_SITES)[number], x: number, z: number) {
  const dx = x - site.x
  const dz = z - site.z
  const lx = dx * site.c - dz * site.s
  const lz = dx * site.s + dz * site.c
  return site.solids.some((b) => {
    if (b.hy > 40) return false
    const u = (lx - b.cx) * b.c - (lz - b.cz) * b.s
    const v = (lx - b.cx) * b.s + (lz - b.cz) * b.c
    return Math.abs(u) < b.hx + 1 && Math.abs(v) < b.hz + 1
  })
}

addPosts(taken.slice(POSTS.length))
