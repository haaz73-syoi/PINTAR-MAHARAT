import { Suspense, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { CACTUS_MODEL, LANDMARKS, type Landmark } from './aset'
import { LAYOUT } from './layout'
import { playerPosition } from './playerState'
import { useWorldReady } from './ready'
import { stillRef } from '../ringan'
import { Sedia } from '../Sedia'
import { Diam } from '../jaga'

/*
 * The other places of Madinah, from the owner's models (aset.ts). Each place has a light model
 * for far away and its full model for near. Only the light ones are part of the first load; a
 * full one is fetched after the world has opened, once the traveller comes within reach of it
 * (most players never walk to all of them). Uhud and Jabal Sila stand far off as scenery and
 * are fetched after the world has opened too.
 */

/** Fetch the full model within this distance of a place (m), and show it within the next one. */
const FETCH = 260
const NEAR = 190
const NEAR_BACK = 205

function distanceTo(l: Landmark, x: number, z: number) {
  const dx = Math.max(l.box[0] - x, 0, x - l.box[2])
  const dz = Math.max(l.box[1] - z, 0, z - l.box[3])
  return Math.hypot(dx, dz)
}

/** A model's meshes, made static (they never move) with shadows as asked. */
function useStatic(scene: THREE.Object3D, cast: boolean, receive: boolean) {
  useLayoutEffect(() => {
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh) {
        mesh.castShadow = cast
        mesh.receiveShadow = receive
      }
      o.matrixAutoUpdate = false
      o.updateMatrix()
    })
    scene.updateMatrixWorld(true)
  }, [scene, cast, receive])
}

function Model({ url, cast, receive, show }: { url: string; cast: boolean; receive: boolean; show?: RefObject<THREE.Group | null> }) {
  const { scene } = useGLTF(url)
  useStatic(scene, cast, receive)
  return (
    <group ref={show} matrixAutoUpdate={false}>
      <group ref={stillRef}>
        <primitive object={scene} />
      </group>
    </group>
  )
}

function Site({ l }: { l: Landmark }) {
  // A hill has no light model, so it is part of the first load; full models of buildings are
  // fetched only once the loading screen has gone, so they never hold it up.
  const eager = !l.farModel
  const [fetchNear, setFetchNear] = useState(eager)
  const near = useRef<THREE.Group>(null)
  const far = useRef<THREE.Group>(null)
  const showingNear = useRef(true)
  const ready = useRef(eager)
  const wait = useRef(0)

  useFrame((_, dt) => {
    const d = distanceTo(l, playerPosition.x, playerPosition.z)
    wait.current -= dt
    if (!fetchNear && wait.current <= 0) {
      wait.current = 0.5
      if (d < FETCH && useWorldReady.getState().opened) setFetchNear(true)
    }
    if (!l.farModel) return
    showingNear.current = ready.current && near.current !== null && (showingNear.current ? d < NEAR_BACK : d < NEAR)
    if (near.current) near.current.visible = showingNear.current
    if (far.current) far.current.visible = !showingNear.current
  })

  const [x, y, z] = l.pos
  return (
    <group position={[x, y, z]}>
      {l.farModel && <Model url={l.farModel} cast={false} receive={false} show={far} />}
      {fetchNear &&
        (eager ? (
          <Model url={l.model} cast receive show={near} />
        ) : (
          <Diam url={l.model}>
            <Suspense fallback={null}>
              <Sedia
                onReady={() => {
                  ready.current = true
                }}
              >
                <Model url={l.model} cast receive show={near} />
              </Sedia>
            </Suspense>
          </Diam>
        ))}
    </group>
  )
}

/** Far scenery: no shadows, never near; it appears once fetched, after the world has opened. */
function Backdrop({ l }: { l: Landmark }) {
  const opened = useWorldReady((s) => s.opened)
  const [x, y, z] = l.pos
  if (!opened) return null
  return (
    <group position={[x, y, z]}>
      <Diam url={l.model}>
        <Suspense fallback={null}>
          <Model url={l.model} cast={false} receive={false} />
        </Suspense>
      </Diam>
    </group>
  )
}

/** Cacti stand in squares of this size; a square far from the traveller is not drawn at all. */
const CACTUS_CELL = 200
const CACTUS_SEEN = 250

type CactusPart = { geometry: THREE.BufferGeometry; material: THREE.Material }
type CactusSpot = (typeof LAYOUT.cacti)[number]

/** One square of cacti: one instanced mesh per part of the model, hidden when far away. */
function CactusSquare({ parts, spots, cx, cz }: { parts: CactusPart[]; spots: CactusSpot[]; cx: number; cz: number }) {
  const group = useRef<THREE.Group>(null)
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const wait = useRef(0)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    for (const mesh of refs.current) {
      if (!mesh) continue
      spots.forEach(([x, z, rot, scale], i) => {
        q.setFromAxisAngle(up, rot)
        m.compose(p.set(x, 0, z), q, s.setScalar(scale))
        mesh.setMatrixAt(i, m)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [parts, spots])
  useFrame((_, dt) => {
    wait.current -= dt
    if (wait.current > 0 || !group.current) return
    wait.current = 0.5
    group.current.visible = Math.hypot(playerPosition.x - cx, playerPosition.z - cz) < CACTUS_SEEN
  })
  return (
    <group ref={group}>
      {parts.map((part, k) => (
        <instancedMesh
          key={k}
          ref={(r) => {
            refs.current[k] = r
          }}
          args={[part.geometry, part.material, spots.length]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  )
}

/** Cacti on the sand outside the town. */
function Cacti() {
  const { scene } = useGLTF(CACTUS_MODEL)
  const parts = useMemo(() => {
    const out: CactusPart[] = []
    scene.updateMatrixWorld(true)
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const g = mesh.geometry.clone()
      // The file packs positions into small whole numbers from -1 to 1: unpack them first, or
      // moving the shape cuts off everything beyond 1 (the cacti became green boxes).
      for (const name of ['position', 'normal']) {
        const a = g.getAttribute(name)
        const out = new Float32Array(a.count * 3)
        for (let i = 0; i < a.count; i++) out.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3)
        g.setAttribute(name, new THREE.BufferAttribute(out, 3))
      }
      g.applyMatrix4(mesh.matrixWorld)
      out.push({ geometry: g, material: mesh.material as THREE.Material })
    })
    return out
  }, [scene])
  const squares = useMemo(() => {
    const by = new Map<string, CactusSpot[]>()
    for (const c of LAYOUT.cacti) {
      const key = `${Math.floor(c[0] / CACTUS_CELL)},${Math.floor(c[1] / CACTUS_CELL)}`
      by.set(key, [...(by.get(key) ?? []), c])
    }
    return [...by].map(([key, spots]) => {
      const [i, j] = key.split(',').map(Number)
      return { key, spots, cx: (i + 0.5) * CACTUS_CELL, cz: (j + 0.5) * CACTUS_CELL }
    })
  }, [])
  return (
    <group>
      {squares.map((q) => (
        <CactusSquare key={q.key} parts={parts} spots={q.spots} cx={q.cx} cz={q.cz} />
      ))}
    </group>
  )
}

export function AsetMadinah() {
  return (
    <group>
      {LANDMARKS.map((l) => (l.kind === 'latar' ? <Backdrop key={l.id} l={l} /> : <Site key={l.id} l={l} />))}
      <Cacti />
    </group>
  )
}

for (const l of LANDMARKS) if (l.kind !== 'latar') useGLTF.preload(l.farModel ?? l.model)
useGLTF.preload(CACTUS_MODEL)
