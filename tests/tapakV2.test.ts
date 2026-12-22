import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { DOORS } from '../src/world/madinah/doors'
import { OLD_LAMPS } from '../src/world/madinah/pelita'
import { forbidden } from '../src/world/madinah/mounts'
import { BOUNDS } from '../src/world/madinah/layout'
import { STEP, V2_SITES, toWorld, v2Collide, v2DoorBlocked, v2Ground, v2Ledge, v2Marker, v2Mosque, v2Quiet, v2RayHit, v2SiteAt, v2WorldBox, type V2Site } from '../src/world/madinah/tapakV2'

/*
 * Masjid Quba' (RAWI-Madinah-V2) in the game's own physics: the same walks as the pack's
 * tools/test-walk.mjs (spawn to the prayer hall, the closed gate stopping the way), plus the edges
 * of the platform, the stairs, a door closing on someone, riding and the camera.
 */

const quba = V2_SITES.find((s) => s.id === 'quba')!
const RADIUS = 0.32

function local(site: V2Site, x: number, z: number) {
  const dx = x - site.x
  const dz = z - site.z
  return [dx * site.c - dz * site.s, dx * site.s + dz * site.c]
}

/** Walk in 8 cm steps as the game does each frame: move, push out of walls, refuse ledges, settle on the floor. */
function walk(from: [number, number], to: [number, number], startY?: number, site: V2Site = quba) {
  const [ax, az] = toWorld(site, from[0], from[1])
  const [bx, bz] = toWorld(site, to[0], to[1])
  const p = new THREE.Vector3(ax, startY ?? v2Ground(ax, az) ?? 0, az)
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08)
  for (let j = 1; j <= n; j++) {
    const px = p.x
    const pz = p.z
    // Head for the goal from wherever the walls left us (as the stick does).
    const dx = bx - p.x
    const dz = bz - p.z
    const d = Math.hypot(dx, dz)
    if (d < 0.05) break
    p.x += (dx / d) * Math.min(0.08, d)
    p.z += (dz / d) * Math.min(0.08, d)
    v2Collide(p, RADIUS)
    if (v2Ledge(p.x, p.z, p.y)) {
      if (!v2Ledge(p.x, pz, p.y)) p.z = pz
      else if (!v2Ledge(px, p.z, p.y)) p.x = px
      else p.set(px, p.y, pz)
    }
    p.y = v2Ground(p.x, p.z, p.y) ?? 0
  }
  const [lx, lz] = local(site, p.x, p.z)
  return { lx, lz, y: p.y, reached: Math.hypot(p.x - bx, p.z - bz) < 0.1 }
}

function setDoors(t: number) {
  for (const d of quba.doors) d.door!.t = t
}

