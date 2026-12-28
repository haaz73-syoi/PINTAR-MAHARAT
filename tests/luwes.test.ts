import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { type Gait, bank, footSpeed, footTurn, gaitAt, inward, legsKeep, makeLuwes, RUN, sidestep, stepsOver, turnPace, wallTurn } from '../src/world/madinah/luwes'

/* Weight on foot: no jumps in speed, turning or leaning; and the look never piles up from frame to frame. */

const run = (fps: number, seconds: number, wanted: number, from = 0) => {
  let v = from
  const seen = [v]
  for (let i = 0; i < seconds * fps; i++) seen.push((v = footSpeed(v, wanted, 1 / fps)))
  return seen
}

describe('speed on foot', () => {
  it('is quick, without a jerk: a walk within a third of a second, a full run within one', () => {
    expect(run(60, 0.33, 2).at(-1)).toBeGreaterThan(1.75)
    expect(run(60, 1, 7).at(-1)).toBeGreaterThan(6.8)
    const v = run(60, 1, 7)
    expect(Math.max(...v.slice(1).map((x, i) => (x - v[i]) * 60))).toBeLessThanOrEqual(15.001)
  })
  it('stops within a stride and a half, and never goes backwards', () => {
    const v = run(60, 2, 0, 7)
    expect(v.reduce((a, b) => a + b / 60, 0)).toBeLessThan(1.7)
    expect(Math.min(...v)).toBeGreaterThanOrEqual(0)
  })
  it('is the same at 20 and at 60 frames a second, near enough', () => {
    expect(Math.abs(run(20, 0.5, 7).at(-1)! - run(60, 0.5, 7).at(-1)!)).toBeLessThan(0.5)
  })
})

const gait = (speed: number, free = 1): Gait => gaitAt(speed, free, { walk: 0, brisk: 0, jog: 0, run: 0, loop: 1, robe: 0 })
/** Loops of the legs in a second. */
const beat = (speed: number) => speed / gait(speed).loop

/** Running (or walking) at `pace`, then wanting to go `degrees` to the left: every frame of two seconds. */
function corner(degrees: number, pace: number, fps = 60) {
  const seen: { left: number; speed: number; rate: number; lean: number }[] = []
  let left = (degrees * Math.PI) / 180
  let [speed, rate, lean] = [pace, 0, 0]
  for (let i = 0; i < 2 * fps; i++) {
    speed = footSpeed(speed, pace * turnPace(left), 1 / fps)
    const [turned, next] = footTurn(left, rate, speed, 1 / fps)
    left -= turned
    rate = next
    lean += (inward(speed, rate) - lean) * (1 - Math.exp(-7 / fps))
    seen.push({ left, speed, rate, lean })
  }
  return seen
}
const settled = (c: { left: number }[], fps = 60) => c.findIndex((f) => Math.abs(f.left) < 0.06) / fps

