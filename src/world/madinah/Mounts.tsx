import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import * as THREE from 'three'
import { Builder } from './kit'
import { dress, type CoatTextures } from './bulu'
import { useMadinahPbr } from './pbr'
import { BARQ, HERD, POSTS, SPECS, poseAnimal, refreshCircles, ride, wander, type Animal } from './mounts'
import './tambat'
import { playerPosition } from './playerState'

/*
 * The camels of the caravan ground and the horse (models from the owner's Blender files,
 * rigged and animated in tools/blender/haiwan/unta.py, kuda.py and barq.py), the hitching posts
 * and the ropes. The animal being ridden is moved and posed by the player (Player.tsx); this component
 * looks after every other animal: tied ones stand, loose ones wander.
 */

/** Animals farther than this are not animated (they hold their last pose). */
const ANIMATE_WITHIN = 70
/**
 * On High, the hair stands off the body of animals this near (metres from the camera). The longest
 * hairs go first as one walks away, so nothing pops; from the saddle's camera there is little left to draw.
 */
const FUR_WITHIN = 7.5
const FUR_FULL = 4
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
const ring = (p: { x: number; z: number; y?: number }) => new THREE.Vector3(p.x, (p.y ?? 0) + RING_Y, p.z)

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

/** Posts are drawn by the patch of ground they stand on, each patch only from nearby. */
const POST_PATCH = 45
const POSTS_SEEN = 75

function Posts() {
  const m = useMadinahPbr()
  const refs = useRef<(THREE.Group | null)[]>([])
  const patches = useMemo(() => {
    const by = new Map<string, typeof POSTS>()
    for (const p of POSTS) {
      const key = `${Math.round(p.x / POST_PATCH)},${Math.round(p.z / POST_PATCH)}`
      by.set(key, [...(by.get(key) ?? []), p])
    }
    return [...by].map(([key, list]) => {
      const b = new Builder()
      for (const p of list) {
        const y = p.y ?? 0
        b.box('sandstone', 0.55, 0.16, 0.55, p.x, y, p.z)
        b.cylinder('wood', 0.075, 0.095, 1.25, 8, (g) => g.translate(p.x, y + 0.16 + 0.625, p.z))
        b.cylinder('wood', 0.11, 0.08, 0.1, 8, (g) => g.translate(p.x, y + 1.45, p.z))
        const t = new THREE.TorusGeometry(0.09, 0.016, 5, 14)
        t.rotateY(Math.PI / 4)
        t.translate(p.x, y + RING_Y, p.z)
        b.add('dark', t)
      }
      const [i, j] = key.split(',').map(Number)
      return { key, x: i * POST_PATCH, z: j * POST_PATCH, parts: [...b.merged()] }
    })
  }, [])
  useFrame(({ camera }) => {
    patches.forEach((p, i) => {
      const g = refs.current[i]
      if (g) g.visible = Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < POSTS_SEEN + POST_PATCH * 0.7
    })
  })
  return (
    <group>
      {patches.map((p, i) => (
        <group key={p.key} ref={(g) => void (refs.current[i] = g)}>
          {p.parts.map(([mat, g]) => (
            <mesh key={mat} geometry={g} material={m[mat]} castShadow={mat === 'wood'} receiveShadow />
          ))}
        </group>
      ))}
    </group>
  )
}

const COAT = {
  hair: '/textures/haiwan/bulu.webp',
  dots: '/textures/haiwan/titik.webp',
  strands: '/textures/haiwan/rambut.webp',
}

function useCoat(): CoatTextures {
  const tex = useTexture(COAT)
  return useMemo(() => {
    const out = {} as CoatTextures
    for (const k of ['hair', 'dots', 'strands'] as const) {
      const t = (out[k] = tex[k].clone())
      t.anisotropy = 8
      if (k === 'strands') {
        t.colorSpace = THREE.SRGBColorSpace
        t.flipY = false
      } else t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.needsUpdate = true
    }
    return out
  }, [tex])
}

export function Mounts({ fur }: { fur: boolean }) {
  const coat = useCoat()
  const unta = useGLTF(SPECS.unta.model)
  const kuda = useGLTF(SPECS.kuda.model)
  const barq = useGLTF(BARQ)
  const group = useRef<THREE.Group>(null)
  const ropeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8a6a43', roughness: 0.9 }), [])

  const views = useMemo(() => {
    return HERD.map((a) => {
      const gltf = a.model === BARQ ? barq : a.kind === 'kuda' ? kuda : unta
      const root = cloneSkinned(gltf.scene)
      root.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        // Thin locks of hair would only speckle each other with shadow.
        mesh.castShadow = /^(Unta|Kuda)_Badan/.test(mesh.name) && !(mesh.material as THREE.Material).name.endsWith('_Rambut')
        mesh.receiveShadow = true
        const skinned = mesh as THREE.SkinnedMesh
        if (skinned.isSkinnedMesh) skinned.boundingSphere = POSE_BOUNDS.clone()
        else mesh.frustumCulled = false
        // One camel model, two outfits: the riding saddle or the pack load.
        if (mesh.name.startsWith('Unta_Pelana')) mesh.visible = a.role === 'ride'
        if (mesh.name.startsWith('Unta_Muatan')) mesh.visible = a.role === 'cargo'
      })
      const { shells, hair } = dress(root, coat)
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
        shells,
        hair,
        mixer,
        idle,
        walk,
        run,
        kneel,
        rear,
        seat: root.getObjectByName('Tempat_Duduk') ?? undefined,
        rein: root.getObjectByName('Tali_Kekang') ?? undefined,
        stirrups: ['stirL', 'stirR'].flatMap((n) => root.getObjectByName(n) ?? []),
      }
    })
  }, [unta, kuda, barq, coat])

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
  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    HERD.forEach((a: Animal, i) => {
      // Mane and tail: they stream back as it gathers speed and settle slowly when it stops.
      const { hair, shells } = views[i]
      const pace = Math.min(1, Math.abs(a.speed) / SPECS[a.kind].run) * (calm ? 0.35 : 1)
      hair.uFlow.value += (pace - hair.uFlow.value) * (1 - Math.exp(-dt * (pace > hair.uFlow.value ? 3 : 1.6)))
      hair.uTime.value += dt
      hair.uBeat.value += (dt * a.speed * Math.PI * 2) / SPECS[a.kind].runLoop
      const away = fur ? Math.hypot(a.pos.x - camera.position.x, a.pos.z - camera.position.z) : Infinity
      shells.forEach((s, k) => (s.visible = away < THREE.MathUtils.lerp(FUR_WITHIN, FUR_FULL, k / (shells.length - 1))))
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
        rope.set(ring(a.tiedTo), head, 0.12)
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
useGLTF.preload(BARQ)
useTexture.preload(Object.values(COAT))