describe("Masjid Quba' V2", () => {
  it('is placed whole: six door leaves in three doors joined to the game doors', () => {
    expect(quba.doors.length).toBe(3)
    expect(quba.doors.flatMap((d) => d.leaves).length).toBe(6)
    for (const d of quba.doors) expect(DOORS).toContain(d.door)
    expect(quba.lamps.length).toBeGreaterThan(0)
  })

  it('puts an old-style lamp post where each hidden street lamp stood, with no invisible wall left', () => {
    expect(quba.posts.length).toBe(8)
    for (const [lx, lz] of quba.posts) {
      const [x, z] = toWorld(quba, lx, lz)
      expect(OLD_LAMPS.some((l) => l.kind === 'tiang' && Math.hypot(l.x - x, l.z - z) < 0.01)).toBe(true)
      // Walking through the spot (beside the post's own small box) meets no box of the model.
      const p = new THREE.Vector3(x, 0.05, z)
      v2Collide(p, 0.3)
      expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.01)
    }
  })

  it('stands the spawn marker on the plaza and the prayer marker on the hall floor', () => {
    const spawn = v2Marker(quba, 'spawn')!
    const prayer = v2Marker(quba, 'prayer')!
    expect(v2Ground(spawn[0], spawn[2])).toBeCloseTo(spawn[1], 1)
    expect(v2Ground(prayer[0], prayer[2])).toBeCloseTo(prayer[1], 1)
    expect(spawn[1]).toBeLessThan(0.1)
    expect(prayer[1]).toBeGreaterThan(1.1)
  })

  it('stops the traveller at the closed north gate', () => {
    setDoors(0)
    const r = walk([0, -55], [0, 31])
    expect(r.reached).toBe(false)
    expect(r.lz).toBeGreaterThan(-48.7)
    expect(r.lz).toBeLessThan(-48.1)
    expect(r.y).toBeGreaterThan(1.05) // up the stairs, on the landing
  })

  it('lets the traveller in through the open gate and back out to the plaza', () => {
    setDoors(1)
    const inside = walk([0, -55], [0, 31])
    expect(inside.reached).toBe(true)
    expect(inside.y).toBeCloseTo(quba.y + 0.08, 1)
    const out = walk([0, 31], [0, -55], inside.y)
    expect(out.reached).toBe(true)
    expect(out.y).toBeLessThan(0.1)
    setDoors(0)
  })

  it('stops at the closed gate from inside too', () => {
    setDoors(0)
    const r = walk([0, -40], [0, -55], quba.y + 0.08)
    expect(r.reached).toBe(false)
    expect(r.lz).toBeLessThan(-47.3)
    expect(r.lz).toBeGreaterThan(-47.9)
  })

  it('keeps the traveller off the side of a stair (more than a step)', () => {
    const r = walk([29.8, -9], [29.8, 0])
    expect(r.reached).toBe(false)
    expect(r.lz).toBeLessThan(-6.9)
    expect(r.y).toBeLessThan(0.1 + STEP)
  })

  it('climbs the east stair to its landing, and the closed east door stops there', () => {
    setDoors(0)
    const r = walk([33, 0], [20, 0])
    expect(r.reached).toBe(false)
    expect(r.lx).toBeGreaterThan(27.1)
    expect(r.lx).toBeLessThan(27.8)
    expect(r.y).toBeGreaterThan(1.05)
  })

  it('stops at the mihrab', () => {
    setDoors(0)
    const r = walk([0, 31], [0, 50], quba.y + 0.08)
    expect(r.reached).toBe(false)
    // The mihrab's front face is at 46.73: the traveller's edge stops against it.
    expect(r.lz).toBeGreaterThan(46.3)
    expect(r.lz).toBeLessThan(46.45)
  })

  it('holds a closing door while someone stands in its swing', () => {
    const north = quba.doors.find((d) => d.leaves.some((l) => l.node === 'D01_01'))!
    // The leaves open outwards onto the landing: stand where the first leaf sweeps.
    const [sx, sz] = toWorld(quba, 1.0, -48.9)
    const y = v2Ground(sx, sz)!
    expect(v2DoorBlocked(quba, north, 0.5, sx, y, sz, RADIUS)).toBe(true)
    const [fx, fz] = toWorld(quba, 0, -55)
    expect(v2DoorBlocked(quba, north, 0.5, fx, 0.03, fz, RADIUS)).toBe(false)
  })

  it('pushes the traveller with a door leaf as it turns (the solid shape follows the hinge)', () => {
    const north = quba.doors.find((d) => d.leaves.some((l) => l.node === 'D01_01'))!
    const [ox, oz] = toWorld(quba, 2.3, -49.2)
    const y = v2Ground(ox, oz)!
    north.door!.t = 0
    const p = new THREE.Vector3(ox, y, oz)
    v2Collide(p, RADIUS)
    const before = p.clone()
    north.door!.t = 1 // open: the leaf now lies along -z from its hinge at x 1.94
    v2Collide(p, RADIUS)
    expect(p.distanceTo(before)).toBeGreaterThan(0.05)
    north.door!.t = 0
  })

  it('forbids riding onto the raised floors and stairs, but not on the plaza', () => {
    const [px, pz] = toWorld(quba, 0, -58)
    expect(forbidden(px, pz)).toBe(false)
    const [hx, hz] = toWorld(quba, 0, 20)
    expect(forbidden(hx, hz)).toBe(true)
    const [sx, sz] = toWorld(quba, 0, -50)
    expect(forbidden(sx, sz)).toBe(true)
  })

  it('stops the camera at a wall', () => {
    const [x, z] = toWorld(quba, 20, 10)
    const origin = new THREE.Vector3(x, quba.y + 1.6, z)
    // Towards the east wall (local +x), about 7 m away.
    const dir = new THREE.Vector3(quba.c, 0, -quba.s).normalize()
    const t = v2RayHit(origin, dir, 30)
    expect(t).toBeGreaterThan(5)
    expect(t).toBeLessThan(8)
  })
})

