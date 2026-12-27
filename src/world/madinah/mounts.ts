import { insideTent } from './khemah'
import * as THREE from 'three'
import { HOUSE_OF_LEARNING, gradeAhead, groundHeight, insideHouse, insideMosque } from './layout'
import { v2Quiet, v2Raised } from './tapakV2'
import { CIRCLES, PEOPLE, ROUNDS } from './collide'
import { playerPosition } from './playerState'
import { bodyDepth, moveBody, TOUCH, type BodyPart, type Pose } from './badan'
import { kini } from '../kota/kini'
import { bank, calmly } from './luwes'

/*
 * Animals the traveller can ride (every camel, the caravan's laden ones too, and the two horses)
 * and the hitching posts.
 *
 * Riding: walk up and press E (or Naik). The camel kneels, the rider climbs on, it
 * stands; E again (Turun): it kneels, the rider steps off, it stands. The horse does
 * not kneel: the rider swings up, and it rears once on its hind legs before setting off. Get off within
 * reach of a post and it is tied there; anywhere else it is loose and wanders slowly
 * round the place it was left, and can be ridden again from there. Animals never go
 * into the mosque, a house or the house of learning: the rider must get off first.
 */

export type AnimalKind = 'unta' | 'kuda'

export interface AnimalSpec {
  model: string
  walk: number
  run: number
  /** Ground covered by one loop of Walk / Run (the SYNC line of tools/blender/haiwan/*_anim.py). */
  walkLoop: number
  runLoop: number
  /** Body seen from above, for collisions: a circle this far in front of and behind the middle. */
  radius: number
  reach: number
  /** The whole body from tail to nose (measured on the models), for walls. */
  parts: BodyPart[]
  /** Seconds to kneel all the way down (and to stand up again); 0: it never kneels. */
  kneelSeconds: number
}

/** Heads are carried over troughs, mats and hitching posts. */
const HEAD = 1.1

export const SPECS: Record<AnimalKind, AnimalSpec> = {
  unta: { model: '/models/haiwan/unta.glb', walk: 2.0, run: 7.0, walkLoop: 1.75, runLoop: 4, radius: 0.62, reach: 0.7, parts: [{ at: 0.7, r: 0.62 }, { at: 0, r: 0.62 }, { at: -0.7, r: 0.62 }, { at: 1.2, r: 0.36, above: HEAD }], kneelSeconds: 2.1 },
  kuda: { model: '/models/haiwan/kuda-putih.glb', walk: 2.0, run: 11.0, walkLoop: 1.8, runLoop: 5.2, radius: 0.5, reach: 0.62, parts: [{ at: 0.62, r: 0.5 }, { at: 0, r: 0.5 }, { at: -0.62, r: 0.5 }, { at: 1.42, r: 0.32, above: HEAD }, { at: -1.2, r: 0.3 }], kneelSeconds: 0 },
}

/** Barq, the owner's bay horse (tools/blender/haiwan/barq.py). */
export const BARQ = '/models/haiwan/barq.glb'

/** How far a model's stirrups swing forward under the rider's feet (radians). The white horse has Barq's body and saddle. */
const STIRRUP_SWING: Record<string, number> = { [BARQ]: 0.45, [SPECS.kuda.model]: 0.45 }

export const kneels = (a: { kind: AnimalKind }) => SPECS[a.kind].kneelSeconds > 0

export interface Post {
  x: number
  z: number
  /** The ground it stands on (0 on the plain). */
  y?: number
}

/**
 * Hitching posts: the caravan ground, outside both mosque gates, the market, the house of learning, the well.
 * tambat.ts adds one at every house and a pair at every other mosque.
 */
export const POSTS: Post[] = [
  { x: 5.5, z: 171 }, // the riding camel's post, beside the arrival point
  { x: -5.5, z: 171 }, // the horse's post, on the other side
  { x: -14, z: 166 }, // pack camels
  { x: 14, z: 164 },
  { x: -8, z: -64.5 }, // mosque, main (north) gate
  { x: 8, z: -64.5 },
  { x: -49.5, z: -42 }, // mosque, west gate
  { x: -7, z: 128 }, // market, both ends
  { x: 7, z: 62 },
  { x: -58.5, z: -31 }, // house of learning
  { x: 133, z: 12 }, // date garden well
  { x: -14.5, z: 176.5 }, // Barq's post, by the trough
]
export const POST_REACH = 4.2
const POST_RADIUS = 0.18

