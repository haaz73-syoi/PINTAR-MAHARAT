import { beforeAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { collide } from '../src/world/madinah/collide'
import { groundHeight } from '../src/world/madinah/layout'
import { refreshCircles } from '../src/world/madinah/mounts'
import { playerPosition } from '../src/world/madinah/playerState'
import { buildCrowd, CROWD, FRAMES, moveCrowd, SCALE, standInTheWay, standsFree, STRIDE } from '../src/world/madinah/ramai'
import { enter, type City } from '../src/world/kota/masuk'
import { beginAgain, countRounds, fromRim, KAABAH, LANE, leaveTawaf, PEOPLE_ROUND, toHouse, toWorld, useTawaf } from '../src/world/kota/tawaf'
import { cityCrowd } from '../src/world/kota/warga'

/* Tawaf in Makkah: against the clock, outside the Hijr, nobody through anything; and seven rounds are seven. */

let city: City
const far = { x: 500, z: 500, vx: 0, vz: 0, room: 0.95 }
const round = () => CROWD.people.filter((p) => p.laju !== undefined && Math.hypot(p.pos.x - KAABAH.x, p.pos.z - KAABAH.z) < 30)
/** The angle about the house, growing against the clock seen from above. */
const angle = (x: number, z: number) => Math.atan2(...(toHouse(x, z).reverse() as [number, number]))
beforeAll(async () => {
  city = (await enter('makkah'))!
  buildCrowd(cityCrowd(city))
  standInTheWay(true)
})

describe('tawaf', () => {
  it('against the clock seen from above is with the house on the left', () => {
    // Someone east of the house (x out of the door) going against the clock goes north on a map: towards -z there.
    const [x, z] = [KAABAH.x + 14, KAABAH.z]
    expect(angle(x, z - 1)).toBeGreaterThan(angle(x, z))
  })

  it('the whole way round is free of anything solid, and lies outside the Hijr and inside Maqam Ibrahim', () => {
    const bad: string[] = []
    for (let d = LANE.from - 0.45; d <= LANE.to + 0.55; d += 0.35)
      for (let a = 0; a < Math.PI * 2; a += 0.02) {
        let r = 6
        while (fromRim(Math.cos(a) * r, 4.6 + Math.sin(a) * r).far < d) r += 0.02
        const [x, z] = toWorld(Math.cos(a) * r, 4.6 + Math.sin(a) * r)
        const moving = standsFree(x, z, 0.3)
        if (!moving) bad.push(`${d.toFixed(2)} @ ${a.toFixed(2)}`)
      }
    expect(bad).toEqual([])
  }, 30_000)

  it('forty go round, and others pray and make du\'a behind Maqam Ibrahim, all on free ground and apart', () => {
    const people = round()
    expect(people.length).toBe(PEOPLE_ROUND)
    const behind = CROWD.people.filter((p) => /^solat/.test(p.model))
    expect(behind.length).toBe(10)
    expect(CROWD.people.filter((p) => p.clip === 'Doa').length).toBe(2)
    const all = CROWD.people.filter((p) => Math.hypot(p.pos.x - KAABAH.x, p.pos.z - KAABAH.z) < 34)
    for (const p of behind) {
      expect(toHouse(p.pos.x, p.pos.z)[0], 'behind the Maqam').toBeGreaterThan(19)
      // They face the house.
      expect(Math.cos(p.heading - Math.atan2(KAABAH.x - p.pos.x, KAABAH.z - p.pos.z))).toBeGreaterThan(0.95)
    }
    const close: string[] = []
    all.forEach((p, i) => {
      if (!p.seat && !standsFree(p.pos.x, p.pos.z)) close.push(`${p.model} dalam pepejal`)
      for (const q of all.slice(i + 1)) if (Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z) < 0.6) close.push(`${p.model} | ${q.model}`)
    })
    expect(close).toEqual([])
  })

  for (const [name, t] of [['nobody near', far], ['the traveller standing in the way', { x: 0, z: 0, vx: 0, vz: 0, room: 0.95 }]] as const)
    it(`three minutes of tawaf, ${name}: always against the clock, on the way round, never through anybody, seldom held up`, () => {
      const at = { ...t }
      if (at.x === 0) {
        const [x, z] = toWorld(8.4, 0)
        Object.assign(at, { x, z })
      }
      const people = round()
      const turned = people.map(() => 0)
      const last = people.map((p) => angle(p.pos.x, p.pos.z))
      const still = people.map(() => 0)
      let deep = 0
      let out = 0
      const p3 = new THREE.Vector3()
      playerPosition.set(at.x, 0, at.z)
      for (let i = 0; i < 180 * 30; i++) {
        refreshCircles()
        moveCrowd(1 / 30, at)
        if (i % 15) continue
        people.forEach((p, k) => {
          const a = angle(p.pos.x, p.pos.z)
          turned[k] += Math.atan2(Math.sin(a - last[k]), Math.cos(a - last[k]))
          last[k] = a
          if ((p.laju ?? 0) < 0.3) still[k]++
          const d = fromRim(...toHouse(p.pos.x, p.pos.z)).far
          if (d < 1 || d > LANE.to + 0.6) out++
          p3.set(p.pos.x, groundHeight(p.pos.x, p.pos.z), p.pos.z)
          collide(p3, 0, 0.2, p)
          if (at.x < 400 && Math.hypot(p3.x - p.pos.x, p3.z - p.pos.z) > 0.03) deep++
          for (let j = k + 1; j < people.length; j++) if (at.x < 400 && Math.hypot(people[j].pos.x - p.pos.x, people[j].pos.z - p.pos.z) < 0.42) deep++
        })
      }
      expect(out).toBe(0)
      expect(deep).toBe(0)
      // Everyone has gone at least one whole round, and nobody backwards.
      expect(Math.min(...turned)).toBeGreaterThan(Math.PI * 2)
      expect(Math.max(...still)).toBeLessThan(40)
    }, 30_000)
})

