import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import {
  HOUSE_ROOMS,
  UPPER_H,
  UPPER_SOLIDS,
  houseAt,
  inStairwell,
  insideHouse,
  insideMosque,
  stairHeight,
  gradeAhead,
  groundHeight,
  onSlope,
  slopePace,
  worldToHouse,
  zoneAt,
} from './layout'
import { kini } from '../kota/kini'
import { insideTent, tentRayHit } from './khemah'
import { moveOnFoot } from './badan'
import { collide, solids } from './collide'
import { insideMasjid, masjidRoofed } from './masjid'
import { lawanBual, rayBox, sudutBual, type Lawan, type Sudut } from './bual'
import { input } from './input'
import { HERD, SPECS, bodyForbidden, kneels, mountWins, moveAnimal, nearestPost, poseAnimal, rackNear, rackWins, ride, type Animal } from './mounts'
import { makeIdrisCarry } from './idrisCarry'
import { useBab1 } from './bab1/store'
import { inHand } from './bab1/plan'
import { makeRiderPose, type PoseName, type RiderPose } from './riderPose'
import { useWorld } from './worldStore'
import { HEAVY_RUN, live } from './bab1/live'
import { afterResting, afterRunning, outOfBreath } from './bab1/state'
import { v2Ledge, v2Mosque, v2RayHit } from './tapakV2'
import { useSession } from '../../app/session'
import { lessMotion } from '../../app/settings'
import { type Gait, footSpeed, footTurn, gaitAt, inward, legsKeep, makeLuwes, RUN, sidestep, stepsOver, STROLL, turnPace, wallTurn } from './luwes'
import { makePijak } from './pijak'
import type { HeroId } from '../../firebase/heroes'
import { CHARACTERS } from './characters'
import { addBareFeet } from './bareFeet'
import { addRobe } from './robe'
import { CHANGE_SECONDS, change, rackAt, shoesForbidden, useShoes } from './shoes'
import {
  arrival,
  cameraOverride,
  playerGait,
  playerHand,
  playerHeading,
  playerLevel,
  playerPosition,
  playerScale,
  teleport,
} from './playerState'

/*
 * The traveller (the character being played, see characters.ts),
 * walking through Madinah with a third-person camera that orbits on drag.
 */

const RADIUS = 0.35
/** Outdoors: a brisk walk, quicker than the townspeople's stroll (the owner, 24 Dec: "bagi laju sikit"). */
const WALK = 2.0
/*
 * Masjid Nabawi is about 90 x 78 m, so it gets a brisk walk (Shift for a faster one) but
 * never a run. The other mosques are walked at the usual pace, a little faster with Shift; the houses are small rooms with stairs, so they stay slow.
 */
const MOSQUE_WALK = 2.0
const MOSQUE_BRISK = 2.6
const HOUSE_WALK = 1.35
const CAMERA_FAR = 6.8
const CAMERA_NEAR = 4.2
const EYE = 1.35
/** Closest the camera comes (face close-up), and the height it then looks at (on Hamzah). */
const CAMERA_MIN = 0.85
const FACE = 1.45

function underRoof(x: number, z: number) {
  if (kini.kota) return kini.kota.roofed(x, z)
  if (insideMosque(x, z)) return masjidRoofed(x, z)
  if (insideTent(x, z)) return true
  return HOUSE_ROOMS.some((r) => Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.h / 2)
}

/**
 * Inside a house: the ceiling over a point on a floor (under the stairwell the ceiling is
 * the upper room's), and the lowest a camera may go upstairs (the floor, except over the
 * stairwell). Outside houses: no limits.
 */
