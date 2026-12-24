import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { bodyDepth, moveOnFoot, TOUCH } from '../src/world/madinah/badan'
import { collide, ROUNDS } from '../src/world/madinah/collide'
import { buildHouses, FURNITURE, HOUSE_PROPS } from '../src/world/madinah/houses'
import { groundHeight, LEARNING_BENCHES, SOLIDS, type Box } from '../src/world/madinah/layout'
import { bodyFits, forbidden, HERD, moveAnimal, POSTS, refreshCircles, SPECS, wander } from '../src/world/madinah/mounts'
import '../src/world/madinah/tambat'

/* Nobody goes through anything: people, horses and camels are driven at every kind of solid thing, from all round. */

// Thousands of steps each: about 3 s alone, more when all the test files share the machine.
vi.setConfig({ testTimeout: 30_000 })

buildHouses()
refreshCircles()
const DT = 1 / 30
const PERSON = 0.32
const rnd = (() => {
  let s = 11
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
})()
const pick = <T,>(list: T[], n: number) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[Math.floor((i * list.length) / Math.min(n, list.length))])
const mid = (b: Box): [number, number] => [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2]
const TARGETS: Record<string, [number, number][]> = {
  dinding: pick(SOLIDS, 260).map(mid),
  'barang rumah': pick([...HOUSE_PROPS.boxes, ...FURNITURE.filter((b) => b.height > 2)], 160).map(mid),
  'kaktus, batu, tiang': pick(ROUNDS, 120).map((r) => [r.x, r.z]),
  bangku: LEARNING_BENCHES.map(mid),
}
const depth = (p: THREE.Vector3) => {
  const q = p.clone()
  collide(q, 0, PERSON)
  return Math.hypot(q.x - p.x, q.z - p.z)
}

