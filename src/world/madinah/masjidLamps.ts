import { DOORS } from './doors'
import { SOLIDS, box, type Box } from './layout'
import { GATES, MASJID } from './masjid'

/*
 * Lamp posts all round the outside of the masjid (owner, 17 Dec 2026: "the masjid is never
 * quiet at night"). A ring of posts a few metres out from the outer wall, skipping the gate
 * fronts and any spot too close to a house, a stall, a palm or a house door, so no lane is
 * narrowed. Each post is solid: it is added to the world's solids here.
 */

/** How far out from the outer wall the posts stand, and how far apart. */
const OFFSET = 3.2
const SPACING = 10
/** Clear ground needed round a post (so a 4.8 m lane keeps room to walk past). */
const CLEAR = 2.3
/** Keep the front of every gate open. */
const GATE_CLEAR = 7.5
export const POST = { base: 0.62, baseH: 0.5, pole: 0.16, height: 3.6, lantern: 0.5 }

function blocked(x: number, z: number) {
  const hit = (b: Box) => x + CLEAR > b.minX && x - CLEAR < b.maxX && z + CLEAR > b.minZ && z - CLEAR < b.maxZ
  if (SOLIDS.some(hit)) return true
  if (DOORS.some((d) => d.level === 0 && hit(d.box))) return true
  return GATES.some((g) => Math.hypot(g.x - x, g.z - z) < GATE_CLEAR)
}

function ring(): [number, number][] {
  const out: [number, number][] = []
  const x0 = MASJID.minX - OFFSET
  const x1 = MASJID.maxX + OFFSET
  const z0 = MASJID.minZ - OFFSET
  const z1 = MASJID.maxZ + OFFSET
  const side = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az)
    const n = Math.round(len / SPACING)
    for (let i = 0; i < n; i++) {
      const t = i / n
      out.push([ax + (bx - ax) * t, az + (bz - az) * t])
    }
  }
  side(x0, z0, x1, z0) // north
  side(x1, z0, x1, z1) // east
  side(x1, z1, x0, z1) // south
  side(x0, z1, x0, z0) // west
  return out
}

export const MASJID_LAMPS: [number, number][] = ring().filter(([x, z]) => !blocked(x, z))

// The posts are solid (the base is the widest part).
for (const [x, z] of MASJID_LAMPS) SOLIDS.push(box(x, z, POST.base, POST.base, POST.height))
