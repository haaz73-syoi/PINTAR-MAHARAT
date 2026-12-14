import { useEffect, useMemo, useRef } from 'react'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { HALF, MOSQUE, PORTAL, SOLIDS, SPAWN, insideMosque, mosqueRoofs, zoneAt, type Box } from './layout'
import { input } from './input'
import { useWorld } from './worldStore'
import { PLAYER_MODEL, playerHeading, playerPosition } from './playerState'

/*
 * The traveller (Hamzah v0 for every character until the four real models exist),
 * walking through Madinah with a third-person camera that orbits on drag.
 */

const MODEL_SCALE = 0.82 // the model is 1.96 m tall; Hamzah is about 1.6 m
const RADIUS = 0.35
const WALK = 1.7
const RUN = 4.6
const INDOOR = 1.15
const CAMERA_FAR = 6.8
const CAMERA_NEAR = 4.2
const EYE = 1.35

/** Push a circle out of every box it overlaps (2D, on the ground). */
function collide(p: THREE.Vector3) {
  for (let pass = 0; pass < 2; pass++) {
    for (const b of SOLIDS) {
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
    [o.y, d.y, 0, b.height],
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

const ROOFS = mosqueRoofs()
function underRoof(x: number, z: number) {
  return ROOFS.some((r) => Math.abs(x - r.x) < r.w / 2 && Math.abs(z - r.z) < r.h / 2)
}

export function Player() {
  const gltf = useGLTF(PLAYER_MODEL)
  const root = useRef<THREE.Group>(null)
  // Our own copy of the model, so shadows and animation never touch the cached original.
  const model = useMemo(() => {
    const scene = cloneSkinned(gltf.scene)
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })
    return scene
  }, [gltf])
  const rig = useRef<{ mixer: THREE.AnimationMixer; idle?: THREE.AnimationAction; walk?: THREE.AnimationAction } | null>(null)
  const setZone = useWorld((s) => s.setZone)
  const setNearPortal = useWorld((s) => s.setNearPortal)

  const stateRef = useRef({
    pos: new THREE.Vector3(SPAWN.x, 0, SPAWN.z),
    heading: SPAWN.heading,
    speed: 0,
    camDist: CAMERA_FAR,
    moving: false,
    target: new THREE.Vector3(),
    camPos: new THREE.Vector3(),
    ray: new THREE.Vector3(),
  })

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(model)
    const clip = (name: string) => gltf.animations.find((a) => a.name === name)
    const idleClip = clip('Idle')
    const walkClip = clip('Walk')
    const idle = idleClip ? mixer.clipAction(idleClip) : undefined
    const walk = walkClip ? mixer.clipAction(walkClip) : undefined
    idle?.play()
    rig.current = { mixer, idle, walk }
    input.yaw = 0
    input.pitch = 0.32
    // Test builds only: jump to a spot for screenshots.
    if (import.meta.env.VITE_USE_EMULATORS === '1') {
      ;(window as unknown as { __rawiTeleport?: (x: number, z: number, yaw?: number, pitch?: number) => void }).__rawiTeleport = (x, z, yaw = 0, pitch = 0.32) => {
        stateRef.current.pos.set(x, 0, z)
        stateRef.current.heading = yaw + Math.PI
        input.yaw = yaw
        input.pitch = pitch
      }
      ;(window as unknown as { __rawiPos?: () => number[] }).__rawiPos = () => [stateRef.current.pos.x, stateRef.current.pos.z]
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
    const indoor = insideMosque(s.pos.x, s.pos.z)

    // Move relative to where the camera looks.
    const fx = -Math.sin(input.yaw)
    const fz = -Math.cos(input.yaw)
    const dirX = fx * input.moveY - fz * input.moveX
    const dirZ = fz * input.moveY + fx * input.moveX
    const amount = Math.min(1, Math.hypot(dirX, dirZ))
    const top = indoor ? INDOOR : input.run ? RUN : WALK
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
    collide(s.pos)

    const g = root.current
    if (g) {
      g.position.copy(s.pos)
      g.rotation.y = s.heading
    }

    // Idle ↔ walk, with the walk sped up for running.
    const moving = s.speed > 0.25
    if (r) {
      if (moving !== s.moving) {
        s.moving = moving
        const from = moving ? r.idle : r.walk
        const to = moving ? r.walk : r.idle
        to?.reset().fadeIn(0.25).play()
        from?.fadeOut(0.25)
      }
      if (r.walk) r.walk.timeScale = Math.max(0.6, s.speed / WALK)
      r.mixer.update(dt)
    }

    // Camera: orbit behind, closer under roofs, pulled in front of walls.
    const roofed = underRoof(s.pos.x, s.pos.z)
    const want = roofed ? CAMERA_NEAR : CAMERA_FAR
    s.camDist += (want - s.camDist) * (1 - Math.exp(-dt * 4))
    const pitch = roofed ? Math.min(input.pitch, 0.28) : input.pitch
    s.target.set(s.pos.x, EYE, s.pos.z)
    s.ray.set(Math.sin(input.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(input.yaw) * Math.cos(pitch))
    let dist = s.camDist
    for (const b of SOLIDS) {
      if (b === MOSQUE.hujrah || b.height < 1.2) continue
      const t = rayBox(s.target, s.ray, b)
      if (t < dist) dist = Math.max(0.8, t - 0.3)
    }
    s.camPos.copy(s.target).addScaledVector(s.ray, dist)
    camera.position.lerp(s.camPos, 1 - Math.exp(-dt * 12))
    camera.lookAt(s.target)

    setZone(zoneAt(s.pos.x, s.pos.z))
    setNearPortal(Math.hypot(s.pos.x - PORTAL.x, s.pos.z - PORTAL.z) < 9)
    playerPosition.copy(s.pos)
    playerHeading.value = s.heading
  })

  return (
    <group ref={root}>
      <primitive object={model} scale={MODEL_SCALE} />
    </group>
  )
}

