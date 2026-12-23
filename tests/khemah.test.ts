import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { insideTent, tentCollide, tentFloor, tentRayHit, TENTS } from '../src/world/madinah/khemah'
import { LAYOUT, SOLIDS, SPAWN } from '../src/world/madinah/layout'
import { SITES } from '../src/world/madinah/aset'
import { V2_SITES, v2WorldBox } from '../src/world/madinah/tapakV2'
import { BAB1_SOLIDS } from '../src/world/madinah/bab1/places'
import { POSTS } from '../src/world/madinah/mounts'
import '../src/world/madinah/pelita'

const at = (t: (typeof TENTS)[number], x: number, z: number) => new THREE.Vector3(t.x + x * t.c + z * t.s, 0, t.z - x * t.s + z * t.c)

function walk(t: (typeof TENTS)[number], from: [number, number], to: [number, number], radius = 0.32) {
  const p = at(t, ...from)
  const goal = at(t, ...to)
  for (let k = 0; k < 400 && p.distanceTo(goal) > 0.1; k++) {
    p.add(goal.clone().sub(p).setLength(Math.min(0.08, p.distanceTo(goal))))
    tentCollide(p, radius)
  }
  return p.distanceTo(goal)
}

describe('khemah Badwi', () => {
  it('ada 12 khemah, dalam kawasan kafilah', () => {
    expect(TENTS).toHaveLength(12)
    for (const t of TENTS) expect(Math.abs(t.x) < 75 && t.z > 138 && t.z < 190).toBe(true)
  })
  it('tidak bertindih dengan benda lain atau sesama sendiri', () => {
    const boxes = [...SOLIDS, ...BAB1_SOLIDS].map((b) => [b.minX, b.minZ, b.maxX, b.maxZ])
    const sites = [...SITES.map((s) => s.box), ...V2_SITES.map(v2WorldBox)]
    for (const t of TENTS) {
      const [w, f, b] = t.half
      for (let x = -w - 1.8; x <= w + 1.8; x += 0.4)
        for (let z = -b - 1.5; z <= f + 2.2; z += 0.4) {
          const p = at(t, x, z)
          const hit = [...boxes, ...sites].find((q) => p.x > q[0] - 0.3 && p.x < q[2] + 0.3 && p.z > q[1] - 0.3 && p.z < q[3] + 0.3)
          expect(hit, `${t.x},${t.z}`).toBeUndefined()
          expect(TENTS.some((o) => o !== t && insideTent(p.x, p.z) && Math.hypot(p.x - o.x, p.z - o.z) < 5)).toBe(false)
        }
      for (const [cx, cz] of LAYOUT.palms) expect(Math.hypot(cx - t.x, cz - t.z)).toBeGreaterThan(7)
      for (const q of POSTS) expect(Math.hypot(q.x - t.x, q.z - t.z)).toBeGreaterThan(9)
      expect(Math.hypot(SPAWN.x - t.x, SPAWN.z - t.z)).toBeGreaterThan(20)
    }
  })
  it('boleh masuk dari depan; dinding belakang dan sisi menahan', () => {
    for (const t of TENTS) {
      const x = t.size === 'besar' ? -3 : 1.2
      expect(walk(t, [x, 5], [x, 0.4])).toBeLessThan(0.15)
      expect(walk(t, [x, -5], [x, 0])).toBeGreaterThan(1.5)
      expect(walk(t, [-7, 0], [x, 0.3])).toBeGreaterThan(1.5)
    }
  })
  it('haiwan tidak masuk', () => {
    for (const t of TENTS) expect(walk(t, [-1, 6], [-1, 0], 0.8)).toBeGreaterThan(1.5)
  })
  it('lantai permaidani di dalam, pasir di luar', () => {
    const t = TENTS[0]
    const a = at(t, 0, 0)
    const b = at(t, 0, 6)
    expect(tentFloor(a.x, a.z)).toBeGreaterThan(0)
    expect(tentFloor(b.x, b.z)).toBe(0)
  })
  it('kamera berhenti di dinding dan bumbung', () => {
    const t = TENTS[0]
    const o = at(t, -3, 0.5).setY(1.4)
    const back = at(t, 0, -1).sub(at(t, 0, 0)).setY(0).normalize()
    expect(tentRayHit(o, back)).toBeLessThan(3)
    expect(tentRayHit(o, new THREE.Vector3(0, 1, 0))).toBeLessThan(0.8)
    expect(tentRayHit(o, back.clone().negate())).toBe(Infinity)
  })
})
