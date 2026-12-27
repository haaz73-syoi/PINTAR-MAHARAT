import * as THREE from 'three'

/*
 * What makes a body move as if it had weight, laid over the clips (which know nothing of starting,
 * stopping or turning): speed that cannot jump, a turn that takes a moment, leaning into it, the head
 * looking first where one is about to go. Kept apart from Player.tsx so the numbers can be tested.
 */

const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v))
const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t))
  return k * k * (3 - 2 * k)
}

/** The most a traveller on foot can gain or lose in a second (m/s²): at a full run after half a second. */
const GAIN = 15
const LOSE = 24
/** Speed on foot, eased: quick to answer the stick, but never from standing to running in one step. */
export function footSpeed(speed: number, wanted: number, dt: number) {
  return speed + Math.max(-LOSE * dt, Math.min(GAIN * dt, (wanted - speed) * (1 - Math.exp(-dt * 8))))
}

/** Turning on foot: a small turn at once, right about in some 0.35 s. */
export function footTurn(diff: number, speed: number, dt: number) {
  return clamp(diff * (1 - Math.exp(-dt * 10)), (13 - Math.min(5, speed * 0.7)) * dt)
}

/** Nobody turns right about at full speed: slower while the way one faces is far from the way one wants. */
export const turnPace = (diff: number) => 1 - 0.65 * smooth((Math.abs(diff) - 0.7) / 1.5)

/**
 * How far the walking clip lies over the standing one. A slow step is a shorter step, not a slower long one,
 * and the ground covered by a loop shrinks with it, so the feet neither drag nor slide.
 */
export const stepsOver = (speed: number) => Math.min(1, speed / 0.12) * (0.4 + 0.6 * smooth(speed / 1.05))

/** Less motion was asked for (Tetapan, or the device): no leaning animals. Set by Mounts.tsx. */
export const calmly = { on: false }

/** Leaning into a turn (radians; + tips the top to the left, +x of the model): what the turn asks for, softened. */
export const bank = (speed: number, turning: number, most: number) => clamp(Math.atan((speed * turning) / 9.81) * 0.75, most)

interface Bone {
  bone: THREE.Object3D
  up: THREE.Vector3
  across: THREE.Vector3
  yaw: number
  nod: number
  before: THREE.Quaternion
}

export interface Luwes {
  /** Before the mixer moves on: the bones as the clip and the riding pose left them. */
  undo: () => void
  /** After the clip and any pose: turn the upper body (radians, + to the left) and tip the head (+ down). */
  apply: (yaw: number, nod: number) => void
}

/** The share of a look each part takes: the head most, the waist hardly. */
const SHARE: [string, number, number][] = [
  ['spine', 0.12, 0],
  ['chest', 0.2, 0],
  ['neck', 0.28, 0.4],
  ['head', 0.4, 0.6],
]

export function makeLuwes(model: THREE.Object3D): Luwes {
  model.updateMatrixWorld(true)
  const own = model.getWorldQuaternion(new THREE.Quaternion()).invert()
  const bones: Bone[] = SHARE.flatMap(([name, yaw, nod]) => {
    const bone = model.getObjectByName(name)
    if (!bone) return []
    // Up and across the body, as this bone sees them at rest.
    const rest = own.clone().multiply(bone.getWorldQuaternion(new THREE.Quaternion())).invert()
    return { bone, yaw, nod, up: new THREE.Vector3(0, 1, 0).applyQuaternion(rest), across: new THREE.Vector3(1, 0, 0).applyQuaternion(rest), before: new THREE.Quaternion() }
  })
  const q = new THREE.Quaternion()
  let laid = false
  return {
    undo() {
      if (laid) for (const b of bones) b.bone.quaternion.copy(b.before)
      laid = false
    },
    apply(yaw, nod) {
      if (Math.abs(yaw) < 1e-4 && Math.abs(nod) < 1e-4) return
      for (const b of bones) {
        b.before.copy(b.bone.quaternion)
        b.bone.quaternion.multiply(q.setFromAxisAngle(b.up, yaw * b.yaw))
        if (b.nod) b.bone.quaternion.multiply(q.setFromAxisAngle(b.across, nod * b.nod))
      }
      laid = true
    },
  }
}