describe('turning on foot', () => {
  it('turns right about within half a second at a walk and within one at a run, never past the goal', () => {
    expect(settled(corner(180, 2))).toBeLessThan(0.5)
    expect(settled(corner(180, RUN))).toBeLessThan(1)
    expect(settled(corner(90, RUN))).toBeLessThan(0.5)
    for (const degrees of [10, 45, 90, 135, 180]) for (const pace of [0.5, 2, RUN]) expect(Math.min(...corner(degrees, pace).map((f) => f.left))).toBeGreaterThan(-1e-6)
  })
  it('does not limp: in a corner the legs keep their beat (the owner, 27 Dec: "macam tempang tiba-tiba")', () => {
    for (const degrees of [30, 45, 90]) {
      const c = corner(degrees, RUN)
      expect(Math.min(...c.map((f) => f.speed)) / RUN, `${degrees}`).toBeGreaterThan(0.95)
      expect(Math.min(...c.map((f) => beat(f.speed))) / beat(RUN), `${degrees}`).toBeGreaterThan(0.97)
    }
    for (const degrees of [135, 180]) expect(Math.min(...corner(degrees, RUN).map((f) => beat(f.speed))) / beat(RUN), `${degrees}`).toBeGreaterThan(0.88)
  })
  it('does not snap round or tip over: the turn gathers, and one leans a few degrees at most', () => {
    for (const degrees of [45, 90, 180]) {
      const c = corner(degrees, RUN)
      expect(c[0].rate).toBeLessThan(3.2)
      expect(Math.max(...c.map((f) => f.rate))).toBeLessThan(6.5)
      expect(Math.max(...c.map((f) => f.lean))).toBeLessThan(0.09)
      expect(Math.max(...c.slice(1).map((f, i) => Math.abs(f.lean - c[i].lean) * 60))).toBeLessThan(0.6)
    }
  })
  it('is the same at 20 and at 60 frames a second, near enough', () => {
    for (const degrees of [45, 90, 180]) expect(Math.abs(settled(corner(degrees, RUN, 20), 20) - settled(corner(degrees, RUN)))).toBeLessThan(0.12)
  })
  it('keeps to one side when turning right back, though the stick wavers', () => {
    let rate = footTurn(3.1, 0, 2, 1 / 60)[1]
    for (let i = 0; i < 10; i++) rate = footTurn(i % 2 ? 3.1 : -3.1, rate, 2, 1 / 60)[1]
    expect(rate).toBeGreaterThan(1)
  })
  it('runs the way one faces, or the feet drag sideways', () => {
    expect(sidestep(RUN)).toBeLessThan(0.3)
    expect(sidestep(1)).toBe(0.9)
  })
  it('an animal leans towards the inside, never far', () => {
    expect(bank(7, 1, 0.2)).toBeGreaterThan(0)
    expect(bank(7, -1, 0.2)).toBeLessThan(0)
    expect(bank(7, 50, 0.2)).toBe(0.2)
  })
})

/** Walking towards `degrees` into a wall along the z axis (x = 0) or up a slope, as Player.tsx does it. */
function held(degrees: number, pace: number, { slope = 1, wall = true, fps = 60, seconds = 2 } = {}) {
  const goal = (-degrees * Math.PI) / 180
  const dt = 1 / fps
  let [x, z, heading, rate, hug, share] = [0, 0, goal, 0, 0, 1]
  const seen: { sideways: number; legs: number; went: number; heading: number }[] = []
  for (let i = 0; i < seconds * fps; i++) {
    const [turned, next] = footTurn(goal + hug - heading, rate, pace, dt)
    heading += turned
    rate = next
    const most = sidestep(pace)
    const way = heading + Math.max(-most, Math.min(most, goal - heading))
    const asked = pace * slope * dt
    const [x0, z0] = [x, z]
    x += Math.sin(way) * asked
    z += Math.cos(way) * asked
    if (wall && x < 0) x = 0
    hug += (wallTurn(goal, way, asked, x - x0, z - z0) - hug) * (1 - Math.exp(-dt * 8))
    share += (legsKeep(pace * dt, x - x0, z - z0) - share) * (1 - Math.exp(-dt * 14))
    seen.push({ sideways: Math.abs((x - x0) * Math.cos(heading) - (z - z0) * Math.sin(heading)) / dt, legs: pace * share, went: Math.hypot(x - x0, z - z0) / dt, heading })
  }
  return seen
}

