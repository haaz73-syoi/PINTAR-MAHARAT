import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { HOLD, makePijak, type Pijak, reach } from '../src/world/madinah/pijak'

/* The standing foot stays where it was put down; the leg bends to it, and nothing else of the walk changes. */

/** A body of the player's proportions: hips, two legs, knees a little bent. */
function body() {
  const root = new THREE.Group()
  const model = new THREE.Group()
  model.scale.setScalar(0.82)
  root.add(model)
  const bone = (name: string, up: THREE.Object3D, x: number, y: number, z = 0) => {
    const q = new THREE.Bone()
    q.name = name
    q.position.set(x, y, z)
    up.add(q)
    return q
  }
  const hips = bone('hips', model, 0, 0.95)
  const legs = [['L', 0.08], ['R', -0.08]].map(([s, x]) => {
    const thigh = bone(`thigh${s}`, hips, x as number, 0)
    const shin = bone(`shin${s}`, thigh, 0, -0.44, 0.015)
    return { thigh, shin, foot: bone(`foot${s}`, shin, 0, -0.44, -0.015) }
  })
  return { root, model, legs, pijak: makePijak(model)! }
}
const where = (o: THREE.Object3D) => {
  o.updateWorldMatrix(true, false)
  return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)
}
/** The sole's middle, on the ground. */
const sole = (o: THREE.Object3D) => {
  o.updateWorldMatrix(true, false)
  return new THREE.Vector3(0, -0.07, 0).applyMatrix4(o.matrixWorld)
}
const dt = 1 / 60
/** Stands a moment, so that both feet carry weight. */
function stand(pijak: Pijak) {
  for (let i = 0; i < 3; i++) {
    pijak.undo()
    pijak.apply(dt, true, 0)
  }
}

describe('the leg that reaches', () => {
  it('brings the ankle to the place, keeps the lengths, the turn of the foot and a knee that bends forward', () => {
    const { root, legs } = body()
    root.rotation.y = 0.8
    const { thigh, shin, foot } = legs[0]
    root.updateWorldMatrix(true, true)
    const goal = where(foot).add(new THREE.Vector3(0.09, 0.05, -0.06))
    const turn = foot.getWorldQuaternion(new THREE.Quaternion())
    const long = [where(thigh).distanceTo(where(shin)), where(shin).distanceTo(where(foot))]
    reach(thigh, shin, foot, goal, new THREE.Vector3(1, 0, 0).applyQuaternion(root.quaternion))
    expect(where(foot).distanceTo(goal)).toBeLessThan(0.002)
    expect(where(thigh).distanceTo(where(shin))).toBeCloseTo(long[0], 5)
    expect(where(shin).distanceTo(where(foot))).toBeCloseTo(long[1], 5)
    expect(foot.getWorldQuaternion(new THREE.Quaternion()).angleTo(turn)).toBeLessThan(0.002)
    const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion)
    const middle = where(thigh).add(where(foot)).multiplyScalar(0.5)
    expect(where(shin).sub(middle).dot(ahead)).toBeGreaterThan(0)
  })
  it('stretches as far as it can towards a place out of reach, without breaking', () => {
    const { root, legs } = body()
    root.updateWorldMatrix(true, true)
    const { thigh, shin, foot } = legs[1]
    reach(thigh, shin, foot, new THREE.Vector3(0, -3, 0), new THREE.Vector3(1, 0, 0))
    expect(where(thigh).distanceTo(where(foot))).toBeCloseTo(0.82 * 2 * Math.hypot(0.44, 0.015), 2)
  })
})

