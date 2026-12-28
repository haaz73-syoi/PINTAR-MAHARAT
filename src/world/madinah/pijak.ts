import * as THREE from 'three'

/*
 * The foot that carries the weight stays where it was put down. The clips know nothing of stopping or of
 * turning on the spot: the body turns or slows, and both feet would be dragged round with it. Here the
 * standing foot is held to its place on the ground and the leg bent to reach it (two bones: thigh and shin).
 * In a steady walk the clip already keeps the foot still, and this changes nothing.
 * Lengths are metres in the world. Measured with tools/gerak/jejak.cjs; see docs/REALISME.md, R-006.
 */

/** The sole this near the ground, along the body, begins to carry weight; above the second it has left it. */
const DOWN = 0.02
const UP = 0.034
/** The furthest a foot is held back from where the clip wants it; beyond this it takes a step. */
export const HOLD = 0.15
/** Standing with a foot this far out, one draws it in, one foot at a time. */
const UNEASY = 0.085
/** Letting go: how fast what was held fades (1/s), and how high a foot is lifted for a small step. */
const FADE = 11
const LIFT = 0.035

interface Leg {
  thigh: THREE.Object3D
  shin: THREE.Object3D
  foot: THREE.Object3D
  /** The heel and the tip of the shoe on the ground, as the foot bone sees them. */
  heel: THREE.Vector3
  toe: THREE.Vector3
  /** Where they were a frame ago, as the clip alone had them. */
  heelWas: THREE.Vector3
  toeWas: THREE.Vector3
  /** How far the foot is held from where the clip has it (x and z). */
  x: number
  z: number
  down: boolean
  /** A small step under way: 1 at its beginning, 0 when done. */
  step: number
  /** Lifted while a quick turn carries it over the ground (m). */
  skim: number
  from: [number, number]
  /** Where the ankle should be now, and how high it is lifted. */
  goal: THREE.Vector3
  lift: number
  before: THREE.Quaternion[]
}

export interface Pijak {
  /** Before the mixer moves on: the legs as the clip left them. */
  undo: () => void
  /** After the clip and any pose. `on`: walking or standing on one's own feet; `speed`: over the ground (m/s); `turning`: rad/s. */
  apply: (dt: number, on: boolean, speed: number, turning?: number) => void
  /** For tests: how far each foot is held (m). */
  held: () => [number, number]
}

const STEP_SECONDS = 0.26
/** The most the hips sink for a leg that stretches to its place. */
const SINK = 0.03

/** Bends thigh and shin so that the ankle comes to `goal` (world); the foot keeps its own turn. */
const a = new THREE.Vector3()
const b = new THREE.Vector3()
const c = new THREE.Vector3()
const ab = new THREE.Vector3()
const at = new THREE.Vector3()
const axis = new THREE.Vector3()
const qa = new THREE.Quaternion()
const qb = new THREE.Quaternion()
const parent = new THREE.Quaternion()
const world = new THREE.Quaternion()
const footWorld = new THREE.Quaternion()
function turnBy(bone: THREE.Object3D, by: THREE.Quaternion) {
  bone.parent!.getWorldQuaternion(parent)
  bone.getWorldQuaternion(world)
  bone.quaternion.copy(parent.invert()).multiply(by).multiply(world)
  bone.updateWorldMatrix(false, true)
}
const angleOf = (near1: number, near2: number, far: number) => Math.acos(Math.max(-1, Math.min(1, (near1 * near1 + near2 * near2 - far * far) / (2 * near1 * near2))))
export function reach(thigh: THREE.Object3D, shin: THREE.Object3D, foot: THREE.Object3D, goal: THREE.Vector3, across: THREE.Vector3) {
  foot.getWorldQuaternion(footWorld)
  a.setFromMatrixPosition(thigh.matrixWorld)
  b.setFromMatrixPosition(shin.matrixWorld)
  c.setFromMatrixPosition(foot.matrixWorld)
  const upper = a.distanceTo(b)
  const lower = b.distanceTo(c)
  const far = Math.max(Math.abs(upper - lower) + 1e-3, Math.min((upper + lower) * 0.9995, a.distanceTo(goal)))
  // The knee opens or closes about its own axis (across the body, where the leg is straight).
  axis.crossVectors(ab.subVectors(b, a), at.subVectors(c, a))
  if (axis.lengthSq() < 1e-7 || axis.dot(across) < 0) axis.copy(across)
  axis.normalize()
  const now = a.distanceTo(c)
  const hip = angleOf(upper, now, lower) - angleOf(upper, far, lower)
  const knee = angleOf(upper, lower, far) - angleOf(upper, lower, now)
  turnBy(thigh, qa.setFromAxisAngle(axis, hip))
  turnBy(shin, qb.setFromAxisAngle(axis, -knee))
  // Then the whole leg swings to where the foot should be.
  c.setFromMatrixPosition(foot.matrixWorld)
  turnBy(thigh, qa.setFromUnitVectors(at.subVectors(c, a).normalize(), ab.subVectors(goal, a).normalize()))
  foot.parent!.getWorldQuaternion(parent)
  foot.quaternion.copy(parent.invert()).multiply(footWorld)
  foot.updateWorldMatrix(false, true)
}