describe('held by a wall or a hill', () => {
  it('the legs go as fast as the body gets on, not as fast as the stick asks', () => {
    for (const [degrees, pace] of [[20, 2], [40, 2], [55, 2], [40, RUN]]) {
      const f = held(degrees, pace).at(-1)!
      expect(Math.abs(f.legs - f.went), `${degrees} pada ${pace}`).toBeLessThan(0.02)
    }
    const up = held(0, 2, { slope: 0.7, wall: false }).at(-1)!
    expect(up.legs).toBeCloseTo(1.4, 2)
  })
  it('one turns to walk along the wall instead of gliding sideways against it', () => {
    for (const [degrees, pace] of [[20, 2], [40, 2], [55, 2], [40, RUN]]) {
      const seen = held(degrees, pace)
      expect(seen.at(-1)!.sideways, `${degrees} pada ${pace}`).toBeLessThan(0.08 * seen.at(-1)!.went)
      // Turned within half a second, and then steady: no shaking against the wall.
      const calm = seen.slice(40).map((f) => f.heading)
      expect(Math.max(...calm) - Math.min(...calm), `${degrees}`).toBeLessThan(0.06)
    }
  })
  it('walking straight at a wall one keeps facing it', () => {
    expect(Math.abs(held(85, 2).at(-1)!.heading + (85 * Math.PI) / 180)).toBeLessThan(0.1)
  })
  it('on open ground nothing changes at all', () => {
    expect(wallTurn(1, 0.8, 0.03, Math.sin(0.8) * 0.03, Math.cos(0.8) * 0.03)).toBe(0)
    expect(legsKeep(0.03, Math.sin(0.8) * 0.03, Math.cos(0.8) * 0.03)).toBeCloseTo(1, 6)
    // Pushed along by someone, the legs do not race.
    expect(legsKeep(0.03, 0.2, 0)).toBe(1)
  })
})

describe('the mixture of steps', () => {
  it('is always one whole body', () => {
    for (const free of [0, 0.4, 1])
      for (let v = 0; v <= RUN + 1; v += 0.1) {
        const g = gait(v, free)
        expect(g.walk + g.brisk + g.jog + g.run).toBeCloseTo(1, 6)
        expect(Math.min(g.walk, g.brisk, g.jog, g.run)).toBeGreaterThanOrEqual(0)
      }
  })
  it('never runs where nobody runs', () => {
    for (let v = 0; v <= 3; v += 0.1) expect(gait(v, 0).jog + gait(v, 0).run).toBe(0)
  })
  it('covers the ground the clips were made for, or the feet slide', () => {
    const made = /LARI_D, LARI_KECIL_D = ([\d.]+), ([\d.]+)/.exec(readFileSync('tools/blender/gerak/orang.py', 'utf8'))
    expect(gait(RUN).loop).toBeCloseTo(Number(made?.[1]), 6)
    expect(gait(3.6).loop).toBeCloseTo(Number(made?.[2]), 6)
  })
  it('takes longer steps as it goes faster, at a beat that hardly changes', () => {
    for (let v = 0; v < RUN; v += 0.1) expect(gait(v + 0.1).loop).toBeGreaterThanOrEqual(gait(v).loop)
    for (let v = 4; v <= RUN; v += 0.1) expect(beat(v) / beat(RUN)).toBeGreaterThan(0.85)
  })
})

it('a step grows with the speed', () => {
  expect(stepsOver(0)).toBe(0)
  for (let v = 0; v < 2; v += 0.05) expect(stepsOver(v + 0.05)).toBeGreaterThanOrEqual(stepsOver(v))
  expect(stepsOver(1.3)).toBe(1)
})

it('looking round is laid over the pose and taken off again: it never piles up', () => {
  const model = new THREE.Group()
  let at: THREE.Object3D = model
  for (const name of ['hips', 'spine', 'chest', 'neck', 'head']) {
    const bone = new THREE.Bone()
    bone.name = name
    bone.rotation.set(0.1, 0.2, -0.1)
    at.add(bone)
    at = bone
  }
  const rest = at.quaternion.clone()
  const luwes = makeLuwes(model)
  for (let i = 0; i < 200; i++) {
    luwes.undo()
    luwes.apply(0.5, 0.1)
  }
  expect(at.quaternion.angleTo(rest)).toBeLessThan(0.5)
  expect(at.quaternion.angleTo(rest)).toBeGreaterThan(0.1)
  luwes.undo()
  expect(at.quaternion.angleTo(rest)).toBeLessThan(1e-6)
})
