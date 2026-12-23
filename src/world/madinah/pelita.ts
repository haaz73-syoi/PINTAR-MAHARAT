import { HOUSES, LAYOUT, SOLIDS, box, houseToWorld, type Box } from './layout'
import { SITES } from './aset'
import { V2_SITES, toWorld, v2WorldBox } from './tapakV2'
import { MASJID } from './masjid'
import { BAB1_SOLIDS } from './bab1/places'
import { nearTent, TENTS } from './khemah'

/*
 * Old-style lights (owner, 21 Dec 2026: no modern street lamps; small flames, hanging oil lamps,
 * fire on the walls as in the old days, and something along the roads):
 *   obor   a torch in an iron bracket beside every house door, on the wall;
 *   tiang  a wooden post along the roads with an oil lamp hanging from its arm;
 *   unggun the hearth in front of each tent (its stones and wood are part of the tent's model);
 *   api    a stone brazier with a wood fire, where each road reaches a place (and at the portal).
 * Built in three.js (Pelita.tsx). They burn from dusk to dawn; LampPool hangs the few real lights
 * at the ones nearest the player.
 */

export type LampKind = 'obor' | 'tiang' | 'api' | 'unggun'

export interface OldLamp {
  kind: LampKind
  x: number
  z: number
  /** Turn about the vertical: the way the bracket or the post's arm points. */
  rot: number
  /** Where the flame burns (world). */
  flame: [number, number, number]
}

/** Post: height, how far the arm reaches, how low the lamp hangs below it. */
export const TIANG = { height: 3.3, arm: 0.85, drop: 0.55, post: 0.16 }
/** Brazier: pedestal height and the bowl's radius. */
export const API = { height: 0.85, bowl: 0.42 }
/** Torch: how high on the wall, how far the stick leans out. */
export const OBOR = { y: 2.25, yardY: 1.75, out: 0.28 }

const out: OldLamp[] = []

/* ---- a torch beside each house door (or the yard gate), on the side with more wall ---- */
for (const p of HOUSES) {
  const yard = p.gateX !== null
  const doorX = yard ? p.gateX! : p.doorX
  const front = yard ? p.D / 2 : p.bz1
  let lx = doorX + (doorX > 0 ? -1 : 1) * 1.0
  if (Math.abs(lx) > p.W / 2 - 0.4) lx = doorX - Math.sign(lx - doorX) * 1.0
  const [x, z] = houseToWorld(p, lx, front)
  const [fx, fz] = houseToWorld(p, lx, front + 0.06 + OBOR.out)
  const y = yard ? OBOR.yardY : OBOR.y
  out.push({ kind: 'obor', x, z, rot: p.rot, flame: [fx, y + 0.42, fz] })
}

/* ---- posts along the roads, alternating sides ---- */
const CLEAR = 1.6

function blocked(x: number, z: number, pad: number) {
  // The masjid has its own ring of lamp posts.
  if (x > MASJID.minX - 6 && x < MASJID.maxX + 6 && z > MASJID.minZ - 6 && z < MASJID.maxZ + 6) return true
  const hit = (b: Box) => x + pad > b.minX && x - pad < b.maxX && z + pad > b.minZ && z - pad < b.maxZ
  if (SOLIDS.some(hit) || BAB1_SOLIDS.some(hit)) return true
  if (SITES.some((s) => x > s.box[0] - 3 && x < s.box[2] + 3 && z > s.box[1] - 3 && z < s.box[3] + 3)) return true
  if (V2_SITES.map(v2WorldBox).some((b) => x > b[0] - 3 && x < b[2] + 3 && z > b[1] - 3 && z < b[3] + 3)) return true
  if (nearTent(x, z, 2)) return true
  if (LAYOUT.palms.some(([px, pz]) => Math.hypot(px - x, pz - z) < 2.4)) return true
  if (LAYOUT.cacti.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 2.4)) return true
  return out.some((l) => l.kind !== 'obor' && Math.hypot(l.x - x, l.z - z) < 12)
}