/*
 * The other places of the pack (02 to 08, the Khandaq context, Bukit Pemanah, the washrooms), at full
 * size in the shortened map: the pack's own walk (tools/test-walk.mjs) in the game's physics, the
 * markers on their floors, nothing overlapping, and the hill one can climb.
 */
const MOSQUES = ['quba', 'qiblatain', 'ghamamah', 'abubakar', 'ali', 'syuhada', 'fath', 'birali'] as const
const site = (key: string) => V2_SITES.find((s) => s.key === key)!

function setAll(s: V2Site, t: number) {
  for (const d of s.doors) d.door!.t = t
}

/** Walk the pack's sample way; returns the first leg not reached (or null). */
function walkWay(s: V2Site) {
  let y: number | undefined = undefined
  for (let i = 1; i < s.walk.length; i++) {
    const a = s.walk[i - 1]
    const b = s.walk[i]
    const r = walk([a[0], a[2]], [b[0], b[2]], y, s)
    if (!r.reached) return { leg: i, ...r }
    y = r.y
  }
  return null
}

describe('V2 places, 02 to 08 and their context', () => {
  it('has every mosque, the context buildings, the hill, the mountains and four washrooms', () => {
    for (const k of [...MOSQUES, 'salman', 'khandaq', 'pemanah', 'uhud', 'sila', 'quba-wc', 'qiblatain-wc', 'syuhada-wc', 'birali-wc']) expect(site(k), k).toBeTruthy()
    expect(new Set(V2_SITES.map((s) => s.key)).size).toBe(V2_SITES.length)
  })

  it('keeps every place inside the map, off the town and off each other', () => {
    const walked = V2_SITES.filter((s) => !s.backdrop)
    const boxes = walked.map((s) => [s.key, v2WorldBox(s)] as const)
    for (const [k, [x0, z0, x1, z1]] of boxes) {
      // Inside the walls of the map (the harrah's rocks start 28 m in from each edge), and away from the houses.
      expect(x0, k).toBeGreaterThan(BOUNDS.x0 + 30)
      expect(x1, k).toBeLessThan(BOUNDS.x1 - 30)
      expect(z0, k).toBeGreaterThan(-396)
      expect(z1, k).toBeLessThan(396)
      expect(x1 < -180 || x0 > 180 || z1 < -170 || z0 > 205, k).toBe(true)
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, A] = boxes[i]
        const [b, B] = boxes[j]
        // A mosque and its washrooms (same area) stand side by side, turned alike: checked below.
        if (walked[i].id === walked[j].id) continue
        const apart = A[2] < B[0] || B[2] < A[0] || A[3] < B[1] || B[3] < A[1]
        expect(apart, `${a} / ${b}`).toBe(true)
      }
  })

  it('stands each spawn on the ground outside and each prayer marker on its hall floor', () => {
    for (const k of MOSQUES) {
      const s = site(k)
      const [sx, sy, sz] = v2Marker(s, 'spawn')!
      expect(Math.abs((v2Ground(sx, sz, sy) ?? 0) - sy), `${k} spawn`).toBeLessThan(0.12)
      const [px, py, pz] = v2Marker(s, 'prayer')!
      expect(Math.abs((v2Ground(px, pz) ?? 0) - py), `${k} prayer`).toBeLessThan(0.12)
    }
  })

  it("walks the pack's way in with the doors open, and a closed door stops it", () => {
    for (const k of MOSQUES) {
      const s = site(k)
      setAll(s, 1)
      expect(walkWay(s), `${k} open`).toBeNull()
      setAll(s, 0)
      if (s.doors.length) expect(walkWay(s), `${k} closed`).not.toBeNull()
    }
  })

  it("opens every door of the mosques and the washrooms with the game's E", () => {
    for (const s of V2_SITES) for (const d of s.doors) expect(DOORS, s.key).toContain(d.door)
    // Al-Fath stands open (the pack): no doors.
    expect(site('fath').doors.length).toBe(0)
    expect(site('quba-wc').doors.length).toBe(3)
  })

  it('puts the washrooms on the ground, a walk from the plaza, with their wudu and toilet marks inside', () => {
    for (const k of ['quba-wc', 'qiblatain-wc', 'syuhada-wc', 'birali-wc']) {
      const s = site(k)
      expect(Math.abs(s.y), k).toBeLessThan(0.1)
      for (const m of ['wuduk', 'wc']) {
        const [x, y, z] = v2Marker(s, m)!
        expect(Math.abs((v2Ground(x, z, y) ?? 0) - y), `${k} ${m}`).toBeLessThan(0.12)
      }
      setAll(s, 1)
      expect(walkWay(s), `${k} way`).toBeNull()
      // In the mosque's own frame, the washrooms stand clear of its plaza (no overlap).
      const host = site(s.id)
      const [lx, lz] = local(host, s.x, s.z)
      expect(lz + s.foot[3], k).toBeLessThanOrEqual(host.foot[1] + 0.05)
      expect(Math.abs(lx), k).toBeLessThan(host.foot[2])
    }
  })

  it('lets the traveller climb Bukit Pemanah and ride over it, as on the sand', () => {
    const s = site('pemanah')
    const [cx, cz] = [s.cx, s.cz]
    let top = 0
    for (let dx = -20; dx <= 20; dx += 2) for (let dz = -20; dz <= 20; dz += 2) top = Math.max(top, v2Ground(cx + dx, cz + dz) ?? 0)
    expect(top).toBeGreaterThan(5)
    expect(forbidden(cx, cz)).toBe(false)
    // Off the hill's rim: plain ground.
    const [x0, z0] = v2WorldBox(s)
    expect(v2Ground(x0 + 0.5, z0 + 0.5) ?? 0).toBeLessThan(0.5)
  })

  it('stops the camera at a shut door, and lets it through an open one', () => {
    for (const k of ['quba', 'ghamamah', 'qiblatain']) {
      const s = site(k)
      const d = s.doors[0]
      // 3 m before the doorway, half a metre off its middle (between the two leaves is a crack), looking through it.
      const o = new THREE.Vector3(0.5, 1.6, 0).applyMatrix4(d.frame)
      const n = new THREE.Vector3(0, 0, 1).transformDirection(d.frame)
      const shut = (t: number, side: number) => {
        d.door!.t = t
        const from = o.clone().addScaledVector(n, 3 * side)
        return v2RayHit(from, n.clone().multiplyScalar(-side), 6)
      }
      const side = shut(0, 1) < 4 ? 1 : -1
      expect(shut(0, side), `${k} shut`).toBeLessThan(3.4)
      expect(shut(1, side), `${k} open`).toBeGreaterThan(3.4)
      d.door!.t = 0
    }
  })

  it('keeps the far mountains out of the physics', () => {
    expect(v2Ground(site('uhud').cx, site('uhud').cz)).toBeNull()
    expect(site('uhud').backdrop && site('sila').backdrop).toBe(true)
  })
})

