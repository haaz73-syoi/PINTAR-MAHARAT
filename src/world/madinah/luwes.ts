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

/** 0 at a walk, 1 at a run. */
const hurry = (speed: number) => smooth((speed - 2) / 3)

/**
 * Turning on foot. The turn itself gathers and fades (a critically damped spring), so the body never
 * snaps round: at a walk right about takes some 0.4 s, at a run a corner is a small arc.
 * `rate` is how fast one is turning already (rad/s). Returns what was turned now, and the new rate.
 */
export function footTurn(diff: number, rate: number, speed: number, dt: number): [turned: number, rate: number] {
  if (dt <= 0) return [0, rate]
  // Right about: once begun to one side, on that side, though the stick wavers across the middle.
  if (Math.abs(diff) > 2.7 && diff * rate < 0) diff += Math.sign(rate) * Math.PI * 2
  const fast = hurry(speed)
  const time = 0.075 + 0.045 * fast
  const most = 11 - 5.5 * fast
  const w = 2 / time
  const x = w * dt
  const fade = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const left = clamp(diff, most * time)
  const t = (rate - w * left) * dt
  let next = (rate - w * t) * fade
  let turned = left - (left - t) * fade
  // Never past the way one wants to go.
  if (diff > 0 ? turned > diff : turned < diff) {
    turned = diff
    next = 0
  }
  return [turned, next]
}

/** How far the way one goes may differ from the way one faces (radians): at a run hardly, or the feet drag sideways. */
export const sidestep = (speed: number) => 0.9 - 0.65 * hurry(speed)

/**
 * Which way to face (radians from the way one wants to go) when a wall has turned the step aside: along the
 * wall, as anyone would walk, not gliding sideways against it. Straight at a wall one keeps facing it.
 * `way` and `asked` are the step that was meant, mx and mz the step that was made.
 */
export function wallTurn(goal: number, way: number, asked: number, mx: number, mz: number) {
  const went = Math.hypot(mx, mz)
  if (asked < 1e-6 || went < 1e-6) return 0
  const made = Math.atan2(mx, mz)
  const bent = Math.abs(Math.atan2(Math.sin(made - way), Math.cos(made - way)))
  if (bent < 0.02) return 0
  const off = Math.atan2(Math.sin(made - goal), Math.cos(made - goal))
  return clamp(off, 1.2) * smooth((went / asked - 0.3) / 0.25)
}

/** The share of the wanted speed that the body really makes over the ground: walls and hills hold it back, and the legs with it. */
export const legsKeep = (asked: number, mx: number, mz: number) => (asked < 1e-6 ? 1 : Math.min(1, Math.hypot(mx, mz) / asked))

/** A corner is run at full speed; only turning back slows one down, and never to a standstill. */
export const turnPace = (diff: number) => 1 - 0.45 * smooth((Math.abs(diff) - 1.3) / 1.6)

/** Leaning into a turn on foot (radians, + to the left): a little, and only as the turn itself grows. */
export const inward = (speed: number, turning: number) => 0.085 * clamp((speed * turning) / 30, 1)

/*
 * Ground covered by one loop (two steps) of each clip: D in tools/blender/gerak/orang.py, in model units,
 * x the character's scale. The legs advance by distance walked, so the standing foot stays put on the ground.
 */
const WALK_LOOP = 1.5
const BRISK_LOOP = 1.9
const JOG_LOOP = 3
const RUN_LOOP = 4.2
/** The pace of the walk clip itself; from here up to BRISK_GAIT the legs change to the brisk walk, then to a jog, then to the run. */
export const STROLL = 1.3
const BRISK_GAIT = 1.8
const JOG_START = 2
const JOG_GAIT = 3.2
const RUN_START = 4
export const RUN = 6.3
/** Running, the robe hangs from the waist and only partly follows the legs: following them wholly it looks like trousers, and the body bent. */
const ROBE_RUN = 0.15

export interface Gait {
  walk: number
  brisk: number
  jog: number
  run: number
  /** Ground covered by one loop of this mixture (model units). */
  loop: number
  /** How far the robe follows the legs. */
  robe: number
}
/**
 * The mixture of clips at a speed on foot. Steps grow longer with the speed while their beat hardly changes:
 * legs that slow down in a corner look like a limp. `free`: 0 where nobody runs (houses, mosques).
 */
export function gaitAt(speed: number, free: number, out: Gait) {
  const running = smooth((speed - JOG_START) / (JOG_GAIT - JOG_START)) * free
  const fast = Math.max(0, Math.min(1, (speed - RUN_START) / (RUN - RUN_START)))
  const brisk = smooth((speed - STROLL) / (BRISK_GAIT - STROLL))
  out.walk = (1 - running) * (1 - brisk)
  out.brisk = (1 - running) * brisk
  out.jog = running * (1 - fast)
  out.run = running * fast
  out.loop = out.walk * WALK_LOOP + out.brisk * BRISK_LOOP + out.jog * JOG_LOOP + out.run * RUN_LOOP
  out.robe = running * ROBE_RUN
  return out
}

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