export interface AnimalView {
  root: THREE.Object3D
  mixer: THREE.AnimationMixer
  idle?: THREE.AnimationAction
  walk?: THREE.AnimationAction
  run?: THREE.AnimationAction
  kneel?: THREE.AnimationAction
  rear?: THREE.AnimationAction
  seat?: THREE.Object3D
  rein?: THREE.Object3D
  /** The stirrups' bones, and how far they are swung forward now (0..1). */
  stirrups?: THREE.Object3D[]
  swung?: number
}

export interface Animal {
  id: string
  kind: AnimalKind
  /** Its own model (same skeleton, clips and names as its kind's), when it has one. */
  model: string
  /** Carries the caravan's baskets and bundles (the saddle sits above them). */
  load: boolean
  /** Lies down again whenever it is tied to a post. */
  lies: boolean
  pos: THREE.Vector3
  heading: number
  speed: number
  /** 0 standing … 1 lying down (the Kneel clip), and where it is heading. */
  kneel: number
  kneelTarget: number
  /** Seconds into the Rear clip (the horse rearing as the rider mounts), or -1. */
  rear: number
  tiedTo: Post | null
  /** A loose animal wanders round this point. */
  home: THREE.Vector3
  wander: { mode: 'rest' | 'walk'; timer: number; target: THREE.Vector3 }
  phase: number
  /** How far its body tips with the slope (radians, nose up above zero). */
  tip: number
  /** Leaning into a turn (radians, to its left above zero), and the way it faced a frame ago. */
  bank?: number
  faced?: number
  /** Carries the rider now (or is kneeling for them). */
  busy: boolean
  view?: AnimalView
}

export function tied(id: string, kind: AnimalKind, post: Post, angle: number, { load = false, lies = false, model = SPECS[kind].model } = {}): Animal {
  // Stands a little way from its post, facing it (the halter rope runs from post to head).
  const pos = new THREE.Vector3(post.x + Math.sin(angle) * 2.3, post.y ?? 0, post.z + Math.cos(angle) * 2.3)
  return {
    id,
    kind,
    model,
    load,
    lies,
    pos,
    heading: angle + Math.PI,
    speed: 0,
    kneel: lies ? 1 : 0,
    kneelTarget: lies ? 1 : 0,
    rear: -1,
    tiedTo: post,
    home: pos.clone(),
    wander: { mode: 'rest', timer: 3, target: pos.clone() },
    phase: 0,
    tip: 0,
    busy: false,
  }
}

export const HERD: Animal[] = [
  tied('unta-tunggang', 'unta', POSTS[0], 1.25),
  tied('kuda-tunggang', 'kuda', POSTS[1], -1.25),
  // Barq: the owner's bay war horse. A second horse to ride, tied by the trough.
  tied('kuda-barq', 'kuda', POSTS[11], 0.5, { model: BARQ }),
  tied('unta-muatan-1', 'unta', POSTS[2], -1.1, { load: true }),
  tied('unta-muatan-2', 'unta', POSTS[2], -2.2, { load: true, lies: true }),
  tied('unta-muatan-3', 'unta', POSTS[3], 1.9, { load: true, lies: true }),
]

/** The animals and posts of Madinah, kept while the traveller is in another city. */
const MADINAH = { herd: [] as Animal[], posts: [] as Post[] }

/**
 * Another place, another herd: HERD and POSTS always hold those of the place the traveller is in.
 * Without a list: back to Madinah's own, as they were left.
 */
export function putHerd(there: { herd: Animal[]; posts: Post[] } | null) {
  if (there && !MADINAH.herd.length) {
    MADINAH.herd = [...HERD]
    MADINAH.posts = [...POSTS]
  }
  const { herd, posts } = there ?? (MADINAH.herd.length ? MADINAH : { herd: [...HERD], posts: [...POSTS] })
  HERD.splice(0, HERD.length, ...herd)
  POSTS.splice(0, POSTS.length, ...posts)
  if (!there) MADINAH.herd = []
  ride.phase = 'none'
  ride.animal = null
  ride.near = null
  ride.nearDist = Infinity
  for (const a of HERD) a.busy = false
  refreshCircles()
}

