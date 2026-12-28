import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useGrain } from './plaster'
import { playerPosition } from './playerState'
import { useWorldReady } from './ready'
import { V2_SITES, type V2Site } from './tapakV2'
import { beku, stillRef } from '../ringan'
import { siapkan } from '../siap'
import { useLowQuality } from './worldStore'
import { Diam } from '../jaga'

/*
 * The V2 places (tapakV2.ts), drawn: from afar a light shape made from the full model itself
 * (tools/madinah/jauh.mjs: outside only, one coloured mesh), near by the full model
 * (fetched only once the world has opened and the traveller comes within reach), and the doors
 * swinging in the model's own clips, driven by the game's door state (Doors.tsx).
 *
 * Distances to the place's centre (the pack's starting values, TEKNIKAL.md): the full model
 * shows within 140 m and gives way to the silhouette past 175 m. Far beyond, the full model is
 * let go (its GPU memory freed) and fetched again on return.
 */
const NEAR = 140
const NEAR_BACK = 175
const FETCH = 230
const RELEASE = 320

const byKey = new Map(V2_SITES.map((s) => [s.key, s]))

/** To the middle of the place, or of its mosque if that is nearer (the context loads with its zone). */
/** Jannatul Baqi' is half a kilometre long: its distance is measured to its edge, not its middle. */
function toEdge(site: V2Site) {
  const dx = playerPosition.x - site.x
  const dz = playerPosition.z - site.z
  const lx = dx * site.c - dz * site.s
  const lz = dx * site.s + dz * site.c
  const [x0, z0, x1, z1] = site.foot
  return Math.hypot(Math.max(x0 - lx, 0, lx - x1), Math.max(z0 - lz, 0, lz - z1))
}

function distance(site: V2Site) {
  const own = site.quiet ? toEdge(site) : Math.hypot(playerPosition.x - site.cx, playerPosition.z - site.cz)
  const parent = site.parent ? byKey.get(site.parent) : undefined
  return parent ? Math.min(own, Math.hypot(playerPosition.x - parent.cx, playerPosition.z - parent.cz)) : own
}

/** Takes out the triangles lying wholly inside the cut volumes (the place's own frame). */
function cutVolumes(root: THREE.Object3D, cuts: V2Site['cut']) {
  if (!cuts.length) return
  root.updateMatrixWorld(true)
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const m = new THREE.Matrix4()
  const v = new THREE.Vector3()
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    const g = mesh.geometry
    if (!mesh.isMesh || !g.index) return
    m.multiplyMatrices(inverse, mesh.matrixWorld)
    const pos = g.getAttribute('position')
    const inside = new Uint8Array(pos.count)
    let any = false
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m)
      if (cuts.some(([x0, y0, z0, x1, y1, z1]) => v.x > x0 && v.x < x1 && v.y > y0 && v.y < y1 && v.z > z0 && v.z < z1)) {
        inside[i] = 1
        any = true
      }
    }
    if (!any) return
    const idx = g.index.array
    const keep: number[] = []
    for (let t = 0; t < idx.length; t += 3) {
      if (!(inside[idx[t]] && inside[idx[t + 1]] && inside[idx[t + 2]])) keep.push(idx[t], idx[t + 1], idx[t + 2])
    }
    g.setIndex(keep)
  })
}

/** Meshes repeated many times (the date palms) become one instanced mesh per part. */
function instanceRepeats(root: THREE.Object3D) {
  root.updateMatrixWorld(true)
  const groups = new Map<string, THREE.Mesh[]>()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || Array.isArray(m.material)) return
    const key = `${m.geometry.uuid}|${(m.material as THREE.Material).uuid}`
    groups.set(key, [...(groups.get(key) ?? []), m])
  })
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const tmp = new THREE.Matrix4()
  for (const list of groups.values()) {
    if (list.length < 4) continue
    const inst = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.length)
    list.forEach((m, i) => inst.setMatrixAt(i, tmp.multiplyMatrices(inverse, m.matrixWorld)))
    inst.instanceMatrix.needsUpdate = true
    inst.computeBoundingSphere()
    inst.name = `${list[0].name} x${list.length}`
    for (const m of list) m.removeFromParent()
    root.add(inst)
  }
}

/** Free a model's GPU memory once it is no longer drawn. */
function dispose(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.geometry.dispose()
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose()
      mat.dispose()
    }
  })
}