function along(points: [number, number][], width: number, every: number) {
  let side = 1
  let since = every / 2
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i]
    const [bx, bz] = points[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    const dx = (bx - ax) / len
    const dz = (bz - az) / len
    for (let d = 0; d < len; d += 1) {
      since += 1
      if (since < every) continue
      // To the side of the road; the arm reaches back over it.
      const off = width / 2 + 1.1
      const x = ax + dx * d - dz * off * side
      const z = az + dz * d + dx * off * side
      if (blocked(x, z, CLEAR)) continue
      const rot = Math.atan2(dx * side, dz * side) // local +x (the arm) points to the road
      const [ux, uz] = [Math.cos(rot), -Math.sin(rot)]
      out.push({ kind: 'tiang', x, z, rot, flame: [x + ux * TIANG.arm, TIANG.height - TIANG.drop - 0.18, z + uz * TIANG.arm] })
      since = 0
      side = -side
    }
  }
}

along(LAYOUT.road, 11, 26)
along(LAYOUT.roadEast, 7, 26)
for (const [pts, w] of LAYOUT.roadsOut) along(pts, w, 30)

/* ---- the V2 places: a post where each modern street lamp of the model stood (those are hidden) ---- */
for (const site of V2_SITES) {
  for (const [lx, lz] of site.posts) {
    const [x, z] = toWorld(site, lx, lz)
    // The arm reaches toward the nearer axis of the place: over the path to its door.
    const [ax, az] = Math.abs(lx) < Math.abs(lz) ? [-Math.sign(lx), 0] : [0, -Math.sign(lz)]
    const [wx, wz] = [ax * site.c + az * site.s, -ax * site.s + az * site.c]
    const rot = Math.atan2(-wz, wx)
    out.push({ kind: 'tiang', x, z, rot, flame: [x + wx * TIANG.arm, TIANG.height - TIANG.drop - 0.18, z + wz * TIANG.arm] })
  }
}

/* ---- braziers: a pair where each road out ends at a place, and at the portal ---- */
function pair(x: number, z: number, dx: number, dz: number, gap: number) {
  const len = Math.hypot(dx, dz) || 1
  const [nx, nz] = [-dz / len, dx / len]
  for (const s of [1, -1]) {
    const px = x + nx * gap * s
    const pz = z + nz * gap * s
    if (SOLIDS.some((b) => px + 1 > b.minX && px - 1 < b.maxX && pz + 1 > b.minZ && pz - 1 < b.maxZ)) continue
    out.push({ kind: 'api', x: px, z: pz, rot: 0, flame: [px, API.height + 0.32, pz] })
  }
}
/** Distance from a point to a road's centre line. */
function toRoad(x: number, z: number, pts: [number, number][]) {
  let best = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i]
    const [bx, bz] = pts[i + 1]
    const dx = bx - ax
    const dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}
const ALL_ROADS = [LAYOUT.road, LAYOUT.roadEast, ...LAYOUT.roadsOut.map(([pts]) => pts)]
for (const [pts, w] of LAYOUT.roadsOut) {
  const [x, z] = pts[pts.length - 1]
  const [px, pz] = pts[pts.length - 2]
  if (Math.hypot(x - LAYOUT.zones.portal.x, z - LAYOUT.zones.portal.z) < 10) continue
  // Only where a road ends at a place, not where it joins another road (the ring road).
  if (ALL_ROADS.some((r) => r !== pts && toRoad(x, z, r) < 8)) continue
  pair(x, z, x - px, z - pz, w / 2 + 1.2)
}
pair(LAYOUT.zones.portal.x, LAYOUT.zones.portal.z + 3, 0, 1, 7.5)

/* ---- the hearths of the tents ---- */
for (const t of TENTS) out.push({ kind: 'unggun', x: t.fire[0], z: t.fire[1], rot: 0, flame: [t.fire[0], 0.32, t.fire[1]] })

export const OLD_LAMPS: OldLamp[] = out

// Posts and braziers are solid (torches are on the walls).
for (const l of out) {
  if (l.kind === 'tiang') SOLIDS.push(box(l.x, l.z, 0.4, 0.4, TIANG.height))
  if (l.kind === 'api') SOLIDS.push(box(l.x, l.z, 0.9, 0.9, API.height + 0.3))
}
