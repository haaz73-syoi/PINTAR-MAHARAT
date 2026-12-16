import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import * as THREE from 'three'
import { Builder } from './kit'
import { useMadinahPbr } from './pbr'
import { HERD, POSTS, SPECS, poseAnimal, refreshCircles, ride, wander, type Animal } from './mounts'
import { playerPosition } from './playerState'

/*
 * The camels of the caravan ground and the horse (models from the owner's Blender files,
 * rigged and animated in tools/blender/haiwan/unta.py and kuda.py), the hitching posts
 * and the ropes. The animal being ridden is moved and posed by the player (Player.tsx); this component
 * looks after every other animal: tied ones stand, loose ones wander.
 */

/** Animals farther than this are not animated (they hold their last pose). */
const ANIMATE_WITHIN = 70
/** Animals farther than this are not drawn at all (too small to see). */
const DRAW_WITHIN = 120
/**
 * A skinned mesh's bounds follow its rest pose, not its animation, so each animal gets one
 * sphere big enough for every pose (rearing, kneeling), in its own space: it is then culled
 * like any other mesh when out of view.
 */
const POSE_BOUNDS = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 3.2)
const RING_Y = 1.02

/** Where a rope is tied on each post. */
const ring = (x: number, z: number) => new THREE.Vector3(x, RING_Y, z)

/** A rope between two points, sagging in the middle: two thin cylinders. */
class Rope {
  group = new THREE.Group()
  private a: THREE.Mesh
  private b: THREE.Mesh
  constructor(material: THREE.Material, radius = 0.014) {
    const g = new THREE.CylinderGeometry(radius, radius, 1, 5, 1, true)
    g.translate(0, 0.5, 0)
    g.rotateX(Math.PI / 2) // along +z from its start
    this.a = new THREE.Mesh(g, material)
    this.b = new THREE.Mesh(g, material)
    this.group.add(this.a, this.b)
    this.group.visible = false
  }

  set(p: THREE.Vector3, q: THREE.Vector3, sag = 0.18) {
    const mid = p.clone().add(q).multiplyScalar(0.5)
    mid.y -= sag * p.distanceTo(q)
    for (const [m, s, e] of [
      [this.a, p, mid],
      [this.b, mid, q],
    ] as [THREE.Mesh, THREE.Vector3, THREE.Vector3][]) {
      m.position.copy(s)
      m.lookAt(e)
      m.scale.set(1, 1, s.distanceTo(e))
    }
    this.group.visible = true
  }

  hide() {
    this.group.visible = false
  }
}

function Posts() {
  const m = useMadinahPbr()
  const parts = useMemo(() => {
    const b = new Builder()
    for (const p of POSTS) {
      b.box('sandstone', 0.55, 0.16, 0.55, p.x, 0, p.z)
      b.cylinder('wood', 0.075, 0.095, 1.25, 8, (g) => g.translate(p.x, 0.16 + 0.625, p.z))
      b.cylinder('wood', 0.11, 0.08, 0.1, 8, (g) => g.translate(p.x, 1.45, p.z))
      const t = new THREE.TorusGeometry(0.09, 0.016, 5, 14)
      t.rotateY(Math.PI / 4)
      t.translate(p.x, RING_Y, p.z)
      b.add('dark', t)
    }
    return b.merged()
  }, [])
  return (
    <group>
      {[...parts].map(([mat, g]) => (
        <mesh key={mat} geometry={g} material={m[mat]} castShadow={mat !== 'dark'} receiveShadow />
      ))}
    </group>
  )
}