function Near({ site, visible, loaded }: { site: V2Site; visible: RefObject<boolean>; loaded: RefObject<boolean> }) {
  const gltf = useGLTF(site.model)
  useGrain(gltf.scene)
  const quality = useLowQuality()
  const group = useRef<THREE.Group>(null)
  // The model is changed in place (hidden parts, instancing); it is dropped from the loader's
  // cache when let go, so a later fetch starts from the file again.
  const { scene, mixer, actions } = useMemo(() => {
    // A model used at several places (the washrooms): each draws its own copy, with its own doors.
    const scene = site.shared ? gltf.scene.clone(true) : gltf.scene
    const hidden: THREE.Object3D[] = []
    // The loader renames nodes for animation binding ("Lampu | Lampu" → "Lampu_|_Lampu").
    const hide = site.hide.map((h) => THREE.PropertyBinding.sanitizeNodeName(h))
    scene.traverse((o) => {
      if (hide.some((h) => o.name.startsWith(h))) hidden.push(o)
    })
    for (const o of hidden) o.removeFromParent()
    cutVolumes(scene, site.cut)
    instanceRepeats(scene)
    const doorNodes = new Set(site.doors.flatMap((d) => d.leaves.map((l) => l.node)))
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
      if (!doorNodes.has(o.name)) {
        o.matrixAutoUpdate = false
        o.updateMatrix()
      }
    })
    const mixer = new THREE.AnimationMixer(scene)
    const actions = new Map<string, THREE.AnimationAction>()
    for (const clip of gltf.animations) {
      const a = mixer.clipAction(clip)
      a.setLoop(THREE.LoopOnce, 1)
      a.clampWhenFinished = true
      a.play()
      a.paused = true
      a.time = 0
      actions.set(clip.name, a)
    }
    mixer.update(0)
    return { scene, mixer, actions }
  }, [gltf, site])
  const shown = useRef<number[]>(site.doors.map(() => -1))
  const still = useRef<ReturnType<typeof beku>>(undefined)

  useEffect(
    () => () => {
      mixer.stopAllAction()
      // A shared model's parts are used by the other copies: it stays (it is small).
      if (site.shared) return
      dispose(scene)
      useGLTF.clear(site.model)
    },
    [mixer, scene, site.model, site.shared],
  )

  // Hidden (its silhouette stands in) until the graphics card has all of it.
  const get = useThree((s) => s.get)
  const [low] = useState(quality)
  useEffect(() => {
    let live = true
    const { gl, camera, scene: world } = get()
    siapkan(gl, scene, camera, world, low, () => live).then(() => {
      if (live) loaded.current = true
    })
    return () => {
      live = false
      loaded.current = false
    }
  }, [get, scene, loaded, low])

  useFrame(() => {
    if (!group.current) return
    group.current.visible = visible.current && loaded.current
    if (!group.current.visible) return
    // Each door's leaves follow its progress through the clip (linear time, as the pack says).
    let changed = false
    site.doors.forEach((d, i) => {
      const t = d.door?.t ?? 0
      if (t === shown.current[i]) return
      shown.current[i] = t
      const a = actions.get(d.clip)
      if (!a) return
      a.time = t * a.getClip().duration
      changed = true
    })
    if (!changed) return
    mixer.update(0)
    still.current?.cair()
  })

  return (
    <group ref={group} visible={false}>
      <group
        ref={(g) => {
          still.current = beku(g)
        }}
      >
        <primitive object={scene} />
      </group>
    </group>
  )
}

function Far({ url, show, shared }: { url: string; show: RefObject<THREE.Group | null>; shared: boolean }) {
  const gltf = useGLTF(url)
  // The washrooms stand at four places: each needs its own.
  const scene = useMemo(() => (shared ? gltf.scene.clone(true) : gltf.scene), [gltf, shared])
  useGrain(scene)
  useLayoutEffect(() => {
    scene.traverse((o) => {
      o.matrixAutoUpdate = false
      o.updateMatrix()
    })
    scene.updateMatrixWorld(true)
  }, [scene])
  return (
    <group ref={show} matrixAutoUpdate={false}>
      <group ref={stillRef}>
        <primitive object={scene} />
      </group>
    </group>
  )
}

/** Test builds only: what each place is showing (window.__rawiV2). */
const STATE: Record<string, { fetch: boolean; near: boolean; loaded: boolean }> = {}
if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiV2?: () => object }).__rawiV2 = () => STATE

function Site({ site }: { site: V2Site }) {
  const [fetchNear, setFetchNear] = useState(false)
  const nearShown = useRef(false)
  const far = useRef<THREE.Group>(null)
  const wait = useRef(0)
  const away = useRef(0)

  useFrame((_, dt) => {
    const d = distance(site)
    wait.current -= dt
    if (wait.current <= 0) {
      wait.current = 0.5
      const opened = useWorldReady.getState().opened
      if (!fetchNear && d < FETCH && opened) setFetchNear(true)
      // Long gone: let the full model go.
      away.current = d > RELEASE ? away.current + 0.5 : 0
      if (fetchNear && away.current > 6) {
        away.current = 0
        nearShown.current = false
        setFetchNear(false)
      }
    }
    // Without a far shape the model shows as soon as it is there.
    nearShown.current = fetchNear && (!site.farModel || (nearShown.current ? d < NEAR_BACK : d < NEAR))
  })
  // The silhouette stands in until the full model is there and near.
  useFrame(() => {
    if (far.current) far.current.visible = !nearShown.current || !loaded.current
    STATE[site.key] = { fetch: fetchNear, near: nearShown.current && loaded.current, loaded: loaded.current }
  })
  const loaded = useRef(false)

  return (
    <group position={[site.x, site.y, site.z]} rotation={[0, site.yaw, 0]}>
      {site.farModel && (
        <Diam url={site.farModel}>
          <Far url={site.farModel} show={far} shared={site.shared} />
        </Diam>
      )}
      {fetchNear && (
        <Diam url={site.model}>
          <Suspense fallback={null}>
            <Near site={site} visible={nearShown} loaded={loaded} />
          </Suspense>
        </Diam>
      )}
    </group>
  )
}

export function TapakV2() {
  return (
    <group>
      {/* Uhud and Jabal Sila' are ground one climbs: Gunung.tsx. */}
      {V2_SITES.filter((s) => !s.backdrop).map((s) => (
        <Site key={s.key} site={s} />
      ))}
    </group>
  )
}

for (const s of V2_SITES) if (s.farModel) useGLTF.preload(s.farModel)