function roomLimits(x: number, z: number, level: number): [number, number] {
  const h = houseAt(x, z)
  if (!h) return [-Infinity, Infinity]
  const upperCeil = h.H + UPPER_H - 0.3
  if (!h.upper) return [-Infinity, h.H - 0.3]
  const [lx, lz] = worldToHouse(h, x, z)
  const well = inStairwell(h, lx, lz)
  if (level === 1) return [well ? -Infinity : h.H + 0.3, upperCeil]
  return [-Infinity, well ? upperCeil : h.H - 0.3]
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * fill: how much the character lights itself (0..1). The sun often sits behind the
 * player, so without it the face is lost in shadow when the character turns to the camera.
 */
/** Step up or down onto a raised floor quickly but not in one jump (kerbs are a few cm). */
function stepTo(p: THREE.Vector3, y: number, dt: number) {
  p.y += (y - p.y) * (1 - Math.exp(-dt * 25))
}

/* ---------- Riding ---------- */

/** Within this distance of an animal's side the traveller can get on. */
const MOUNT_REACH = 1.5
/** The camera stands farther back while riding (the rider sits high). */
const RIDE_CAMERA = 1.3
/** Getting on, step by step (seconds): see MOUNT below. */
const CLIMB_ON = { kuda: 2.6, unta: 1.9 }
/** Getting off: the same steps backwards. */
const CLIMB_OFF = { kuda: 2.2, unta: 1.7 }
/** The traveller walks to the saddle's side first; past this many seconds (blocked) they climb from where they are. */
const APPROACH_GIVE_UP = 4
const UP = new THREE.Vector3(0, 1, 0)

/** Distance from a point to the edge of an animal's body (its front and back circles). */
function edgeDistance(a: Animal, x: number, z: number) {
  const s = SPECS[a.kind]
  const fx = Math.sin(a.heading) * s.reach
  const fz = Math.cos(a.heading) * s.reach
  return Math.min(Math.hypot(x - a.pos.x - fx, z - a.pos.z - fz), Math.hypot(x - a.pos.x + fx, z - a.pos.z + fz)) - s.radius
}

const spot = new THREE.Vector3()
const probe = new THREE.Vector3()

/**
 * Where a rider stands to get on or off: beside the saddle, clear of the body, on the given side
 * first (+1 the animal's left, -1 its right), or the other side if that one is blocked.
 * Returns the side used; the spot is left in `out` (on the ground).
 */
function saddleSide(a: Animal, first: 1 | -1, out: THREE.Vector3): 1 | -1 {
  const seat = a.view?.seat
  if (seat) seat.getWorldPosition(spot)
  else spot.copy(a.pos)
  const lx = Math.cos(a.heading)
  const lz = -Math.sin(a.heading)
  const off = SPECS[a.kind].radius + RADIUS + 0.12
  for (const side of [first, -first] as (1 | -1)[]) {
    out.set(spot.x + side * lx * off, 0, spot.z + side * lz * off)
    probe.copy(out)
    collide(probe, 0, RADIUS, a)
    if (probe.distanceTo(out) < 0.05 && !bodyForbidden(a, out.x, out.z)) {
      out.y = groundHeight(out.x, out.z)
      return side
    }
  }
  out.set(spot.x + first * lx * off, 0, spot.z + first * lz * off)
  out.y = groundHeight(out.x, out.z)
  return first
}

/** The heading that faces the saddle from a point beside it. */
function faceSaddle(a: Animal, x: number, z: number) {
  const seat = a.view?.seat
  if (seat) seat.getWorldPosition(spot)
  else spot.copy(a.pos)
  return Math.atan2(spot.x - x, spot.z - z)
}

function startRide(a: Animal, from: THREE.Vector3) {
  ride.animal = a
  ride.phase = 'approach'
  ride.t = 0
  ride.near = null
  a.busy = true
  a.tiedTo = null // untied to ride
  a.speed = 0
  // The camel kneels while the traveller walks round to its side.
  a.kneelTarget = kneels(a) ? 1 : 0
  // Riders get on from the animal's left, as is the custom, unless the traveller is well round
  // on its right (or the left is blocked).
  const lx = Math.cos(a.heading)
  const lz = -Math.sin(a.heading)
  const across = (from.x - a.pos.x) * lx + (from.z - a.pos.z) * lz
  climb.side = saddleSide(a, across < -0.6 ? -1 : 1, climb.to)
}

const easeInOut = (t: number) => t * t * (3 - 2 * t)
const climb = {
  pos: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  to: new THREE.Vector3(),
  toQ: new THREE.Quaternion(),
  /** +1: the animal's left (left foot in the stirrup); -1: its right (the poses mirrored). */
  side: 1 as 1 | -1,
}
/** Standing in the stirrup: legs straight, so the hips are a little above the saddle. */
const STIRRUP_LIFT = 0.15

/*
 * Getting on, as a rider does it. Each key gives where the feet stand, the pose, and how far the
 * body has turned from facing the saddle to facing the animal's head:
 *   ground: beside the animal, facing the saddle;  step: a little closer;
 *   stirrup: standing up in the stirrup against its flank (the camel kneels: beside its saddle);
 *   over: half way over its back;  seat: in the saddle.
 * Getting off plays the same keys backwards.
 */
type Spot = 'ground' | 'step' | 'stirrup' | 'over' | 'seat'
interface MountKey {
  at: number
  spot: Spot
  pose: PoseName | null
  turn: number
}
const MOUNT: Record<'kuda' | 'unta', MountKey[]> = {
  kuda: [
    { at: 0, spot: 'ground', pose: null, turn: 0 },
    // The left foot up into the stirrup, hands on the saddle…
    { at: 0.2, spot: 'step', pose: 'stirrup', turn: 0 },
    { at: 0.3, spot: 'step', pose: 'stirrup', turn: 0 },
    // …pushing up to stand in it…
    { at: 0.55, spot: 'stirrup', pose: 'stand', turn: 0.08 },
    // …the right leg swung over its back…
    { at: 0.74, spot: 'over', pose: 'swing', turn: 0.5 },
    // …and down into the saddle.
    { at: 0.92, spot: 'seat', pose: 'sit', turn: 1 },
    { at: 1, spot: 'seat', pose: 'sit', turn: 1 },
  ],
  // The kneeling camel's saddle is low: hands on it, a leg over, and sit.
  unta: [
    { at: 0, spot: 'ground', pose: null, turn: 0 },
    { at: 0.25, spot: 'stirrup', pose: 'stand', turn: 0 },
    { at: 0.58, spot: 'over', pose: 'swing', turn: 0.45 },
    { at: 0.88, spot: 'seat', pose: 'sit', turn: 1 },
    { at: 1, spot: 'seat', pose: 'sit', turn: 1 },
  ],
}

/** Tests only: holds getting on/off at one moment (0..1) so each step can be looked at. */
const hold = { t: null as number | null }

/** The pose the rider takes this frame: a blend from one pose to the next. */
const GAITS = ['walk', 'brisk', 'jog', 'run'] as const
/** The mixture of steps this frame (gaitAt). */
const legs: Gait = { walk: 0, brisk: 0, jog: 0, run: 0, loop: 1, robe: 0 }
const mix = { a: null as PoseName | null, b: null as PoseName | null, t: 0, mirror: false }
const keyFrom = new THREE.Vector3()
const keyTo = new THREE.Vector3()

/** Where the feet stand at one of the spots (needs seatFrame first). */
function spotAt(a: Animal, which: Spot, ground: THREE.Vector3, out: THREE.Vector3) {
  const camel = a.kind === 'unta'
  const stirrup = (o: THREE.Vector3) => {
    o.lerpVectors(ground, seatPos, camel ? 0.3 : 0.5)
    o.y = camel ? ground.y : seatPos.y + STIRRUP_LIFT
    return o
  }
  switch (which) {
    case 'ground':
      return out.copy(ground)
    case 'step':
      return out.lerpVectors(ground, seatPos, 0.1).setY(ground.y)
    case 'stirrup':
      return stirrup(out)
    case 'over': {
      stirrup(out).lerp(seatPos, 0.5)
      out.y = Math.max(out.y, seatPos.y) + 0.1
      return out
    }
    case 'seat':
      return out.copy(seatPos)
  }
}

/**
 * Places the rider at time t (0..1) of getting on (or, with back, of getting off) and sets the
 * pose blend. ground and groundQ: where they stand beside the animal, facing its saddle.
 */
function mountAt(a: Animal, t: number, back: boolean, ground: THREE.Vector3, groundQ: THREE.Quaternion, g: THREE.Group) {
  const keys = MOUNT[a.kind]
  const at = back ? 1 - t : t
  let i = 0
  while (i < keys.length - 2 && keys[i + 1].at <= at) i++
  const k0 = keys[i]
  const k1 = keys[i + 1]
  const f = easeInOut(Math.min(1, Math.max(0, (at - k0.at) / Math.max(1e-6, k1.at - k0.at))))
  spotAt(a, k0.spot, ground, keyFrom)
  spotAt(a, k1.spot, ground, keyTo)
  g.position.lerpVectors(keyFrom, keyTo, f)
  g.quaternion.slerpQuaternions(groundQ, seatQ, k0.turn + (k1.turn - k0.turn) * f)
  mix.a = k0.pose
  mix.b = k1.pose
  mix.t = f
  mix.mirror = climb.side < 0
}
const seatPos = new THREE.Vector3()
const seatQ = new THREE.Quaternion()
const hipsOffset = new THREE.Vector3()

/** Where the rider's feet origin goes so that the hips sit on the saddle, and how it is turned. */
function seatFrame(a: Animal, hips: THREE.Vector3) {
  const seat = a.view?.seat
  if (seat) {
    seat.getWorldPosition(seatPos)
    seat.getWorldQuaternion(seatQ)
  } else {
    seatPos.copy(a.pos).setY(a.pos.y + 2.2)
    seatQ.setFromAxisAngle(UP, a.heading)
  }
  hipsOffset.copy(hips).multiplyScalar(playerScale.value).applyQuaternion(seatQ)
  seatPos.sub(hipsOffset)
}

/** Where the rider looks: the way the stick points, before the animal has turned there. */
const rideLook = { yaw: 0 }
const saddle = new THREE.Vector3()

/**
 * A rider is not a sack: the hips go with the saddle, the back stays near upright over them, leans
 * forward in a gallop and gives a little with every stride.
 */
function giveWay(a: Animal, rider: RiderPose, dt: number) {
  const { give } = rider
  if (lessMotion()) {
    give.lean = give.side = 0
    return
  }
  const run = smooth(SPECS[a.kind].walk + 0.4, SPECS[a.kind].run * 0.6, a.speed)
  const walk = smooth(0.1, 1.2, a.speed) * (1 - run)
  const down = -Math.asin(Math.max(-1, Math.min(1, saddle.set(0, 0, 1).applyQuaternion(seatQ).y)))
  const over = Math.asin(Math.max(-1, Math.min(1, saddle.set(1, 0, 0).applyQuaternion(seatQ).y)))
  const beat = Math.PI * 2 * a.phase
  const horse = a.kind === 'kuda'
  const want = (horse ? 0.36 : 0.16) * run + (horse ? 0.05 * Math.sin(beat - 2) : 0.06 * Math.sin(2 * beat)) * run + (horse ? 0.02 : 0.04) * Math.sin(2 * beat - 0.8) * walk
  give.lean += (want - down * 0.75 - give.lean) * (1 - Math.exp(-dt * 11))
  give.side += (over * 0.6 - give.side) * (1 - Math.exp(-dt * 9))
}

/** Riding: the stick and Shift drive the animal; it turns gently and never enters a building. */
function drive(a: Animal, dt: number) {
  const spec = SPECS[a.kind]
  const fx = -Math.sin(input.yaw)
  const fz = -Math.cos(input.yaw)
  const dirX = fx * input.moveY - fz * input.moveX
  const dirZ = fz * input.moveY + fx * input.moveX
  const amount = Math.min(1, Math.hypot(dirX, dirZ))
  const top = input.run ? spec.run : spec.walk
  let heading = a.heading
  const before = a.speed
  rideLook.yaw = 0
  if (amount > 0.05) {
    let diff = Math.atan2(dirX, dirZ) - a.heading
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    heading += diff * (1 - Math.exp(-dt * 2.6))
    // A heavy animal slows down to turn round.
    const turning = Math.min(1, Math.abs(diff) / 1.6)
    a.speed += (amount * top * (1 - 0.7 * turning) - a.speed) * (1 - Math.exp(-dt * 2.2))
    rideLook.yaw = Math.max(-0.8, Math.min(0.8, diff * 0.8))
  } else a.speed += (0 - a.speed) * (1 - Math.exp(-dt * 2.6))
  // So much weight gathers speed over a few strides, and does not stop dead either.
  const [gain, lose] = a.kind === 'kuda' ? [7.5, 12] : [4.5, 8]
  a.speed = before + Math.max(-lose * dt, Math.min(gain * dt, a.speed - before))
  const pace = slopePace(gradeAhead(a.pos.x, a.pos.z, a.heading)) * dt
  const step = a.speed * pace
  const { went, entered } = moveAnimal(a, heading, step)
  // Held back by a wall: its legs only go as fast as it really moves.
  if (went < step * 0.95) a.speed += (Math.min(a.speed, a.speed * (went / Math.max(step, 1e-4)) + 0.05) - a.speed) * (1 - Math.exp(-dt * 12))
  // At a door or gate no animal goes through: the rider is told to get off first.
  if (entered) useWorld.getState().flashNotice('mustDismount', a.kind)
}

/** One frame of getting on, riding or getting off. Returns the rider's pose blend. */
function rideStep(dt: number, s: { pos: THREE.Vector3; heading: number; level: number; speed: number }, g: THREE.Group, rider: RiderPose) {
  mix.a = null
  mix.b = null
  mix.t = 0
  const a = ride.animal
  if (!a) {
    ride.phase = 'none'
    return mix
  }
  s.level = 0
  s.speed = 0
  // E only means "get off" while riding; presses during the kneeling are dropped.
  if (ride.phase !== 'riding') input.interact = false
  switch (ride.phase) {
    case 'approach': {
      // Walk round to the saddle's side (the camel kneels meanwhile), then turn to face it.
      ride.t += dt
      poseAnimal(a, dt)
      const dx = climb.to.x - s.pos.x
      const dz = climb.to.z - s.pos.z
      const d = Math.hypot(dx, dz)
      let goal: number
      const there = d < 0.06 || ride.t > APPROACH_GIVE_UP
      if (!there) {
        goal = Math.atan2(dx, dz)
        s.speed = Math.min(STROLL, d * 3 + 0.4)
        const step = Math.min(d, s.speed * dt)
        moveOnFoot(s.pos, 0, RADIUS, (dx / d) * step, (dz / d) * step)
        stepTo(s.pos, groundHeight(s.pos.x, s.pos.z), dt)
      } else goal = faceSaddle(a, s.pos.x, s.pos.z)
      let diff = goal - s.heading
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      s.heading += diff * (1 - Math.exp(-dt * 8))
      g.position.copy(s.pos)
      g.rotation.set(0, s.heading, 0)
      if (there && Math.abs(diff) < 0.12 && (!kneels(a) || a.kneel >= 1)) {
        ride.phase = 'climbOn'
        ride.t = 0
        climb.pos.copy(s.pos)
        climb.q.setFromAxisAngle(UP, s.heading)
      }
      return mix
    }
    case 'climbOn': {
      ride.t = hold.t ?? Math.min(1, ride.t + dt / CLIMB_ON[a.kind])
      poseAnimal(a, dt)
      seatFrame(a, rider.hips)
      mountAt(a, ride.t, false, climb.pos, climb.q, g)
      s.pos.copy(g.position)
      if (ride.t >= 1) {
        ride.phase = 'rise'
        // The camel stands up; the horse rears once.
        if (kneels(a)) a.kneelTarget = 0
        else a.rear = 0
      }
      return mix
    }
    case 'rise':
    case 'riding':
    case 'stopping': {
      if (ride.phase === 'riding') {
        if (input.interact) {
          input.interact = false
          ride.phase = 'stopping'
        } else drive(a, dt)
      }
      if (ride.phase === 'stopping') {
        a.speed += (0 - a.speed) * (1 - Math.exp(-dt * 3.5))
        moveAnimal(a, a.heading, a.speed * dt)
        if (a.speed < 0.1) {
          a.speed = 0
          a.kneelTarget = kneels(a) ? 1 : 0
          ride.phase = 'kneelOff'
        }
      }
      poseAnimal(a, dt)
      if (ride.phase === 'rise' && a.kneel <= 0 && a.rear < 0) ride.phase = 'riding'
      seatFrame(a, rider.hips)
      giveWay(a, rider, dt)
      g.position.copy(seatPos)
      g.quaternion.copy(seatQ)
      s.pos.copy(seatPos)
      s.heading = a.heading
      mix.b = 'sit'
      mix.t = 1
      return mix
    }
    case 'kneelOff': {
      poseAnimal(a, dt)
      seatFrame(a, rider.hips)
      rideLook.yaw = 0
      giveWay(a, rider, dt)
      g.position.copy(seatPos)
      g.quaternion.copy(seatQ)
      s.pos.copy(seatPos)
      if (a.kneel >= 1 || !kneels(a)) {
        ride.phase = 'climbOff'
        ride.t = 0
        // Step off on the animal's left (+x of its model), or its right if that side is blocked,
        // ending beside the saddle and facing it.
        climb.side = saddleSide(a, 1, climb.to)
        climb.toQ.setFromAxisAngle(UP, faceSaddle(a, climb.to.x, climb.to.z))
      }
      mix.b = 'sit'
      mix.t = 1
      return mix
    }
    case 'climbOff': {
      ride.t = hold.t ?? Math.min(1, ride.t + dt / CLIMB_OFF[a.kind])
      poseAnimal(a, dt)
      seatFrame(a, rider.hips)
      mountAt(a, ride.t, true, climb.to, climb.toQ, g)
      s.pos.copy(g.position)
      if (ride.t >= 1) {
        s.pos.copy(climb.to)
        s.heading = new THREE.Euler().setFromQuaternion(climb.toQ, 'YXZ').y
        ride.phase = 'none'
        ride.animal = null
        a.busy = false
        a.speed = 0
        // Tied if a post is within reach, else it is left loose and wanders round here.
        const post = nearestPost(a.pos.x, a.pos.z)
        a.tiedTo = post
        // A camel of the resting caravan stays lying at its post.
        a.kneelTarget = a.lies && post ? 1 : 0
        a.home.copy(a.pos)
        a.wander.mode = 'rest'
        a.wander.timer = 5
        useWorld.getState().flashNotice(post ? 'tied' : 'loose', a.kind)
      }
      return mix
    }
    default:
      return mix
  }
}

/** Test builds only: the same build without the held feet, to compare (tools/gerak/jejak.cjs). */
const TANPA_PIJAK = import.meta.env.VITE_USE_EMULATORS === '1' && new URLSearchParams(window.location.search).has('tanpa-pijak')
/** Test builds: ?watak=idris plays as Idris without an account, so all four can be measured. */
const TRY_HERO = import.meta.env.VITE_USE_EMULATORS === '1' ? (new URLSearchParams(window.location.search).get('watak') as HeroId | null) : null

export function Player({ fill = 0.3 }: { fill?: number }) {
  const mine = useSession((s) => s.heroes?.[0]?.id ?? 'hamzah')
  const hero = TRY_HERO && TRY_HERO in CHARACTERS ? TRY_HERO : mine
  const { url, scale, feet } = CHARACTERS[hero]
  const gltf = useGLTF(url)
  // Without bare feet of its own (Asiah), the body's file stands in and nothing is swapped.
  const feetGltf = useGLTF(feet?.url ?? url)
  useLayoutEffect(() => {
    playerScale.value = scale
  }, [scale])
  const root = useRef<THREE.Group>(null)
  // Our own copy of the model, so shadows and animation never touch the cached original.
  const { model, setBare, setRobe } = useMemo(() => {
    const scene = cloneSkinned(gltf.scene)
    // Never far from the camera: always drawn in full (jauh.tsx).
    scene.userData.penuh = true
    const setBare = feet ? addBareFeet(scene, feetGltf.scene, feet.cut) : null
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      // Casts a shadow on the ground, but its own cap never shades its face.
      mesh.castShadow = true
      mesh.receiveShadow = false
      const m = (mesh.material as THREE.MeshStandardMaterial).clone()
      // The fill light takes the cloth's own colour: from its picture, or from the paint where there is none (trousers, cuffs).
      m.emissive = m.map ? new THREE.Color('#ffffff') : m.color.clone()
      m.emissiveMap = m.map
      m.userData.fill = true
      mesh.material = m
    })
    return { model: scene, setBare, setRobe: addRobe(scene) }
  }, [gltf, feetGltf, feet])
  const rig = useRef<{
    mixer: THREE.AnimationMixer
    idle?: THREE.AnimationAction
    walk?: THREE.AnimationAction
    brisk?: THREE.AnimationAction
    jog?: THREE.AnimationAction
    run?: THREE.AnimationAction
    phase: number
    moving: number
  } | null>(null)
  const carry = useMemo(() => hero === 'idris' ? makeIdrisCarry(model) : null, [model, hero])
  const held = useBab1((s) => hero === 'idris' && inHand(s.state) !== null)
  const rider = useMemo(() => makeRiderPose(model), [model])
  const luwes = useMemo(() => makeLuwes(model), [model])
  const pijak = useMemo(() => makePijak(model), [model])
  const setZone = useWorld((s) => s.setZone)
  const setMount = useWorld((s) => s.setMount)

  const stateRef = useRef({
    pos: new THREE.Vector3(arrival().x, 0, arrival().z),
    level: 0,
    heading: arrival().heading,
    speed: 0,
    lean: 0,
    /** Turned aside by a wall (radians), and the share of the wanted speed that is really made. */
    hug: 0,
    share: 1,
    /** Leaning into a turn, how fast one turns (rad/s), gains speed (m/s²), and where one looks (radians, + left). */
    bank: 0,
    turning: 0,
    push: 0,
    look: 0,
    gait: 1, // 1 = may run, 0 = walking legs only (eased)
    camDist: CAMERA_FAR,
    target: new THREE.Vector3(),
    camPos: new THREE.Vector3(),
    ray: new THREE.Vector3(),
    fill: -1,
    leftBarefoot: false,
    /** Whom one talks to, the camera's place beside the two, and how far it has gone there (0..1). */
    lawan: null as Lawan | null,
    sudut: null as Sudut | null,
    sisi: 0,
  })

  // Every visit starts at the city gate, with shoes on.
  useEffect(() => {
    useShoes.setState({ storedIn: null, prompt: null, notice: null })
    change.rack = null
    return () => {
      rackNear.dist = Infinity
    }
  }, [])

  useEffect(() => {
    // The loader drops the dot from bone names (hand.R → handR).
    playerHand.bone = model.getObjectByName('handR') ?? model.getObjectByName('hand.R') ?? null
    const mixer = new THREE.AnimationMixer(model)
    const clip = (name: string) => gltf.animations.find((a) => a.name === name)
    const act = (name: string) => {
      const c = clip(name)
      return c && mixer.clipAction(c)
    }
    const idle = act('Idle')
    const steps = { walk: act('Walk'), brisk: act('Brisk'), jog: act('Jog'), run: act('Run') }
    // All of them always play; their weights follow the speed. The walks and the runs share one
    // step phase (set by hand each frame), so blending them never crosses the legs.
    idle?.play()
    for (const a of Object.values(steps)) {
      a?.play()
      if (a) a.timeScale = 0
      a?.setEffectiveWeight(0)
    }
    rig.current = { mixer, idle, ...steps, phase: 0.3, moving: 0 }
    // The camera looks the way the traveller faces.
    input.yaw = (arrival().heading + Math.PI) % (Math.PI * 2)
    input.pitch = 0.32
    // Test builds only: jump to a spot for screenshots.
    if (import.meta.env.VITE_USE_EMULATORS === '1') {
      ;(window as unknown as { __rawiTeleport?: (x: number, z: number, yaw?: number, pitch?: number, heading?: number, level?: number) => void }).__rawiTeleport = (
        x,
        z,
        yaw = 0,
        pitch = 0.32,
        heading,
        level = 0,
      ) => {
        stateRef.current.level = level
        stateRef.current.pos.set(x, level ? (houseAt(x, z)?.H ?? 0) : groundHeight(x, z), z)
        stateRef.current.heading = heading ?? yaw + Math.PI
        // While riding, the animal goes along (the rider follows its saddle).
        if (ride.animal && ride.phase !== 'none') {
          ride.animal.pos.set(x, 0, z)
          ride.animal.heading = heading ?? yaw + Math.PI
          // Never left standing in a wall.
          moveAnimal(ride.animal, ride.animal.heading, 0)
        }
        input.yaw = yaw
        input.pitch = pitch
      }
      ;(window as unknown as { __rawiInput?: () => typeof input }).__rawiInput = () => input
      ;(window as unknown as { __rawiPos?: () => number[] }).__rawiPos = () => [stateRef.current.pos.x, stateRef.current.pos.z, stateRef.current.pos.y, stateRef.current.level, stateRef.current.speed]
      ;(window as unknown as { __rawiRide?: () => object }).__rawiRide = () => ({
        phase: ride.phase,
        t: ride.t,
        near: ride.near?.id ?? null,
        herd: HERD.map((a) => ({ id: a.id, x: a.pos.x, z: a.pos.z, heading: a.heading, speed: a.speed, kneel: a.kneel, tied: !!a.tiedTo, busy: a.busy })),
      })
      ;(window as unknown as { __rawiHerd?: typeof HERD }).__rawiHerd = HERD
      // For tools/uji/imbas-pepejal.cjs: how far a circle at a point is pushed by the solid things, and the floor there.
      ;(window as unknown as { __rawiSolid?: object }).__rawiSolid = {
        push: (x: number, z: number, level: number, r: number) => {
          const p = new THREE.Vector3(x, groundHeight(x, z), z)
          collide(p, level, r)
          return Math.hypot(p.x - x, p.z - z)
        },
        floor: (x: number, z: number) => groundHeight(x, z),
      }
      ;(window as unknown as { __rawiRideHold?: (t: number | null) => void }).__rawiRideHold = (t) => {
        hold.t = t
      }
    }
    return () => {
      mixer.stopAllAction()
      rig.current = null
    }
  }, [model, gltf])

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const s = stateRef.current
    const r = rig.current
    if (s.fill !== fill && root.current) {
      s.fill = fill
      root.current.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
        if (m?.userData?.fill) m.emissiveIntensity = fill
      })
    }
    const g = root.current
    if (teleport.to && ride.phase === 'none') {
      s.pos.set(teleport.to.x, groundHeight(teleport.to.x, teleport.to.z), teleport.to.z)
      s.level = 0
      s.heading = teleport.to.heading
      input.yaw = teleport.to.heading + Math.PI
      teleport.to = null
    }
    let pose = mix
    mix.a = null
    mix.b = null
    if (ride.phase === 'none') {
      const inNabawi = insideMosque(s.pos.x, s.pos.z)
      const inMosque = inNabawi || v2Mosque(s.pos.x, s.pos.z)
      const inHouse = !inMosque && insideHouse(s.pos.x, s.pos.z)

      const prevX = s.pos.x
      const prevZ = s.pos.z
      // Move relative to where the camera looks.
      const fx = -Math.sin(input.yaw)
      const fz = -Math.cos(input.yaw)
      const dirX = fx * input.moveY - fz * input.moveX
      const dirZ = fz * input.moveY + fx * input.moveX
      // Standing still while the shoes come off or go on.
      const amount = change.rack ? 0 : Math.min(1, Math.hypot(dirX, dirZ))
      live.tired = outOfBreath(live.tired, live.energy)
      const top = inHouse
        ? HOUSE_WALK
        : inMosque
          ? inNabawi
            ? input.run
              ? MOSQUE_BRISK
              : MOSQUE_WALK
            : input.run
              ? MOSQUE_WALK
              : WALK
          : input.run && !(live.active && live.tired)
            ? RUN * (live.heavy ? HEAVY_RUN : 1)
            : WALK
      // Trying to run with no energy left: Bab 1 explains why (see watchEnergy).
      if (live.active && input.run && amount > 0.05 && !inHouse && !inMosque && live.tired) live.tiredAt = performance.now()
      s.gait += ((inMosque || inHouse ? 0 : 1) - s.gait) * (1 - Math.exp(-dt * 6))
      const goal = Math.atan2(dirX, dirZ)
      let diff = amount > 0.05 ? goal - s.heading : 0
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      // Ease speed in and out (no abrupt starts or stops), and slow down to turn right round.
      const was = s.speed
      s.speed = footSpeed(s.speed, amount * top * turnPace(diff), dt)
      // Bab 1: running outdoors uses energy; at zero the traveller still walks. Walking or
      // standing slowly wins it back, up to the bench's level.
      if (live.active) {
        if (!inMosque && !inHouse && top > WALK && s.speed > WALK + 0.3) live.energy = afterRunning(live.energy, dt)
        else live.energy = afterResting(live.energy, dt)
      }
      if (amount > 0.05) {
        // Along a wall one faces the way it leads (s.hug), though the stick still points into it.
        const face = Math.atan2(Math.sin(diff + s.hug), Math.cos(diff + s.hug))
        const [turned, rate] = footTurn(face, s.turning, s.speed, dt)
        s.heading += turned
        s.turning = rate
        // One steps the way one faces, or nearly so: turning right about goes round a small arc, not backwards.
        const left = diff - turned
        const most = sidestep(s.speed)
        const way = s.heading + Math.max(-most, Math.min(most, left))
        const pace = s.speed * slopePace(gradeAhead(s.pos.x, s.pos.z, way)) * dt
        moveOnFoot(s.pos, s.level, RADIUS, Math.sin(way) * pace, Math.cos(way) * pace)
        s.hug += (wallTurn(goal, way, pace, s.pos.x - prevX, s.pos.z - prevZ) - s.hug) * (1 - Math.exp(-dt * 8))
      } else if (s.speed > 0.02) {
        const pace = s.speed * slopePace(gradeAhead(s.pos.x, s.pos.z, s.heading)) * dt
        moveOnFoot(s.pos, s.level, RADIUS, Math.sin(s.heading) * pace, Math.cos(s.heading) * pace)
      } else collide(s.pos, s.level, RADIUS)
      if (amount <= 0.05) {
        s.hug = 0
        // Talking: one turns to the other.
        const ke = s.lawan && s.speed < 0.05 ? Math.atan2(s.lawan.x - s.pos.x, s.lawan.z - s.pos.z) - s.heading : 0
        const beza = Math.atan2(Math.sin(ke), Math.cos(ke))
        if (Math.abs(beza) > 0.12) {
          const [turned, rate] = footTurn(beza, s.turning, 0, dt * 0.5)
          s.heading += turned
          s.turning = rate
        } else s.turning *= Math.exp(-dt * 9)
      }
      s.look += (Math.max(-0.45, Math.min(0.45, diff * 0.6)) - s.look) * (1 - Math.exp(-dt * 9))
      s.push += ((s.speed - was) / Math.max(dt, 1e-3) - s.push) * (1 - Math.exp(-dt * 10))
      // Held by a wall: the legs go only as fast as the feet really move.
      const went = Math.hypot(s.pos.x - prevX, s.pos.z - prevZ)
      if (s.speed < 0.05) s.share = 1
      else s.share += (legsKeep(s.speed * dt, s.pos.x - prevX, s.pos.z - prevZ) - s.share) * (1 - Math.exp(-dt * 14))
      if (went < s.speed * dt * 0.5 && !onSlope(s.pos.x, s.pos.z)) s.speed += (went / Math.max(dt, 1e-3) - s.speed) * (1 - Math.exp(-dt * 14))
      const shoes = useShoes.getState()
      // Nobody walks into Masjid Nabawi with shoes on (someone already inside is not held there).
      if (shoes.storedIn === null && shoesForbidden(s.pos.x, s.pos.z) && !shoesForbidden(prevX, prevZ)) {
        s.pos.x = prevX
        s.pos.z = prevZ
        s.speed = 0
        shoes.flash('takeOff')
      }
      // Walking off barefoot: a reminder of where the shoes are, once each time.
      if (shoes.storedIn === null || insideMasjid(s.pos.x, s.pos.z, 3)) s.leftBarefoot = false
      else if (!s.leftBarefoot && !insideMasjid(s.pos.x, s.pos.z, 9)) {
        s.leftBarefoot = true
        shoes.flash('left')
      }
      // A V2 place's raised floor is reached by its stairs; its edge is a wall (more than a step).
      if (s.level === 0 && v2Ledge(s.pos.x, s.pos.z, s.pos.y)) {
        if (!v2Ledge(s.pos.x, prevZ, s.pos.y)) s.pos.z = prevZ
        else if (!v2Ledge(prevX, s.pos.z, s.pos.y)) s.pos.x = prevX
        else s.pos.set(prevX, s.pos.y, prevZ)
      }
      // Up and down: on a stair the floor follows the steps; past its middle the player is upstairs.
      const home = houseAt(s.pos.x, s.pos.z)
      if (home?.stair) {
        const [lx, lz] = worldToHouse(home, s.pos.x, s.pos.z)
        const sy = stairHeight(home, lx, lz)
        if (sy !== null) {
          s.pos.y = sy
          s.level = sy > home.H / 2 ? 1 : 0
        } else if (s.level) s.pos.y = home.H
        else stepTo(s.pos, groundHeight(s.pos.x, s.pos.z, s.pos.y), dt)
      } else {
        s.level = 0
        stepTo(s.pos, groundHeight(s.pos.x, s.pos.z, s.pos.y), dt)
      }

      // An animal within reach, standing or lying: E (or Naik) gets on, unless a door is nearer.
      ride.near = null
      ride.nearDist = Infinity
      // Hands full (a water skin, a sack) is fine: the load rides along in the hand.
      if (s.level === 0) {
        for (const a of HERD) {
          if (a.busy || a.kneel !== a.kneelTarget) continue
          const d = edgeDistance(a, s.pos.x, s.pos.z)
          if (d < MOUNT_REACH && d < ride.nearDist) {
            ride.near = a
            ride.nearDist = d
          }
        }
      }
      if (input.interact && ride.near && mountWins()) {
        input.interact = false
        startRide(ride.near, s.pos)
        s.speed = 0
      }
      // A shoe rack within reach: E takes the shoes off, or puts them on again from the same rack.
      const at = s.level === 0 && !change.rack ? rackAt(s.pos.x, s.pos.z) : null
      rackNear.dist = at?.dist ?? Infinity
      const own = at !== null && (shoes.storedIn === null || shoes.storedIn === at.rack.no)
      const wins = at !== null && rackWins()
      shoes.setPrompt(!wins ? null : !own ? 'other' : shoes.storedIn === null ? 'off' : 'on', at?.rack.no)
      if (wins && own && input.interact) {
        change.rack = at.rack
        change.t = 0
        change.done = false
        s.speed = 0
      }
      if (wins || change.rack) input.interact = false
      if (change.rack) {
        const r = change.rack
        change.t = Math.min(1, change.t + dt / CHANGE_SECONDS)
        const turn = r.rotY + Math.PI - s.heading
        s.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 9))
        // Down, a moment at the feet, and up again.
        const down = smooth(0, 0.32, change.t) * (1 - smooth(0.66, 1, change.t))
        if (down > 0.001) {
          mix.b = 'bend'
          mix.t = down
          mix.mirror = false
          pose = mix
        }
        if (change.t >= 0.5 && !change.done) {
          change.done = true
          const off = shoes.storedIn === null
          useShoes.setState({ storedIn: off ? r.no : null })
          useShoes.getState().flash(off ? 'stored' : 'worn')
        }
        if (change.t >= 1) change.rack = null
      }
      if (g) {
        // Leaning into the slope on the way up, back a little on the way down.
        const grade = gradeAhead(s.pos.x, s.pos.z, s.heading)
        const lean = Math.max(-0.12, Math.min(0.34, grade * 0.3)) * smooth(0.1, 1, s.speed)
        // Into the first strides of a run, back on the heels to stop; and over towards the inside of a turn.
        const give = lessMotion() ? 0 : 1
        const push = Math.max(-0.03, Math.min(0.03, s.push * 0.003)) * give
        s.lean += (lean + push - s.lean) * (1 - Math.exp(-dt * 9))
        s.bank += (inward(s.speed, s.turning) * give - s.bank) * (1 - Math.exp(-dt * 7))
        g.position.copy(s.pos)
        g.rotation.set(s.lean, s.heading, -s.bank, 'YXZ')
      }
    } else if (g) {
      pose = rideStep(dt, s, g, rider)
    }
    if (ride.phase !== 'none') {
      rackNear.dist = Infinity
      useShoes.getState().setPrompt(null)
    }
    setBare?.(useShoes.getState().storedIn !== null)
    setMount(
      ride.phase === 'riding' ? 'leave' : ride.phase === 'none' && ride.near && mountWins() ? 'board' : null,
      (ride.phase === 'none' ? ride.near : ride.animal)?.kind,
    )

    // Idle → walk → brisk walk → jog → run, blended by speed; legs advance with the distance covered.
    // On an animal: the idle clip (breathing) under the riding pose.
    if (r) {
      // On a slope or along a wall the body gets on more slowly than it wants to, and so do the legs.
      const speed = ride.phase === 'none' ? s.speed * s.share : ride.phase === 'approach' ? s.speed : 0
      // How much of the stepping is seen: eased, or the legs jump into it (and out of it) in a single frame.
      const stepping = stepsOver(speed)
      r.moving += (stepping - r.moving) * (1 - Math.exp(-dt * 16))
      const moving = r.moving
      const gait = gaitAt(speed, s.gait, legs)
      const loop = gait.loop * playerScale.value
      // Standing, the legs wait at the moment one passes the other, so the first step starts from there.
      if (speed < 0.02) {
        if (moving < 0.02) r.phase = 0.3
      }
      else r.phase = (r.phase + (speed * dt) / (loop * Math.max(0.2, moving, stepping))) % 1
      playerGait.phase = r.phase
      playerGait.speed = speed
      r.idle?.setEffectiveWeight(1 - moving)
      for (const n of GAITS) {
        const a = r[n]
        if (!a) continue
        a.setEffectiveWeight(moving * gait[n])
        a.time = r.phase * a.getClip().duration
      }
      // The robe hangs from the waist on foot; running it partly, and in the saddle wholly, follows the legs.
      setRobe?.(ride.phase === 'none' || ride.phase === 'approach' ? gait.robe : 1, dt)
      carry?.undo()
      pijak?.undo()
      luwes.undo()
      r.mixer.update(dt)
      rider.applyMix(pose.a, pose.b, pose.t, pose.mirror)
      if (ride.phase !== 'none') s.look += (rideLook.yaw - s.look) * (1 - Math.exp(-dt * 6))
      if (!lessMotion() && !change.rack) luwes.apply(s.look, ride.phase === 'none' ? 0 : -rider.give.lean * 0.7)
      carry?.apply(held && ride.phase === 'none' && !change.rack, dt)
      if (pose.a || pose.b) rider.hands(ride.hands)
      // Last, over everything: the foot that carries the weight stays where it was put down.
      if (!TANPA_PIJAK) pijak?.apply(dt, ride.phase === 'none' && !change.rack, speed, s.turning)
    }

    // Camera: orbit behind, closer under roofs, pulled in front of walls.
    const roofed = underRoof(s.pos.x, s.pos.z)
    const want = (roofed ? CAMERA_NEAR : CAMERA_FAR) * (ride.phase === 'none' ? 1 : RIDE_CAMERA)
    s.camDist += (want * input.zoom - s.camDist) * (1 - Math.exp(-dt * 6))
    // Zoomed in close, the camera comes down level with the face instead of looking down.
    const close = Math.min(1, Math.max(0, (s.camDist - CAMERA_MIN) / (CAMERA_NEAR - CAMERA_MIN)))
    // Looking up (pitch below zero): the camera sinks towards the floor and tilts up past the head.
    const up = Math.max(0, -input.pitch)
    const tilt = roofed ? Math.min(input.pitch, 0.28) : input.pitch
    const pitch = up > 0 ? -up * 0.35 : tilt * (0.3 + 0.7 * close)
    const ceiling = roomLimits(s.pos.x, s.pos.z, s.level)[1]
    s.target.set(s.pos.x, Math.min(s.pos.y + (FACE + (EYE - FACE) * close) * (playerScale.value / CHARACTERS.hamzah.scale), ceiling - 0.3), s.pos.z)
    s.ray.set(Math.sin(input.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(input.yaw) * Math.cos(pitch))
    let dist = Math.max(CAMERA_MIN, s.camDist)
    const blockers = (function* () {
      yield* solids(s.level, s.pos.x, s.pos.z, 14)
      // From the lanes, the upper storeys stop the camera too.
      if (s.level === 0 && !kini.kota) yield* UPPER_SOLIDS
    })()
    for (const b of blockers) {
      if (b.seeThrough || b.height - (b.base ?? 0) < 1.2) continue
      const t = rayBox(s.target, s.ray, b)
      if (t < dist) dist = Math.max(CAMERA_MIN, t - 0.3)
    }
    // The walls and pillars of the V2 places (turned boxes).
    if (s.level === 0) {
      const t = Math.min(v2RayHit(s.target, s.ray, dist), tentRayHit(s.target, s.ray))
      if (t < dist) dist = Math.max(CAMERA_MIN, t - 0.3)
    }
    // A hill or a dune behind the traveller: look over it from higher up; only then come closer.
    if (onSlope(s.pos.x, s.pos.z)) {
      const flat = Math.hypot(s.ray.x, s.ray.z)
      const tilt = Math.atan2(s.ray.y, flat)
      const [rx, rz] = flat > 1e-3 ? [s.ray.x / flat, s.ray.z / flat] : [0, 0]
      let clear = 0
      for (let up = tilt; clear < dist && up < 1.35; up += 0.12) {
        const [c, h] = [Math.cos(up), Math.sin(up)]
        let k = 1
        while (k <= 8 && groundHeight(s.target.x + rx * c * ((dist * k) / 8), s.target.z + rz * c * ((dist * k) / 8)) + 0.3 < s.target.y + (h * dist * k) / 8) k++
        const reach = (dist * (k - 1)) / 8
        if (reach > clear) {
          clear = reach
          s.ray.set(rx * c, h, rz * c)
        }
      }
      dist = Math.max(CAMERA_MIN, clear)
    }
    // Indoors, keep the camera under the ceiling (and above the upper floor).
    if (ceiling < Infinity) {
      for (; dist > CAMERA_MIN; dist -= 0.2) {
        s.camPos.copy(s.target).addScaledVector(s.ray, dist)
        const [lo, hi] = roomLimits(s.camPos.x, s.camPos.z, s.level)
        if (s.camPos.y < hi - 0.15 && s.camPos.y > lo) break
      }
      dist = Math.max(CAMERA_MIN, dist)
    }
    s.camPos.copy(s.target).addScaledVector(s.ray, dist)
    // Never below the floor under the camera.
    s.camPos.y = Math.max(s.camPos.y, (s.level ? s.pos.y : groundHeight(s.camPos.x, s.camPos.z)) + 0.3)
    // Talking to somebody: from beside the two of them, there and back in an easy move.
    const lawan = ride.phase === 'none' ? lawanBual(s.pos.x, s.pos.z) : null
    if (lawan !== s.lawan) {
      s.lawan = lawan
      if (lawan) s.sudut = sudutBual(s.pos, lawan, s.pos.y, s.level)
    }
    const beside = lawan && s.sudut ? 1 : 0
    s.sisi = lessMotion() ? beside : s.sisi + Math.max(-dt / 0.6, Math.min(dt / 0.8, beside - s.sisi))
    const sisi = s.sisi * s.sisi * (3 - 2 * s.sisi)
    if (sisi > 0 && s.sudut) {
      s.camPos.lerp(s.sudut.mata, sisi)
      s.target.lerp(s.sudut.sasar, sisi)
    }
    if (!cameraOverride.on) {
      camera.position.lerp(s.camPos, sisi > 0 && lessMotion() ? 1 : 1 - Math.exp(-dt * 12))
      camera.lookAt(s.target)
      if (up > 0) camera.rotateX(up * 0.6 * (1 - sisi))
    }

    setZone(zoneAt(s.pos.x, s.pos.z))
    playerPosition.copy(s.pos)
    playerLevel.value = s.level
    playerHeading.value = s.heading
  })

  return (
    <group ref={root}>
      <primitive object={model} scale={scale} />
    </group>
  )
}

// Fetched as soon as the world opens, alongside the city.
const currentHero: HeroId = useSession.getState().heroes?.[0]?.id ?? 'hamzah'
useGLTF.preload(CHARACTERS[currentHero].url)
if (CHARACTERS[currentHero].feet) useGLTF.preload(CHARACTERS[currentHero].feet.url)
