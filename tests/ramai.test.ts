import { beforeAll, describe, expect, it } from 'vitest'
import { moveOnFoot } from '../src/world/madinah/badan'
import { BAB1_SOLIDS, PLACES } from '../src/world/madinah/bab1/places'
import { CIRCLES, collide, EXTRA_SOLIDS } from '../src/world/madinah/collide'
import { buildHouses } from '../src/world/madinah/houses'
import { groundHeight } from '../src/world/madinah/layout'
import { HERD, moveAnimal, refreshCircles } from '../src/world/madinah/mounts'
import '../src/world/madinah/tambat'
import { playerPosition } from '../src/world/madinah/playerState'
import { buildCrowd, CROWD, mainPart, moveCrowd, standInTheWay, standsFree } from '../src/world/madinah/ramai'
import * as THREE from 'three'

/* The townspeople: everyone starts on free ground, keeps out of solid things, and gets about without being stuck. */

beforeAll(() => {
  buildHouses()
  EXTRA_SOLIDS.push(...BAB1_SOLIDS)
  for (const p of PLACES) if (p.person) EXTRA_SOLIDS.push({ minX: p.x - 0.28, maxX: p.x + 0.28, minZ: p.z - 0.28, maxZ: p.z + 0.28, height: 1.8 })
  refreshCircles()
  buildCrowd()
  standInTheWay(true)
})
const story = (p: (typeof CROWD.people)[number]) => PLACES.some((q) => q.person && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 0.01)
const name = (p: (typeof CROWD.people)[number]) => `${p.model} ${p.clip} ${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)}`

