import { useEffect, useMemo, useRef } from 'react'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import {
  HALF,
  HOUSE_ROOMS,
  MOSQUE,
  PORTAL,
  SOLIDS,
  SPAWN,
  UPPER_H,
  UPPER_SOLIDS,
  houseAt,
  inStairwell,
  insideHouse,
  insideMosque,
  mosqueRoofs,
  stairHeight,
  groundHeight,
  worldToHouse,
  zoneAt,
  type Box,
} from './layout'
import { DOORS, ease } from './doors'
import { FURNITURE, FURNITURE_UP } from './houses'
import { input } from './input'
import { useWorld } from './worldStore'
import { PLAYER_MODEL, cameraOverride, playerHeading, playerLevel, playerPosition } from './playerState'

/*
 * The traveller (Hamzah v1 for every character until the other three models exist),
 * walking through Madinah with a third-person camera that orbits on drag.
 */

const MODEL_SCALE = 0.82 // the model is 2.0 m tall; Hamzah is about 1.64 m
const RADIUS = 0.35
const WALK = 1.7
const RUN = 7.0
/** Speed at which the legs have fully changed from walking to running. */
const RUN_GAIT = 4.4
/*
 * Ground covered by one loop of each clip (two steps): the "SYNC" line animate_v2.py
 * prints, in model units, x MODEL_SCALE. The legs advance by distance walked, so the
 * standing foot stays put on the ground.
 */
const WALK_LOOP_M = 1.5 * MODEL_SCALE
const RUN_LOOP_M = 3.2 * MODEL_SCALE
/*
 * The mosque is about 90 x 78 m, so it gets a brisk walk (Shift for a faster one) but
 * never a run; the houses are small rooms with stairs, so they stay slow.
 */
const MOSQUE_WALK = 2.2
const MOSQUE_BRISK = 3.0
const HOUSE_WALK = 1.15
const CAMERA_FAR = 6.8
const CAMERA_NEAR = 4.2
const EYE = 1.35
/** Closest the camera comes (face close-up), and the height it then looks at. */
const CAMERA_MIN = 0.85
const FACE = 1.45

/**
 * Everything solid now on the player's floor (0 the ground, 1 upstairs in a two-storey
 * house): walls, furniture, and the doors that are (mostly) closed.
 */
function* solids(level: number) {
  if (level === 0) {
    yield* SOLIDS
    yield* FURNITURE
  } else {
    yield* UPPER_SOLIDS
    yield* FURNITURE_UP
  }
  for (const d of DOORS) if (d.level === level && ease(d.t) < 0.55) yield d.box
}

/** Push a circle out of every box it overlaps (2D, on the player's floor). */
function collide(p: THREE.Vector3, level: number) {
  for (let pass = 0; pass < 2; pass++) {
    for (const b of solids(level)) {
      if (p.x < b.minX - RADIUS || p.x > b.maxX + RADIUS || p.z < b.minZ - RADIUS || p.z > b.maxZ + RADIUS) continue
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX))
      const cz = Math.max(b.minZ, Math.min(p.z, b.maxZ))
      const dx = p.x - cx
      const dz = p.z - cz
      const d = Math.hypot(dx, dz)
      if (d >= RADIUS) continue
      if (d > 1e-5) {
        p.x = cx + (dx / d) * RADIUS
        p.z = cz + (dz / d) * RADIUS
      } else {
        // Centre inside the box: leave by the nearest side.
        const options = [
          [b.minX - RADIUS - p.x, 0],
          [b.maxX + RADIUS - p.x, 0],
          [0, b.minZ - RADIUS - p.z],
          [0, b.maxZ + RADIUS - p.z],
        ].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]))
        p.x += options[0][0]
        p.z += options[0][1]
      }
    }
  }
  p.x = Math.max(-HALF + 6, Math.min(HALF - 6, p.x))
  p.z = Math.max(PORTAL.z - 4, Math.min(HALF - 4, p.z))
}

/** Distance along a ray before it enters a box (slab test), or Infinity. */
function rayBox(o: THREE.Vector3, d: THREE.Vector3, b: Box) {
  let t0 = 0
  let t1 = Infinity
  const axes: [number, number, number, number][] = [
    [o.x, d.x, b.minX, b.maxX],
    [o.y, d.y, b.base ?? 0, b.height],
    [o.z, d.z, b.minZ, b.maxZ],
  ]
  for (const [oo, dd, lo, hi] of axes) {
    if (Math.abs(dd) < 1e-8) {
      if (oo < lo || oo > hi) return Infinity
      continue
    }
    let a = (lo - oo) / dd
    let c = (hi - oo) / dd
    if (a > c) [a, c] = [c, a]
    t0 = Math.max(t0, a)
    t1 = Math.min(t1, c)
    if (t0 > t1) return Infinity
  }
  return t0
}

