import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { DOORS } from '../src/world/madinah/doors'
import { OLD_LAMPS } from '../src/world/madinah/pelita'
import { forbidden } from '../src/world/madinah/mounts'
import { STEP, V2_SITES, toWorld, v2Collide, v2DoorBlocked, v2Ground, v2Ledge, v2Marker, v2RayHit, type V2Site } from '../src/world/madinah/tapakV2'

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
function walk(from: [number, number], to: [number, number], startY?: number) {
  const [ax, az] = toWorld(quba, from[0], from[1])
  const [bx, bz] = toWorld(quba, to[0], to[1])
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
  const [lx, lz] = local(quba, p.x, p.z)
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