/*
 * Jannatul Baqi' (17), full size east of the date garden: the map reaches 840 m east for it (owner,
 * 21 Dec 2026). A calm place: walked on its lanes only, the plots fenced off, no riding inside.
 */
describe("Jannatul Baqi'", () => {
  const baqi = site('baqi')

  it('stands whole east of the town, inside the wider map, with its west gate on the lane from the town', () => {
    expect(baqi.quiet).toBe(true)
    expect(baqi.doors.length).toBe(0)
    const [x0, , x1] = v2WorldBox(baqi)
    expect(x0).toBeGreaterThan(185)
    expect(x1).toBeLessThan(BOUNDS.x1 - 30)
    expect(BOUNDS.x1).toBe(840)
    const [gx, gz] = toWorld(baqi, 0, 0)
    expect(Math.hypot(gx - 215, gz - 26)).toBeLessThan(0.01)
  })

  it("walks the pack's way in, from the plaza through the open west gate along the lane", () => {
    expect(walkWay(baqi)).toBeNull()
  })

  it('keeps the traveller off the plots: their low walls stop the traveller', () => {
    const plots = baqi.solids.filter((b) => b.tag === 'quiet-plot' && b.hx > 2 && b.hz > 1.5)
    expect(plots.length).toBeGreaterThan(100)
    for (const b of plots.slice(0, 40)) {
      // From 3 m outside the plot's short side, straight through its middle.
      const from: [number, number] = [b.cx + (b.hx + 3) * b.c, b.cz - (b.hx + 3) * b.s]
      const r = walk(from, [b.cx, b.cz], undefined, baqi)
      expect(r.reached, `plot at ${b.cx}, ${b.cz}`).toBe(false)
    }
  })

  it('forbids riding inside its walls, but not on the plaza before the gate', () => {
    const [vx, , vz] = v2Marker(baqi, 'vista')!
    expect(v2Quiet(vx, vz)).toBe(true)
    expect(forbidden(vx, vz)).toBe(true)
    const [sx, , sz] = v2Marker(baqi, 'spawn')!
    expect(v2Quiet(sx, sz)).toBe(false)
    expect(forbidden(sx, sz)).toBe(false)
  })

  it('is its outline, not its whole rectangle: the sand outside the walls is no part of it', () => {
    const [ix, iz] = toWorld(baqi, 200, 0)
    expect(v2SiteAt(ix, iz)?.key).toBe('baqi')
    // North of the west wall's slant, inside the rectangle but outside the walls.
    const [ox, oz] = toWorld(baqi, 10, -140)
    expect(v2SiteAt(ox, oz)).toBeNull()
    expect(v2Quiet(ox, oz)).toBe(false)
  })

  it('puts old-style lamp posts in place of the two modern street lamps at the west gate, and no other light', () => {
    expect(baqi.lamps.length).toBe(0)
    expect(baqi.posts.length).toBe(2)
    expect(baqi.cut.length).toBe(2)
    const posts = OLD_LAMPS.filter((l) => l.kind === 'tiang' && v2SiteAt(l.x, l.z)?.key === 'baqi')
    expect(posts.length).toBe(2)
    // The modern lamps' collision boxes went with them (the old post has its own).
    expect(baqi.solids.some((b) => b.tag === 'lamp')).toBe(false)
  })
})