export function Mounts() {
  const unta = useGLTF(SPECS.unta.model)
  const kuda = useGLTF(SPECS.kuda.model)
  const group = useRef<THREE.Group>(null)
  const ropeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8a6a43', roughness: 0.9 }), [])

  const views = useMemo(() => {
    return HERD.map((a) => {
      const gltf = a.kind === 'kuda' ? kuda : unta
      const root = cloneSkinned(gltf.scene)
      root.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        mesh.castShadow = mesh.name.startsWith('Unta_Badan') || mesh.name.startsWith('Kuda_Badan')
        mesh.receiveShadow = true
        const skinned = mesh as THREE.SkinnedMesh
        if (skinned.isSkinnedMesh) skinned.boundingSphere = POSE_BOUNDS.clone()
        else mesh.frustumCulled = false
        // One camel model, two outfits: the riding saddle or the pack load.
        if (mesh.name.startsWith('Unta_Pelana')) mesh.visible = a.role === 'ride'
        if (mesh.name.startsWith('Unta_Muatan')) mesh.visible = a.role === 'cargo'
      })
      const mixer = new THREE.AnimationMixer(root)
      const act = (name: string) => {
        const clip = gltf.animations.find((c) => c.name === name)
        if (!clip) return undefined
        const action = mixer.clipAction(clip)
        action.play()
        return action
      }
      const idle = act('Idle')
      const walk = act('Walk')
      const run = act('Run')
      const kneel = act('Kneel')
      const rear = act('Rear')
      for (const x of [walk, run, kneel, rear]) if (x) x.timeScale = 0
      for (const x of [walk, run, kneel, rear]) x?.setEffectiveWeight(0)
      // Each animal breathes and looks round at its own pace.
      if (idle) idle.time = (HERD.indexOf(a) * 1.7) % idle.getClip().duration
      return {
        root,
        mixer,
        idle,
        walk,
        run,
        kneel,
        rear,
        seat: root.getObjectByName('Tempat_Duduk') ?? undefined,
        rein: root.getObjectByName('Tali_Kekang') ?? undefined,
      }
    })
  }, [unta, kuda])

  const ropes = useMemo(() => HERD.map(() => new Rope(ropeMat)), [ropeMat])
  const reins = useMemo(() => new Rope(ropeMat, 0.011), [ropeMat])

  useEffect(() => {
    HERD.forEach((a, i) => {
      a.view = views[i]
      poseAnimal(a, 0)
    })
    return () => {
      for (const a of HERD) {
        a.view?.mixer.stopAllAction()
        a.view = undefined
      }
    }
  }, [views])

  const head = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    HERD.forEach((a: Animal, i) => {
      const ridden = ride.animal === a && ride.phase !== 'none'
      if (!ridden) {
        if (a.role === 'ride' && !a.tiedTo && !a.busy && a.kneel === 0) wander(a, dt)
        const far = Math.hypot(a.pos.x - playerPosition.x, a.pos.z - playerPosition.z) > ANIMATE_WITHIN
        if (!far) poseAnimal(a, dt)
      }
      if (a.view) a.view.root.visible = ridden || Math.hypot(a.pos.x - playerPosition.x, a.pos.z - playerPosition.z) < DRAW_WITHIN
      const rope = ropes[i]
      const v = a.view
      if (a.tiedTo && v?.rein) {
        v.rein.getWorldPosition(head)
        rope.set(ring(a.tiedTo.x, a.tiedTo.z), head, 0.12)
      } else rope.hide()
    })
    // Reins from the halter to the rider's hands.
    const r = ride.animal
    if (r?.view?.rein && (ride.phase === 'riding' || ride.phase === 'rise' || ride.phase === 'stopping')) {
      r.view.rein.getWorldPosition(head)
      reins.set(head, ride.hands, 0.08)
    } else reins.hide()
    refreshCircles()
  })

  return (
    <group ref={group}>
      {views.map((v, i) => (
        <primitive key={HERD[i].id} object={v.root} />
      ))}
      {ropes.map((r, i) => (
        <primitive key={`rope-${i}`} object={r.group} />
      ))}
      <primitive object={reins.group} />
      <Posts />
    </group>
  )
}

useGLTF.preload(SPECS.unta.model)
useGLTF.preload(SPECS.kuda.model)
