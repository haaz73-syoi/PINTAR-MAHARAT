import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { bank, footSpeed, footTurn, makeLuwes, stepsOver, turnPace } from '../src/world/madinah/luwes'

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

describe('turning on foot', () => {
  it('turns right about within half a second, never past the goal', () => {
    let left = Math.PI
    for (let i = 0; i < 30; i++) left -= footTurn(left, 2, 1 / 60)
    expect(left).toBeGreaterThanOrEqual(0)
    expect(left).toBeLessThan(0.15)
  })
  it('slows for a sharp turn only', () => {
    expect(turnPace(0.5)).toBe(1)
    expect(turnPace(-Math.PI)).toBeCloseTo(0.35)
  })
  it('leans towards the inside, never far', () => {
    expect(bank(7, 1, 0.2)).toBeGreaterThan(0)
    expect(bank(7, -1, 0.2)).toBeLessThan(0)
    expect(bank(7, 50, 0.2)).toBe(0.2)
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