/** The ride now in progress, shared by the player (who drives it) and the herd. */
export type RidePhase = 'none' | 'approach' | 'climbOn' | 'rise' | 'riding' | 'stopping' | 'kneelOff' | 'climbOff'
export const ride = {
  phase: 'none' as RidePhase,
  tip: 0,
  animal: null as Animal | null,
  /** 0..1 through climbOn / climbOff. */
  t: 0,
  /** The animal within reach of the player on foot, and how far its edge is. */
  near: null as Animal | null,
  nearDist: Infinity,
  /** Between the rider's hands (for the reins), set by the player while riding. */
  hands: new THREE.Vector3(),
}

/** The nearest door within reach (set by Doors), so a door and an animal never both answer E. */
export const doorNear = { dist: Infinity }

/**
 * Bab 1's nearest person or thing to use (bab1/Bab1World.tsx), and whether the hands are full
 * (a traveller carrying water or a sack does not get on an animal).
 */
export const questNear = {
  bab1: Infinity,
  misi: Infinity,
  handsFull: false,
  get dist() {
    return Math.min(this.bab1, this.misi)
  },
}

/** The nearest shoe rack within reach (Player.tsx). */
export const rackNear = { dist: Infinity }

/** The mount, the door and Bab 1 all want E: only the nearest one gets it. */
export function mountWins() {
  return ride.phase !== 'none' || (ride.near !== null && ride.nearDist <= doorNear.dist && ride.nearDist <= questNear.dist && ride.nearDist <= rackNear.dist)
}

/** A person or thing of the story is nearer than any door and any animal (and the traveller is on foot). */
export function questWins(whose?: 'bab1' | 'misi') {
  if (whose && questNear[whose] > questNear.dist) return false
  return ride.phase === 'none' && questNear.dist < Infinity && questNear.dist < doorNear.dist && questNear.dist < rackNear.dist && !(ride.near !== null && ride.nearDist <= questNear.dist)
}

/** A shoe rack is nearer than any door, animal or Bab 1 target. */
export function rackWins() {
  return ride.phase === 'none' && rackNear.dist < Infinity && rackNear.dist < doorNear.dist && !mountWins() && !questWins()
}

/** Places no animal may enter: the mosque, every house, the house of learning. */
export function forbidden(x: number, z: number) {
  if (kini.kota) return kini.kota.indoors(x, z) || kini.kota.quiet(x, z)
  const L = HOUSE_OF_LEARNING
  if (insideMosque(x, z) || insideHouse(x, z) || (x > L.minX && x < L.maxX && z > L.minZ && z < L.maxZ)) return true
  if (insideTent(x, z)) return true
  // A V2 place: its plaza is open ground, but not the stairs and floors raised above it (a hill is ground),
  // nor inside the walls of Jannatul Baqi' (a calm place).
  return v2Raised(x, z) || v2Quiet(x, z)
}

/** Some part of the animal's body, nose to tail, would be somewhere forbidden. */
export function bodyForbidden(a: Animal, x: number, z: number, heading = a.heading) {
  const s = Math.sin(heading)
  const c = Math.cos(heading)
  return SPECS[a.kind].parts.some((b) => {
    const tip = b.at + Math.sign(b.at) * b.r * 0.6
    return forbidden(x + s * tip, z + c * tip)
  })
}

/** Would the whole animal fit here, clear of everything solid? */
export const bodyFits = (a: Animal, x: number, z: number, heading: number) =>
  !bodyForbidden(a, x, z, heading) && bodyDepth(SPECS[a.kind].parts, x, z, heading, a) < TOUCH

const pose: Pose = { x: 0, z: 0, heading: 0 }
const stands = { entered: false }

/**
 * Turn an animal to `heading` and move it `dist` forward (m) with its whole body, nose to tail:
 * it slides along walls, stalls and other animals and never goes through them.
 * Returns how far it really went, and whether it was kept out of a place no animal enters.
 */