/** Asiah's robe reaches the ground and there are no shoes under it: nothing to hold, and the cloth is better left alone. */
function showsFeet(model: THREE.Object3D) {
  let skins = 0
  let found = false
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (!m.isSkinnedMesh || found) return
    skins++
    const feet = m.skeleton.bones.flatMap((q, i) => (/^foot\.?[LR]$/.test(q.name) ? [i] : []))
    const { skinIndex, skinWeight } = m.geometry.attributes
    for (let i = 0; i < skinIndex.count && !found; i++) for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > 0.4 && feet.includes(skinIndex.getComponent(i, k))) found = true
  })
  return found || !skins
}

export function makePijak(model: THREE.Object3D): Pijak | null {
  if (!showsFeet(model)) return null
  model.updateWorldMatrix(true, true)
  const into = new THREE.Matrix4()
  const legs: Leg[] = []
  for (const side of ['L', 'R']) {
    const [thigh, shin, foot] = ['thigh', 'shin', 'foot'].map((n) => model.getObjectByName(n + side) ?? model.getObjectByName(`${n}.${side}`))
    if (!thigh || !shin || !foot) return null
    // At rest the soles stand on the model's floor, under and before the ankle.
    const ankle = model.worldToLocal(new THREE.Vector3().setFromMatrixPosition(foot.matrixWorld))
    into.copy(foot.matrixWorld).invert().multiply(model.matrixWorld)
    const sole = (z: number) => new THREE.Vector3(ankle.x, 0, ankle.z + z).applyMatrix4(into)
    legs.push({ thigh, shin, foot, heel: sole(-0.05), toe: sole(0.17), heelWas: new THREE.Vector3(), toeWas: new THREE.Vector3(), x: 0, z: 0, down: false, step: 0, skim: 0, from: [0, 0], goal: new THREE.Vector3(), lift: 0, before: [thigh, shin, foot].map((q) => q.quaternion.clone()) })
  }
  const back = new THREE.Matrix4()
  const heel = new THREE.Vector3()
  const toe = new THREE.Vector3()
  const across = new THREE.Vector3()
  const low = new THREE.Vector3()
  let laid = false
  let known = false
  let still = 0
  const hips = legs[0].thigh.parent!
  const hipsWere = hips.position.clone()
  let sunk = 0
  return {
    undo() {
      if (laid) {
        for (const l of legs) [l.thigh, l.shin, l.foot].forEach((q, i) => q.quaternion.copy(l.before[i]))
        hips.position.copy(hipsWere)
      }
      laid = false
    },
    apply(dt, on, speed, turning = 0) {
      if (dt < 1e-4 && laid) return
      model.updateWorldMatrix(true, false)
      back.copy(model.matrixWorld).invert()
      const size = model.matrixWorld.getMaxScaleOnAxis()
      across.setFromMatrixColumn(model.matrixWorld, 0).normalize()
      still = speed < 0.05 ? still + dt : 0
      for (const l of legs) {
        l.thigh.updateWorldMatrix(true, true)
        heel.copy(l.heel).applyMatrix4(l.foot.matrixWorld)
        toe.copy(l.toe).applyMatrix4(l.foot.matrixWorld)
        const heelUp = low.copy(heel).applyMatrix4(back).y * size
        const toeUp = low.copy(toe).applyMatrix4(back).y * size
        const onHeel = heelUp < toeUp
        // What the ground would see the sole do, if nothing held it.
        const dx = onHeel ? heel.x - l.heelWas.x : toe.x - l.toeWas.x
        const dz = onHeel ? heel.z - l.heelWas.z : toe.z - l.toeWas.z
        l.heelWas.copy(heel)
        l.toeWas.copy(toe)
        const jump = Math.hypot(dx, dz)
        // Put somewhere else, or not on one's own feet: nothing to hold on to.
        if (!known || !on || jump > 1) {
          l.down = false
          l.step = 0
          const k = known && on ? 0 : Math.exp(-dt * FADE)
          l.x *= k
          l.z *= k
        } else {
          const up = Math.min(heelUp, toeUp)
          // A foot swinging low over the ground is not standing on it.
          // It is held once it has come to rest, not while it still glides down; then even a quick turn does not tear it loose.
          const calm = jump / Math.max(dt, 1e-3) < (l.down ? 2.5 : 0.3)
          l.down = calm && up < (l.down ? UP : DOWN)
          if (l.step > 0) {
            l.step = Math.max(0, l.step - dt / STEP_SECONDS)
            const k = l.step * l.step * (3 - 2 * l.step)
            l.x = l.from[0] * k
            l.z = l.from[1] * k
          } else if (l.down) {
            l.x -= dx
            l.z -= dz
            const far = Math.hypot(l.x, l.z)
            const other = legs[legs[0] === l ? 1 : 0]
            if (far > HOLD || (still > 0.25 && far > UNEASY)) {
              if (other.step > 0) {
                // The other foot is in the air: this one gives way rather than leave the ground too.
                const k = Math.min(1, HOLD / far)
                l.x *= k
                l.z *= k
              } else {
                l.from = [l.x, l.z]
                l.step = 1
              }
            }
          } else {
            const k = Math.exp(-dt * FADE)
            l.x *= k
            l.z *= k
          }
        }
        ;[l.thigh, l.shin, l.foot].forEach((q, i) => l.before[i].copy(q.quaternion))
        // Turning about, the foot that swings round is lifted clear instead of scraping along.
        const sweeps = on && !l.down && l.step === 0 && Math.abs(turning) > 2 ? Math.min(1, Math.max(0, jump / Math.max(dt, 1e-3) - 1)) : 0
        const clear = sweeps * Math.max(0, LIFT - Math.min(heelUp, toeUp))
        l.skim += (clear - l.skim) * (1 - Math.exp(-dt * 20))
        if (l.skim < 5e-4) l.skim = 0
        l.lift = l.step > 0 ? Math.sin(l.step * Math.PI) * LIFT * Math.min(1, Math.hypot(...l.from) / 0.1) : l.skim
        l.goal.setFromMatrixPosition(l.foot.matrixWorld)
        l.goal.x += l.x
        l.goal.y += l.lift
        l.goal.z += l.z
      }
      hipsWere.copy(hips.position)
      // A leg that stretches to its place takes the hips down with it, a little.
      let sink = 0
      for (const l of legs) {
        if (l.step > 0 || !l.down) continue
        a.setFromMatrixPosition(l.thigh.matrixWorld)
        b.setFromMatrixPosition(l.shin.matrixWorld)
        c.setFromMatrixPosition(l.foot.matrixWorld)
        const long = (a.distanceTo(b) + b.distanceTo(c)) * 0.999
        const out = Math.hypot(l.goal.x - a.x, l.goal.z - a.z)
        sink = Math.max(sink, a.y - l.goal.y - Math.sqrt(Math.max(0, long * long - out * out)))
      }
      sunk += (Math.min(SINK, sink) - sunk) * (1 - Math.exp(-dt * 18))
      if (sunk > 5e-4) {
        // (Up, as the hips' own parent sees it.)
        hips.parent!.getWorldQuaternion(parent)
        hips.position.addScaledVector(at.set(0, 1, 0).applyQuaternion(parent.invert()), -sunk / size)
        hips.updateWorldMatrix(false, true)
      }
      for (const l of legs) {
        if (sunk <= 5e-4 && Math.abs(l.x) < 5e-4 && Math.abs(l.z) < 5e-4 && !l.lift) continue
        reach(l.thigh, l.shin, l.foot, l.goal, across)
      }
      laid = true
      known = true
    },
    held: () => [Math.hypot(legs[0].x, legs[0].z), Math.hypot(legs[1].x, legs[1].z)],
  }
}