const ROOFS = [...mosqueRoofs(), ...HOUSE_ROOMS]
function underRoof(x: number, z: number) {
  return ROOFS.some((r) => Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.h / 2)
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

export function Player({ fill = 0.3 }: { fill?: number }) {
  const gltf = useGLTF(PLAYER_MODEL)
  const root = useRef<THREE.Group>(null)
  // Our own copy of the model, so shadows and animation never touch the cached original.
  const model = useMemo(() => {
    const scene = cloneSkinned(gltf.scene)
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      // Casts a shadow on the ground, but its own cap never shades its face.
      mesh.castShadow = true
      mesh.receiveShadow = false
      const m = (mesh.material as THREE.MeshStandardMaterial).clone()
      m.emissive = new THREE.Color('#ffffff')
      m.emissiveMap = m.map
      mesh.material = m
    })
    return scene
  }, [gltf])
  const rig = useRef<{
    mixer: THREE.AnimationMixer
    idle?: THREE.AnimationAction
    walk?: THREE.AnimationAction
    run?: THREE.AnimationAction
    phase: number
  } | null>(null)
  const setZone = useWorld((s) => s.setZone)
  const setNearPortal = useWorld((s) => s.setNearPortal)

  const stateRef = useRef({
    pos: new THREE.Vector3(SPAWN.x, 0, SPAWN.z),
    level: 0,
    heading: SPAWN.heading,
    speed: 0,
    gait: 1, // 1 = may run, 0 = walking legs only (eased)
    camDist: CAMERA_FAR,
    target: new THREE.Vector3(),
    camPos: new THREE.Vector3(),
    ray: new THREE.Vector3(),
    fill: -1,
  })

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(model)
    const clip = (name: string) => gltf.animations.find((a) => a.name === name)
    const idleClip = clip('Idle')
    const walkClip = clip('Walk')
    const runClip = clip('Run')
    const idle = idleClip ? mixer.clipAction(idleClip) : undefined
    const walk = walkClip ? mixer.clipAction(walkClip) : undefined
    const run = runClip ? mixer.clipAction(runClip) : undefined
    // All three always play; their weights follow the speed. Walk and run share one
    // step phase (set by hand each frame), so blending them never crosses the legs.
    for (const a of [idle, walk, run]) a?.play()
    for (const a of [walk, run]) if (a) a.timeScale = 0
    walk?.setEffectiveWeight(0)
    run?.setEffectiveWeight(0)
    rig.current = { mixer, idle, walk, run, phase: 0 }
    input.yaw = 0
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
        stateRef.current.pos.set(x, level ? (houseAt(x, z)?.H ?? 0) : 0, z)
        stateRef.current.heading = heading ?? yaw + Math.PI
        input.yaw = yaw
        input.pitch = pitch
      }
      ;(window as unknown as { __rawiPos?: () => number[] }).__rawiPos = () => [stateRef.current.pos.x, stateRef.current.pos.z, stateRef.current.pos.y, stateRef.current.level, stateRef.current.speed]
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
        if (m?.emissiveMap) m.emissiveIntensity = fill
      })
    }
    const inMosque = insideMosque(s.pos.x, s.pos.z)
    const inHouse = !inMosque && insideHouse(s.pos.x, s.pos.z)

    // Move relative to where the camera looks.
    const fx = -Math.sin(input.yaw)
    const fz = -Math.cos(input.yaw)
    const dirX = fx * input.moveY - fz * input.moveX
    const dirZ = fz * input.moveY + fx * input.moveX
    const amount = Math.min(1, Math.hypot(dirX, dirZ))
    const top = inHouse
      ? HOUSE_WALK
      : inMosque
        ? input.run
          ? MOSQUE_BRISK
          : MOSQUE_WALK
        : input.run
          ? RUN
          : WALK
    s.gait += ((inMosque || inHouse ? 0 : 1) - s.gait) * (1 - Math.exp(-dt * 6))
    const wanted = amount * top
    // Ease speed in and out (no abrupt starts or stops).
    s.speed += (wanted - s.speed) * (1 - Math.exp(-dt * 8))
    if (amount > 0.05) {
      const goal = Math.atan2(dirX, dirZ)
      let diff = goal - s.heading
      diff = Math.atan2(Math.sin(diff), Math.cos(diff))
      s.heading += diff * (1 - Math.exp(-dt * 10))
      s.pos.x += (dirX / amount) * s.speed * dt
      s.pos.z += (dirZ / amount) * s.speed * dt
    } else if (s.speed > 0.02) {
      s.pos.x += Math.sin(s.heading) * s.speed * dt
      s.pos.z += Math.cos(s.heading) * s.speed * dt
    }
    collide(s.pos, s.level)
    // Up and down: on a stair the floor follows the steps; past its middle the player is upstairs.
    const home = houseAt(s.pos.x, s.pos.z)
    if (home?.stair) {
      const [lx, lz] = worldToHouse(home, s.pos.x, s.pos.z)
      const sy = stairHeight(home, lx, lz)
      if (sy !== null) {
        s.pos.y = sy
        s.level = sy > home.H / 2 ? 1 : 0
      } else if (s.level) s.pos.y = home.H
      else stepTo(s.pos, groundHeight(s.pos.x, s.pos.z), dt)
    } else {
      s.level = 0
      stepTo(s.pos, groundHeight(s.pos.x, s.pos.z), dt)
    }

    const g = root.current
    if (g) {
      g.position.copy(s.pos)
      g.rotation.y = s.heading
    }

    // Idle → walk → run, blended by speed; legs advance with the distance covered.
    if (r) {
      const moving = smooth(0.08, 0.7, s.speed)
      const running = smooth(WALK + 0.1, RUN_GAIT, s.speed) * s.gait
      const loop = WALK_LOOP_M + (RUN_LOOP_M - WALK_LOOP_M) * running
      r.phase = (r.phase + (s.speed * dt) / loop) % 1
      r.idle?.setEffectiveWeight(1 - moving)
      if (r.walk) {
        r.walk.setEffectiveWeight(moving * (1 - running))
        r.walk.time = r.phase * r.walk.getClip().duration
      }
      if (r.run) {
        r.run.setEffectiveWeight(moving * running)
        r.run.time = r.phase * r.run.getClip().duration
      }
      r.mixer.update(dt)
    }

    // Camera: orbit behind, closer under roofs, pulled in front of walls.
    const roofed = underRoof(s.pos.x, s.pos.z)
    const want = roofed ? CAMERA_NEAR : CAMERA_FAR
    s.camDist += (want * input.zoom - s.camDist) * (1 - Math.exp(-dt * 6))
    // Zoomed in close, the camera comes down level with the face instead of looking down.
    const close = Math.min(1, Math.max(0, (s.camDist - CAMERA_MIN) / (CAMERA_NEAR - CAMERA_MIN)))
    // Looking up (pitch below zero): the camera sinks towards the floor and tilts up past the head.
    const up = Math.max(0, -input.pitch)
    const tilt = roofed ? Math.min(input.pitch, 0.28) : input.pitch
    const pitch = up > 0 ? -up * 0.35 : tilt * (0.3 + 0.7 * close)
    const ceiling = roomLimits(s.pos.x, s.pos.z, s.level)[1]
    s.target.set(s.pos.x, Math.min(s.pos.y + FACE + (EYE - FACE) * close, ceiling - 0.3), s.pos.z)
    s.ray.set(Math.sin(input.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(input.yaw) * Math.cos(pitch))
    let dist = Math.max(CAMERA_MIN, s.camDist)
    const blockers = (function* () {
      yield* solids(s.level)
      // From the lanes, the upper storeys stop the camera too.
      if (s.level === 0) yield* UPPER_SOLIDS
    })()
    for (const b of blockers) {
      if (b === MOSQUE.hujrah || b.height - (b.base ?? 0) < 1.2) continue
      const t = rayBox(s.target, s.ray, b)
      if (t < dist) dist = Math.max(CAMERA_MIN, t - 0.3)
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
    if (!cameraOverride.on) {
      camera.position.lerp(s.camPos, 1 - Math.exp(-dt * 12))
      camera.lookAt(s.target)
      if (up > 0) camera.rotateX(up * 0.6)
    }

    setZone(zoneAt(s.pos.x, s.pos.z))
    setNearPortal(Math.hypot(s.pos.x - PORTAL.x, s.pos.z - PORTAL.z) < 9)
    playerPosition.copy(s.pos)
    playerLevel.value = s.level
    playerHeading.value = s.heading
  })

  return (
    <group ref={root}>
      <primitive object={model} scale={MODEL_SCALE} />
    </group>
  )
}