export function moveAnimal(a: Animal, heading: number, dist: number) {
  pose.x = a.pos.x
  pose.z = a.pos.z
  pose.heading = a.heading
  stands.entered = false
  const wasIn = bodyForbidden(a, pose.x, pose.z)
  moveBody(SPECS[a.kind].parts, pose, heading, dist, a, (q) => {
    if (wasIn || !bodyForbidden(a, q.x, q.z, q.heading)) return true
    stands.entered = true
    return false
  })
  const went = Math.hypot(pose.x - a.pos.x, pose.z - a.pos.z)
  a.pos.x = pose.x
  a.pos.z = pose.z
  a.pos.y = groundHeight(pose.x, pose.z)
  a.heading = pose.heading
  return { went, entered: stands.entered }
}

export function nearestPost(x: number, z: number, max = POST_REACH): Post | null {
  let best: Post | null = null
  let bd = max
  for (const p of POSTS) {
    const d = Math.hypot(p.x - x, p.z - z)
    if (d < bd) {
      bd = d
      best = p
    }
  }
  return best
}

const post = (p: Post) => ({ x: p.x, z: p.z, r: POST_RADIUS, height: 1 })
ROUNDS.push(...POSTS.map(post))

export function addPosts(more: Post[]) {
  POSTS.push(...more)
  ROUNDS.push(...more.map(post))
}

/** Rebuild the moving round obstacles: two circles (front, back) per animal. */
export function refreshCircles() {
  const list: (typeof CIRCLES.list)[number][] = []
  for (const a of HERD) {
    const s = SPECS[a.kind]
    const fx = Math.sin(a.heading) * s.reach
    const fz = Math.cos(a.heading) * s.reach
    list.push({ x: a.pos.x + fx, z: a.pos.z + fz, r: s.radius, owner: a })
    list.push({ x: a.pos.x - fx, z: a.pos.z - fz, r: s.radius, owner: a })
  }
  for (const p of PEOPLE.list) if (Math.abs(p.x - playerPosition.x) < 40 && Math.abs(p.z - playerPosition.z) < 40) list.push(p)
  CIRCLES.list = list
}
refreshCircles()

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const ACROSS = new THREE.Vector3(1, 0, 0)
const stirrupTurn = new THREE.Quaternion()