describe('nobody goes through anything', () => {
  for (const [name, spots] of Object.entries(TARGETS)) {
    it(`a runner: ${name}`, () => {
      let worst = 0
      let runs = 0
      for (const [x, z] of spots)
        for (let k = 0; k < 6; k++) {
          const a = ((k + rnd()) / 6) * Math.PI * 2
          const p = new THREE.Vector3(x + Math.sin(a) * 4, 0, z + Math.cos(a) * 4)
          p.y = groundHeight(p.x, p.z)
          if (depth(p) > 1e-3) continue
          runs++
          const h = Math.atan2(x - p.x, z - p.z)
          for (let t = 0; t < 45; t++) {
            moveOnFoot(p, 0, PERSON, Math.sin(h) * 4.6 * DT, Math.cos(h) * 4.6 * DT)
            p.y = groundHeight(p.x, p.z, p.y)
            worst = Math.max(worst, depth(p))
          }
        }
      expect(runs).toBeGreaterThan(2)
      expect(worst).toBeLessThan(0.05)
    })
    for (const [who, a] of [['kuda', HERD[1]], ['unta', HERD[0]]] as const)
      it(`a ${who} at full gallop: ${name}`, () => {
        const spec = SPECS[a.kind]
        const home = a.pos.clone()
        const h0 = a.heading
        let worst = 0
        let runs = 0
        let inside = 0
        let far = 0
        const reach = spec.run * DT
        for (const [x, z] of spots)
          for (let k = 0; k < 4; k++) {
            const w = ((k + rnd()) / 4) * Math.PI * 2
            const from = [x + Math.sin(w) * 5.5, z + Math.cos(w) * 5.5]
            const h = Math.atan2(x - from[0], z - from[1])
            if (!bodyFits(a, from[0], from[1], h)) continue
            runs++
            a.pos.set(from[0], groundHeight(from[0], from[1]), from[1])
            a.heading = h
            for (let t = 0; t < 26; t++) {
              const was = a.pos.clone()
              // The rider keeps pulling this way and that while pressing on into it.
              const pull = h + Math.sin(t / 5 + k) * 0.7 - a.heading
              moveAnimal(a, a.heading + Math.atan2(Math.sin(pull), Math.cos(pull)) * (1 - Math.exp(-DT * 2.6)), spec.run * DT)
              far = Math.max(far, a.pos.distanceTo(was))
              worst = Math.max(worst, bodyDepth(spec.parts, a.pos.x, a.pos.z, a.heading, a))
              if (forbidden(a.pos.x, a.pos.z)) inside++
            }
          }
        a.pos.copy(home)
        a.heading = h0
          if (name !== 'bangku') expect(runs).toBeGreaterThan(20)
        expect(worst).toBeLessThan(TOUCH + 0.005)
        expect(inside).toBe(0)
        // No jumps: never much farther than it runs.
        expect(far).toBeLessThan(reach * 1.8 + 0.1)
      })
  }

  it('a loose horse or camel strolling among the houses keeps its whole body out of the walls', () => {
    let worst = 0
    let walked = 0
    for (const post of pick(POSTS.slice(14, 160), 24))
      for (const a of [HERD[0], HERD[1]]) {
        const [home, h0] = [a.pos.clone(), a.heading]
        const spot = [2.3, 2.8, 1.8].flatMap((r) => Array.from({ length: 16 }, (_, k) => [r, (k / 16) * Math.PI * 2])).find(([r, w]) => bodyFits(a, post.x + Math.sin(w) * r, post.z + Math.cos(w) * r, w + Math.PI))!
        a.pos.set(post.x + Math.sin(spot[1]) * spot[0], 0, post.z + Math.cos(spot[1]) * spot[0])
        a.heading = spot[1] + Math.PI
        a.home.copy(a.pos)
        a.wander.mode = 'rest'
        a.wander.timer = 0
        for (let t = 0; t < 900; t++) {
          const was = a.pos.clone()
          wander(a, 0.05)
          walked += was.distanceTo(a.pos)
          if (t % 3 === 0) worst = Math.max(worst, bodyDepth(SPECS[a.kind].parts, a.pos.x, a.pos.z, a.heading, a))
        }
        a.pos.copy(home)
        a.home.copy(home)
        a.heading = h0
        a.speed = 0
        a.wander.mode = 'rest'
      }
    expect(walked).toBeGreaterThan(100)
    expect(worst).toBeLessThan(TOUCH + 0.005)
  }, 30000)

  it('slides along a wall smoothly: no stopping, no shaking', () => {
    const wall = SOLIDS.filter((b) => b.maxX - b.minX > 9 && b.height > 2)
    let smooth = 0
    let slid = 0
    for (const b of pick(wall, 60))
      for (const side of [-1, 1]) {
        const a = HERD[1]
        const home = a.pos.clone()
        const h0 = a.heading
        const z = side > 0 ? b.maxZ + 0.75 : b.minZ - 0.75
        if (!bodyFits(a, b.minX + 2.5, z, Math.PI / 2) || !bodyFits(a, b.maxX - 1.5, z, Math.PI / 2)) continue
        a.pos.set(b.minX + 2.5, 0, z)
        a.heading = Math.PI / 2
        const want = Math.PI / 2 + side * 0.6 // leaning into the wall
        const zs: number[] = []
        const hs: number[] = []
        let step = Infinity
        for (let t = 0; t < 60 && a.pos.x < b.maxX - 2; t++) {
          let d = want - a.heading
          d = Math.atan2(Math.sin(d), Math.cos(d))
          const { went } = moveAnimal(a, a.heading + d * (1 - Math.exp(-DT * 2.6)), 3 * DT)
          if (t > 8) {
            step = Math.min(step, went)
            zs.push(a.pos.z)
            hs.push(a.heading)
          }
        }
        const shake = Math.max(0, ...hs.slice(2).map((h, i) => Math.abs(h - 2 * hs[i + 1] + hs[i])))
        if (zs.length > 5) {
          slid++
          if (step > 0.07 && shake < 0.003) smooth++
        }
        a.pos.copy(home)
        a.heading = h0
      }
    expect(slid).toBeGreaterThan(20)
    // A few walls have a neighbour's corner in the way: there it stops.
    expect(smooth / slid).toBeGreaterThan(0.8)
  })

})
