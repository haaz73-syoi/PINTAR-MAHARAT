import { expect, it } from 'vitest'
import * as THREE from 'three'
import { moveOnFoot } from '../src/world/madinah/badan'
import { BAB1_SOLIDS } from '../src/world/madinah/bab1/places'
import { EXTRA_SOLIDS } from '../src/world/madinah/collide'
import { buildHouses } from '../src/world/madinah/houses'
import { groundHeight } from '../src/world/madinah/layout'
import { refreshCircles } from '../src/world/madinah/mounts'
import { playerPosition } from '../src/world/madinah/playerState'
import { buildCrowd, CROWD, FRAMES, moveCrowd, NEAR, play, SCALE, standInTheWay, STRIDE } from '../src/world/madinah/ramai'

/*
 * The feet of the townspeople while a traveller walks through the streets among them: they give way, wait and go
 * round. (docs/REALISME.md, R-005: before 28 Dec 2026 1.2% of the way was slid, and eight bodies jumped in a frame.)
 */

type P = (typeof CROWD.people)[number]
/** How much of the body is walking just now, as the shader blends it. */
const walking = (p: P) => {
  const k = p.mix < 1 ? p.mix * p.mix * (3 - 2 * p.mix) : 1
  return (p.was === 'Walk' ? 1 - k : 0) + (p.clip === 'Walk' ? k : 0)
}

it('nobody glides or jumps while giving way, waiting and going round', { timeout: 60000 }, () => {
  buildHouses()
  EXTRA_SOLIDS.push(...BAB1_SOLIDS)
  refreshCircles()
  buildCrowd()
  standInTheWay(true)
  const dt = 1 / 30
  const way = [[0, 178], [0, 62], [1.6, 62], [1.6, 178], [-6, 40], [60, 35], [100, 20], [110, 0], [60, 35], [-6, 40], [0, 95], [0, 178]]
  const at = new THREE.Vector3(way[0][0], 0, way[0][1])
  let far = 0
  let slid = 0
  let jump = 0
  for (const [x, z] of way.slice(1))
    for (let i = 0; i < 90 / dt; i++) {
      const d = Math.hypot(x - at.x, z - at.z)
      if (d < 0.6) break
      const [x0, z0] = [at.x, at.z]
      playerPosition.copy(at)
      refreshCircles()
      at.y = groundHeight(at.x, at.z)
      moveOnFoot(at, 0, 0.3, ((x - at.x) / d) * 2 * dt, ((z - at.z) / d) * 2 * dt)
      const near = CROWD.people.filter((p) => p.walk && Math.hypot(p.pos.x - at.x, p.pos.z - at.z) < NEAR - 1)
      const was = near.map((p) => ({ x: p.pos.x, z: p.pos.z, frame: p.frame, clip: p.clip, walk: walking(p) }))
      moveCrowd(dt, { x: at.x, z: at.z, vx: (at.x - x0) / dt, vz: (at.z - z0) / dt, room: 0.95 })
      near.forEach((p, k) => {
        const q = was[k]
        const dx = p.pos.x - q.x
        const dz = p.pos.z - q.z
        const legs = p.clip === 'Walk' && q.clip === 'Walk' ? (((p.frame - q.frame + FRAMES.Walk) % FRAMES.Walk) / FRAMES.Walk) * STRIDE * SCALE[p.model] * p.size : 0
        far += Math.hypot(dx, dz)
        slid += Math.hypot(dx - Math.sin(p.heading) * legs, dz - Math.cos(p.heading) * legs)
        jump = Math.max(jump, Math.abs(walking(p) - q.walk))
      })
    }
  expect(far).toBeGreaterThan(2000)
  expect(slid / far).toBeLessThan(0.005)
  expect(jump).toBeLessThan(0.25)
})

it('changing one\'s mind half way passes back from where one had got to', () => {
  const p = CROWD.people.find((q) => q.walk)!
  Object.assign(p, { clip: 'Idle', was: 'Idle', mix: 1, frame: 40 })
  play(p, 'Walk')
  p.mix = 0.3
  const before = walking(p)
  play(p, 'Idle')
  expect(walking(p)).toBeCloseTo(before, 6)
  expect(p.frame).toBe(40)
})