describe('no running in the mosques', () => {
  const site = (key: string) => V2_SITES.find((s) => s.key === key)!
  const mosques = ['quba', 'qiblatain', 'ghamamah', 'abubakar', 'ali', 'syuhada', 'fath', 'birali']

  it.each(mosques)('%s: walking only at the prayer place, the mihrab and the books; running outside', (key) => {
    const s = site(key)
    for (const name of ['prayer', 'mihrab', 'books']) {
      const [x, , z] = v2Marker(s, name)!
      expect(v2Mosque(x, z), name).toBe(true)
    }
    const [x, , z] = v2Marker(s, 'spawn')!
    expect(v2Mosque(x, z)).toBe(false)
  })

  it('covers the smaller mosques near al-Khandaq', () => {
    expect(v2Mosque(...toWorld(site('salman'), -3.19, 43.21))).toBe(true)
    expect(v2Mosque(...toWorld(site('khandaq'), 38.85, 128.15))).toBe(true)
  })

  it('leaves the washrooms, the hill, the cemetery and the town as they were', () => {
    expect(v2Mosque(...toWorld(site('quba-wc'), 0, 0))).toBe(false)
    expect(v2Mosque(site('pemanah').cx, site('pemanah').cz)).toBe(false)
    expect(v2Mosque(...toWorld(site('baqi'), 62, 0))).toBe(false)
    expect(v2Mosque(0, 182)).toBe(false)
  })
})