describe('orang ramai', () => {
  it('everyone stands on free ground, not in one another or in an animal', () => {
    const bad = CROWD.people.filter((p) => !story(p) && p.seat !== 'cushion' && !standsFree(p.pos.x, p.pos.z)).map(name)
    expect(bad).toEqual([])
    const close: string[] = []
    CROWD.people.forEach((p, i) => {
      for (const q of CROWD.people.slice(i + 1)) if (Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z) < 0.6) close.push(`${name(p)} | ${name(q)}`)
      for (const a of HERD) if (Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) < 2) close.push(`${name(p)} | ${a.kind}`)
    })
    expect(close).toEqual([])
  })

  it('sixty people, no more than a quarter of them walking about; ten sit in the tents, on a cushion, their feet on free ground', () => {
    expect(CROWD.people.length).toBe(60)
    expect(CROWD.people.filter((p) => p.walk).length).toBeLessThanOrEqual(15)
    const seated = CROWD.people.filter((p) => p.seat)
    expect(seated.length).toBe(10)
    for (const p of seated) {
      expect(standsFree(p.pos.x, p.pos.z, 0.05), name(p)).toBe(p.seat === 'log')
      expect(standsFree(p.pos.x + Math.sin(p.heading) * 0.64, p.pos.z + Math.cos(p.heading) * 0.64, 0.12), name(p)).toBe(true)
    }
  })

  it('every camel and horse of the caravan can be ridden away from its post, past the people beside it', () => {
    playerPosition.set(0, 0, 170)
    expect(HERD.map((a) => a.kind).sort()).toEqual(['kuda', 'kuda', 'unta', 'unta', 'unta', 'unta'])
    for (const a of HERD) {
      const [at, heading] = [a.pos.clone(), a.heading]
      let ways = 0
      for (let k = 0; k < 16; k++) {
        a.pos.copy(at)
        a.heading = heading
        refreshCircles()
        for (let i = 0; i < 90; i++) moveAnimal(a, heading + Math.max(-i * 0.06, Math.min(i * 0.06, ((k / 16) * 2 - 1) * Math.PI)), 0.1)
        if (a.pos.distanceTo(at) > 5) ways++
      }
      a.pos.copy(at)
      a.heading = heading
      refreshCircles()
      expect(ways, a.id).toBeGreaterThan(3)
    }
  })

  it('the streets hang together and reach every part of the town', () => {
    const part = mainPart(CROWD.streets)
    expect(part.length / CROWD.streets.length).toBeGreaterThan(0.85)
    const near = (x: number, z: number) => part.some((k) => Math.hypot(CROWD.streets[k].x - x, CROWD.streets[k].z - z) < 6)
    const places: [string, number, number][] = [['kafilah', 0, 178], ['pasar', 0, 95], ['masjid', -58, 0], ['rumah ilmu', -61, -18], ['kebun', 140, -9], ['utara', 0, -150]]
    expect(places.filter(([, x, z]) => !near(x, z)).map((q) => q[0])).toEqual([])
  })

  it('ten minutes in the town: nobody inside anything solid, nobody stuck, no jumps', { timeout: 60000 }, () => {
    const p = new THREE.Vector3()
    const walkers = CROWD.people.filter((q) => q.walk)
    const gone = new Map(walkers.map((q) => [q, 0]))
    let deepest = 0
    let jump = 0
    const t = { x: 0, z: 178, vx: 0, vz: 0, room: 0.9 }
    // The traveller stands in six places in turn, so that every part of the town is walked with full checks.
    const spots = [[0, 178], [0, 95], [-30, 36], [-60, -20], [60, 34], [140, -8]]
    const dt = 1 / 30
    for (let i = 0; i < 600 / dt; i++) {
      const s = spots[Math.floor(i / (100 / dt))]
      ;[t.x, t.z] = s
      playerPosition.set(t.x, 0, t.z)
      if (i % 4 === 0) refreshCircles()
      const before = walkers.map((q) => [q.pos.x, q.pos.z])
      moveCrowd(dt, t)
      walkers.forEach((q, k) => {
        const d = Math.hypot(q.pos.x - before[k][0], q.pos.z - before[k][1])
        // (Just after the traveller is moved to another place, people who passed through each other unseen draw apart.)
        if (i % (100 / dt) > 60) jump = Math.max(jump, d)
        gone.set(q, gone.get(q)! + d)
        if ((i + k) % 15) return
        const moving = CIRCLES.list
        CIRCLES.list = []
        p.set(q.pos.x, groundHeight(q.pos.x, q.pos.z), q.pos.z)
        collide(p, 0, 0.2)
        CIRCLES.list = moving
        deepest = Math.max(deepest, Math.hypot(p.x - q.pos.x, p.z - q.pos.z))
      })
    }
    const least = [...gone].map(([q, d]) => [Math.round(d), name(q)] as const).sort((a, b) => a[0] - b[0])
    expect(deepest).toBeLessThan(0.03)
    expect(jump).toBeLessThan(0.2)
    expect(least[0][0]).toBeGreaterThan(200)
  })

  it('nobody holds up a traveller who walks straight along the streets', () => {
    const at = new THREE.Vector3()
    const ways: [number, number][][] = [
      [[0, 178], [0, 62]],
      [[1.6, 62], [1.6, 178]],
      [[-6, 40], [60, 35], [100, 20], [110, 0]],
    ]
    const dt = 1 / 30
    let longest = 0
    for (const way of ways) {
      at.set(way[0][0], 0, way[0][1])
      for (const [x, z] of way.slice(1)) {
        let held = 0
        for (let i = 0; i < 90 / dt; i++) {
          const d = Math.hypot(x - at.x, z - at.z)
          if (d < 0.6) break
          const [x0, z0] = [at.x, at.z]
          playerPosition.copy(at)
          refreshCircles()
          at.y = groundHeight(at.x, at.z)
          moveOnFoot(at, 0, 0.3, ((x - at.x) / d) * 1.9 * dt, ((z - at.z) / d) * 1.9 * dt)
          moveCrowd(dt, { x: at.x, z: at.z, vx: ((x - x0) / d) * 1.9, vz: ((z - z0) / d) * 1.9, room: 0.95 })
          held = Math.hypot(at.x - x0, at.z - z0) < 0.3 * dt ? held + dt : 0
          longest = Math.max(longest, held)
        }
        expect(Math.hypot(x - at.x, z - at.z)).toBeLessThan(0.7)
      }
    }
    expect(longest).toBeLessThan(1)
  })
})