/** Move the animal's model to its place and blend its clips (idle / walk / run, kneeling or rearing). */
export function poseAnimal(a: Animal, dt: number) {
  const v = a.view
  const s = SPECS[a.kind]
  if (a.kneel !== a.kneelTarget) {
    const step = dt / s.kneelSeconds
    a.kneel = a.kneelTarget > a.kneel ? Math.min(a.kneelTarget, a.kneel + step) : Math.max(a.kneelTarget, a.kneel - step)
  }
  if (a.rear >= 0) {
    a.rear += dt
    if (!v?.rear || a.rear >= v.rear.getClip().duration) a.rear = -1
  }
  if (!v) return
  v.root.position.copy(a.pos)
  // On a hill the body lies along the slope, fore feet and hind feet on the ground.
  const tip = Math.atan(gradeAhead(a.pos.x, a.pos.z, a.heading, 0.75))
  a.tip += (tip - a.tip) * (1 - Math.exp(-dt * 7))
  // Leaning into a turn, a horse more than a camel.
  const turned = Math.atan2(Math.sin(a.heading - (a.faced ?? a.heading)), Math.cos(a.heading - (a.faced ?? a.heading)))
  a.faced = a.heading
  const over = dt > 1e-4 && !calmly.on ? bank(a.speed, turned / dt, a.kind === 'kuda' ? 0.15 : 0.07) : 0
  a.bank = (a.bank ?? 0) + (over - (a.bank ?? 0)) * (1 - Math.exp(-dt * 4))
  v.root.rotation.set(-a.tip, a.heading, -a.bank, 'YXZ')
  if (a.rear >= 0 && v.rear) {
    // The Rear clip starts and ends in the standing pose, so it cuts in and out cleanly.
    v.rear.setEffectiveWeight(1)
    v.rear.time = a.rear
    v.idle?.setEffectiveWeight(0)
    v.walk?.setEffectiveWeight(0)
    v.run?.setEffectiveWeight(0)
  } else if (a.kneel > 0.0005 && v.kneel) {
    v.rear?.setEffectiveWeight(0)
    v.kneel.setEffectiveWeight(1)
    v.kneel.time = a.kneel * (v.kneel.getClip().duration - 1e-3)
    v.idle?.setEffectiveWeight(0)
    v.walk?.setEffectiveWeight(0)
    v.run?.setEffectiveWeight(0)
  } else {
    v.kneel?.setEffectiveWeight(0)
    v.rear?.setEffectiveWeight(0)
    // A slow animal takes shorter steps, not slower ones: the walk is only partly laid over the standing
    // pose, and its loop then covers that much less ground, so the feet neither drag nor slide.
    const short = 0.35 + 0.65 * smooth(0, 1.5, a.speed)
    const moving = Math.min(1, a.speed / 0.12) * short
    const running = smooth(s.walk + 0.4, s.run * 0.6, a.speed)
    const loop = s.walkLoop * short + (s.runLoop - s.walkLoop * short) * running
    a.phase = (a.phase + (a.speed * dt) / loop) % 1
    v.idle?.setEffectiveWeight(1 - moving)
    if (v.walk) {
      v.walk.setEffectiveWeight(moving * (1 - running))
      v.walk.time = a.phase * v.walk.getClip().duration
    }
    if (v.run) {
      v.run.setEffectiveWeight(moving * running)
      v.run.time = a.phase * v.run.getClip().duration
    }
  }
  v.mixer.update(dt)
  const swing = STIRRUP_SWING[a.model]
  if (swing && v.stirrups) {
    // The feet are in the stirrups from the moment the rider sits until they start to get off.
    const seated = ride.animal === a && (ride.phase === 'rise' || ride.phase === 'riding' || ride.phase === 'stopping' || (ride.phase === 'climbOn' && ride.t > 0.85))
    v.swung = (v.swung ?? 0) + ((seated ? 1 : 0) - (v.swung ?? 0)) * (1 - Math.exp(-dt * 9))
    stirrupTurn.setFromAxisAngle(ACROSS, swing * v.swung) // the spine bone's own x points to the right
    for (const s of v.stirrups) s.quaternion.premultiply(stirrupTurn)
  }
  v.root.updateMatrixWorld(true)
}

const WANDER_RADIUS = 11
const WANDER_SPEED = 0.85
const tmp = new THREE.Vector3()

/** A loose animal: rests a while, then ambles to a nearby spot, never far from where it was left. */
export function wander(a: Animal, dt: number) {
  const w = a.wander
  if (w.mode === 'rest') {
    a.speed += (0 - a.speed) * (1 - Math.exp(-dt * 3))
    w.timer -= dt
    if (w.timer <= 0) {
      for (let k = 0; k < 8; k++) {
        const ang = Math.random() * Math.PI * 2
        const r = 3 + Math.random() * (WANDER_RADIUS - 3)
        tmp.set(a.home.x + Math.sin(ang) * r, 0, a.home.z + Math.cos(ang) * r)
        if (bodyFits(a, tmp.x, tmp.z, ang)) {
          w.target.copy(tmp)
          w.mode = 'walk'
          w.timer = 25
          break
        }
      }
      if (w.mode === 'rest') w.timer = 2
    }
    return
  }
  const dx = w.target.x - a.pos.x
  const dz = w.target.z - a.pos.z
  const dist = Math.hypot(dx, dz)
  w.timer -= dt
  if (dist < 0.8 || w.timer <= 0) {
    w.mode = 'rest'
    w.timer = 4 + Math.random() * 6
    return
  }
  const goal = Math.atan2(dx, dz)
  let diff = goal - a.heading
  diff = Math.atan2(Math.sin(diff), Math.cos(diff))
  // Turn first, then walk on.
  const want = Math.abs(diff) > 0.9 ? 0.25 : WANDER_SPEED
  a.speed += (want - a.speed) * (1 - Math.exp(-dt * 2))
  const step = a.speed * dt
  const { went } = moveAnimal(a, a.heading + diff * (1 - Math.exp(-dt * 1.6)), step)
  // Blocked by something: give up this spot and rest.
  if (went < step * 0.3 && a.speed > 0.2) {
    w.mode = 'rest'
    w.timer = 2 + Math.random() * 3
  }
}