describe('feet', () => {
  it('keep step with the ground, also when a moment is drawn twice: nobody glides', () => {
    const people = round()
    playerPosition.set(500, 0, 500)
    for (let i = 0; i < 60; i++) moveCrowd(1 / 60, far)
    const glides: string[] = []
    for (let i = 0; i < 300; i++) {
      const was = people.map((p) => ({ x: p.pos.x, z: p.pos.z, frame: p.frame }))
      // (Those far from the traveller are moved every third time.)
      for (let k = 0; k < 3; k++) {
        moveCrowd(1 / 60, far)
        moveCrowd(0, far)
      }
      people.forEach((p, k) => {
        const went = Math.hypot(p.pos.x - was[k].x, p.pos.z - was[k].z)
        const step = (((p.frame - was[k].frame + FRAMES.Walk) % FRAMES.Walk) / FRAMES.Walk) * STRIDE * SCALE[p.model] * p.size
        if (p.clip !== 'Walk' || Math.abs(step - went) > 0.006) glides.push(`${p.model} ${p.clip} ${went.toFixed(3)} m, langkah ${step.toFixed(3)} m`)
      })
    }
    expect(glides).toEqual([])
  })
})

describe('the traveller\'s rounds', () => {
  const START = Math.atan2(-5.93, 5.02)
  const go = (from: number, to: number, r = 9) => {
    const n = Math.ceil(Math.abs(to - from) / 0.03)
    for (let i = 0; i <= n; i++) {
      const a = START + from + ((to - from) * i) / n
      countRounds(...toWorld(Math.cos(a) * (r + (Math.sin(a) > 0.2 ? 9 : 0)), Math.sin(a) * (r + (Math.sin(a) > 0.2 ? 9 : 0))), true)
    }
    return useTawaf.getState()
  }
  const FULL = Math.PI * 2

  it('counts seven from the Black Stone, then stops until asked to begin again from the first', () => {
    leaveTawaf()
    expect(go(-0.6, -0.1).stage).toBe('ready')
    for (let k = 0; k < 7; k++) {
      const s = go(k * FULL - 0.1, (k + 1) * FULL - 0.1)
      expect(s).toMatchObject({ stage: 'going', rounds: k })
    }
    expect(go(7 * FULL - 0.1, 7 * FULL + 0.1)).toMatchObject({ stage: 'done', rounds: 7 })
    // Walking on adds nothing.
    expect(go(7 * FULL + 0.1, 9 * FULL + 0.2)).toMatchObject({ stage: 'done', rounds: 7 })
    beginAgain()
    expect(useTawaf.getState()).toMatchObject({ stage: 'going', rounds: 0 })
    expect(go(9 * FULL + 0.2, 10 * FULL + 0.1)).toMatchObject({ stage: 'going', rounds: 1 })
  })

  it('clockwise never counts; going back takes away', () => {
    leaveTawaf()
    expect(go(0.5, -3 * FULL).stage).toBe('ready')
    leaveTawaf()
    go(-0.3, FULL + 0.4)
    expect(useTawaf.getState().rounds).toBe(1)
    expect(go(FULL + 0.4, FULL - 0.4).rounds).toBe(0)
    expect(go(FULL - 0.4, -0.3).stage).toBe('ready')
  })

  it('leaving and coming back further on, or through the Hijr, does not skip any of the way', () => {
    leaveTawaf()
    go(-0.3, 1)
    expect(go(1, 2, 60).stage).toBe('paused')
    // Back at three radians: the way from one to three was not walked round the house.
    go(3, 3.2)
    expect(go(3.2, FULL + 0.3).rounds).toBe(0)
    expect(go(FULL + 0.3, 2 * FULL + 0.3).rounds).toBe(1)
    // Out of the mosque it is forgotten.
    countRounds(300, 300, false)
    expect(useTawaf.getState()).toMatchObject({ stage: 'away', rounds: 0 })
  })
})