describe('holding the ground', () => {
  it('a body that turns or drifts a little leaves its feet where they stand', () => {
    const { root, legs, pijak } = body()
    stand(pijak)
    const was = legs.map((l) => sole(l.foot))
    for (let i = 0; i < 12; i++) {
      pijak.undo()
      root.rotation.y += 0.02
      root.position.z += 0.004
      pijak.apply(dt, true, 0.5)
    }
    legs.forEach((l, k) => {
      const to = sole(l.foot)
      expect(Math.hypot(to.x - was[k].x, to.z - was[k].z)).toBeLessThan(0.04)
    })
  })
  it('never holds a foot too far off: it steps, one foot at a time, lifting it', () => {
    const { root, legs, pijak } = body()
    stand(pijak)
    let most = 0
    let both = 0
    let lifted = 0
    for (let i = 0; i < 90; i++) {
      pijak.undo()
      root.position.z += 0.006
      pijak.apply(dt, true, 0.36)
      const up = legs.map((l) => where(l.foot).y - 0.07 * 0.82)
      most = Math.max(most, ...pijak.held())
      lifted = Math.max(lifted, ...up)
      if (up.every((h) => h > 0.012)) both++
    }
    expect(most).toBeLessThan(HOLD + 0.01)
    expect(lifted).toBeGreaterThan(0.015)
    expect(both).toBe(0)
  })
  it('turning about, the foot that swings round is lifted, and set down again after', () => {
    const { root, legs, pijak } = body()
    stand(pijak)
    let high = 0
    for (let i = 0; i < 40; i++) {
      pijak.undo()
      const fast = i < 20
      if (fast) root.rotation.y += 0.17
      pijak.apply(dt, true, 0.5, fast ? 10 : 0)
      high = Math.max(high, ...legs.map((l) => where(l.foot).y - 0.07 * 0.82))
    }
    // (The knees are nearly straight here, so the feet stand close under the hips and swing slowly.)
    expect(high).toBeLessThan(0.04)
    legs.forEach((l) => expect(where(l.foot).y - 0.07 * 0.82).toBeLessThan(0.006))
  })
  it('lets go in the saddle, and after being put somewhere else', () => {
    const { root, pijak } = body()
    const drift = () => {
      for (let i = 0; i < 10; i++) {
        pijak.undo()
        root.position.z += 0.01
        pijak.apply(dt, true, 0.6)
      }
    }
    stand(pijak)
    drift()
    expect(pijak.held()[0]).toBeGreaterThan(0.09)
    pijak.undo()
    root.position.x += 40
    pijak.apply(dt, true, 0)
    expect(pijak.held()).toEqual([0, 0])
    drift()
    for (let i = 0; i < 40; i++) {
      pijak.undo()
      pijak.apply(dt, false, 0)
    }
    expect(Math.max(...pijak.held())).toBeLessThan(0.001)
  })
  it('gives the bones back as the clip left them', () => {
    const { root, legs, pijak } = body()
    const was = legs.map((l) => l.thigh.quaternion.clone())
    const high = where(legs[0].thigh).y
    stand(pijak)
    for (let i = 0; i < 8; i++) {
      pijak.undo()
      root.position.z += 0.01
      pijak.apply(dt, true, 0.6)
    }
    expect(legs[0].thigh.quaternion.angleTo(was[0])).toBeGreaterThan(0.01)
    // The hips sink a little for the stretched legs, never more than a hand's breadth.
    expect(high - where(legs[0].thigh).y).toBeLessThan(0.031)
    pijak.undo()
    legs.forEach((l, k) => expect(l.thigh.quaternion.angleTo(was[k])).toBeLessThan(1e-6))
    expect(where(legs[0].thigh).y).toBeCloseTo(high, 6)
  })
})

describe('someone whose robe hides the feet', () => {
  const skinned = (bone: number) => {
    const bones = ['hips', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'].map((name) => Object.assign(new THREE.Bone(), { name }))
    bones[0].add(bones[1], bones[4])
    bones[1].add(bones[2])
    bones[2].add(bones[3])
    bones[4].add(bones[5])
    bones[5].add(bones[6])
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3))
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([bone, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4))
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4))
    const mesh = new THREE.SkinnedMesh(g)
    mesh.add(bones[0])
    mesh.bind(new THREE.Skeleton(bones))
    return new THREE.Group().add(mesh)
  }
  it('is left alone; shoes that are there are held', () => {
    expect(makePijak(skinned(2))).toBeNull()
    expect(makePijak(skinned(3))).not.toBeNull()
  })
})
