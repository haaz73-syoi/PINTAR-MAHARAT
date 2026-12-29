import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Done, Job, Woven } from './jauh.worker'
import { useWorldReady } from './madinah/ready'

/*
 * What stands far off is drawn with fewer triangles. Once the world has opened, lighter versions of every
 * heavy model that does not change shape are worked out on a thread of their own (jauh.worker.ts), and a
 * version is used only from where its difference is smaller than one point of the screen. They share their
 * points with the full model, so they cost almost no memory and nothing to download.
 * A mesh with `userData.penuh` always stays as it is (the traveller, who is never far).
 */

/** How far a point of each version may stray, metres. */
const ERRORS = [0.02, 0.06, 0.2]
/** Limbs are thin: an animal or a person keeps closer to its shape. */
const ERRORS_ALIVE = [0.02, 0.05]
/** Smaller models are not worth the trouble. */
const HEAVY = 2400
/** Seconds between two rounds through the world, and how much of it is looked at in one frame. */
const LOOK_AGAIN = 3
const STEPS = 60

type Version = { error: number; geometry: THREE.BufferGeometry }
const versions = new WeakMap<THREE.BufferGeometry, Version[] | 'asked'>()

const corners = (g: THREE.BufferGeometry) => (g.index ?? g.getAttribute('position')).count

/** Whichever of them a model wears when it is let go, all of them are. */
function tie(all: THREE.BufferGeometry[]) {
  let busy = false
  const drop = () => {
    if (busy) return
    busy = true
    for (const g of all) g.dispose()
    busy = false
  }
  for (const g of all) g.addEventListener('dispose', drop)
}

function woven(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Woven {
  const mixed = (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute) : null
  return {
    array: a.array.slice() as Woven['array'],
    offset: mixed?.offset ?? 0,
    stride: mixed?.data.stride ?? a.itemSize,
    size: a.itemSize,
    count: a.count,
    normalized: a.normalized,
  }
}

/** Metres to one of the model's own measures. */
function scaleOf(mesh: THREE.Mesh) {
  const skinned = mesh as THREE.SkinnedMesh
  if (!skinned.isSkinnedMesh) return mesh.matrixWorld.getMaxScaleOnAxis()
  const { bones, boneInverses } = skinned.skeleton
  return new THREE.Matrix4().multiplyMatrices(bones[0].matrixWorld, boneInverses[0]).multiply(skinned.bindMatrix).getMaxScaleOnAxis()
}

interface Entry {
  mesh: THREE.Mesh
  full: THREE.BufferGeometry
}

const centre = new THREE.Vector3()

export function Jauh() {
  const entries = useRef<Entry[]>([])
  const known = useRef(new WeakMap<THREE.Mesh, THREE.BufferGeometry>())
  const worker = useRef<Worker | null>(null)
  const waiting = useRef<{ full: THREE.BufferGeometry; errors: number[] } | null>(null)
  const line = useRef<Entry[]>([])
  const round = useRef<THREE.Object3D[]>([])
  const job = useRef(0)
  const next = useRef(0)
  const turn = useRef(0)
  const opened = useWorldReady((s) => s.opened)

  useEffect(() => {
    if (!opened) return
    let w: Worker
    try {
      w = new Worker(new URL('./jauh.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      // Without it everything is simply drawn in full, as before.
      return
    }
    w.onmessage = ({ data }: MessageEvent<Done>) => {
      const asked = waiting.current
      waiting.current = null
      if (!asked || data.id !== job.current) return
      const list: Version[] = []
      data.versions.forEach((index, i) => {
        if (!index) return
        const g = new THREE.BufferGeometry()
        for (const [name, a] of Object.entries(asked.full.attributes)) g.setAttribute(name, a)
        g.setIndex(new THREE.BufferAttribute(index, 1))
        g.boundingSphere = asked.full.boundingSphere
        g.boundingBox = asked.full.boundingBox
        list.push({ error: asked.errors[i], geometry: g })
      })
      versions.set(asked.full, list)
      tie([asked.full, ...list.map((v) => v.geometry)])
    }
    w.onerror = () => {
      waiting.current = null
      worker.current = null
      w.terminate()
    }
    worker.current = w
    return () => {
      worker.current = null
      waiting.current = null
      w.terminate()
      // What was still being worked out may be asked for again.
      for (const e of entries.current) {
        if (versions.get(e.full) === 'asked') versions.delete(e.full)
        if (e.mesh.geometry !== e.full) e.mesh.geometry = e.full
      }
      entries.current = []
      line.current = []
      round.current = []
      known.current = new WeakMap()
    }
  }, [opened])

  /**
   * Goes through the world a few pieces at a time (all at once would be felt in the walk), notes the heavy
   * models in it and lines up those that have no lighter versions yet. What is hidden is left for later.
   */
  const look = (scene: THREE.Scene) => {
    const stack = round.current
    if (!stack.length) stack.push(scene)
    for (let k = 0; k < STEPS && stack.length; k++) {
      const o = stack.pop()!
      if (!o.visible || o.userData.penuh) continue
      const mesh = o as THREE.Mesh
      if (mesh.isMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh) note(mesh)
      for (const c of o.children) stack.push(c)
    }
    if (stack.length) return
    // A round is done: the heaviest go first.
    line.current.sort((a, b) => corners(a.full) - corners(b.full))
    entries.current = entries.current.filter((e) => {
      let top: THREE.Object3D = e.mesh
      while (top.parent) top = top.parent
      return top === scene
    })
  }

  const note = (mesh: THREE.Mesh) => {
    const own = known.current.get(mesh)
    const list = own && versions.get(own)
    // (The mesh may have been given another model since.)
    const same = own && (mesh.geometry === own || (Array.isArray(list) && list.some((v) => v.geometry === mesh.geometry)))
    if (same || !mesh.geometry.attributes.position || corners(mesh.geometry) < HEAVY * 3) return
    const entry = { mesh, full: mesh.geometry }
    known.current.set(mesh, mesh.geometry)
    entries.current = [...entries.current.filter((e) => e.mesh !== mesh), entry]
    if (!versions.has(entry.full) && !line.current.some((e) => e.full === entry.full)) line.current.push(entry)
  }

  const ask = ({ mesh, full }: Entry) => {
    const metres = scaleOf(mesh)
    const errors = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? ERRORS_ALIVE : ERRORS
    const looks: Job['looks'] = []
    const add = (name: string, weight: number) => {
      const a = full.getAttribute(name)
      if (a) looks.push({ data: woven(a as THREE.BufferAttribute), weight })
    }
    add('normal', 0.3)
    add('jenis', 1)
    const material = [mesh.material].flat()[0]
    if (full.getAttribute('color')) add('color', 1)
    // The owner's plain models keep their colours in a small chart: a point's place on it is its colour.
    else if (material.name.startsWith('Palette')) add('uv', 1)
    versions.set(full, 'asked')
    waiting.current = { full, errors }
    if (!full.boundingSphere) full.computeBoundingSphere()
    const message: Job = {
      id: ++job.current,
      position: woven(full.getAttribute('position') as THREE.BufferAttribute),
      looks,
      index: full.index ? (full.index.array.slice() as Uint32Array | Uint16Array) : null,
      errors: errors.map((e) => e / (metres || 1)),
    }
    worker.current!.postMessage(message, [...new Set([message.position.array.buffer, ...looks.map((l) => l.data.array.buffer), ...(message.index ? [message.index.buffer] : [])])] as Transferable[])
  }

  useFrame(({ scene, camera, gl, clock }) => {
    if (!worker.current) return
    const now = clock.elapsedTime
    if (round.current.length || now > next.current || next.current - now > LOOK_AGAIN) {
      look(scene)
      if (!round.current.length) next.current = now + LOOK_AGAIN
    } else if (!waiting.current && line.current.length) ask(line.current.pop()!)
    // How far off (metres) a stray of one metre comes to one point of the screen.
    const reach = gl.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov) / 2))
    const all = entries.current
    let changes = 0
    for (let k = Math.min(all.length, 40); k > 0 && changes < 3; k--) {
      const { mesh, full } = all[(turn.current = (turn.current + 1) % all.length)]
      const list = versions.get(full)
      // (A block of houses near by wears several materials, which only the full model has the runs for.)
      if (!Array.isArray(list) || Array.isArray(mesh.material)) continue
      const own = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? (mesh as THREE.SkinnedMesh).boundingSphere : full.boundingSphere
      if (!own) continue
      const away = centre.copy(own.center).applyMatrix4(mesh.matrixWorld).distanceTo(camera.position) - own.radius * mesh.matrixWorld.getMaxScaleOnAxis()
      let pick = full
      for (const v of list) {
        // Some give, so that nothing changes back and forth at the edge.
        const from = v.error * reach * (mesh.geometry === v.geometry ? 0.9 : 1)
        if (away > from) pick = v.geometry
      }
      if (mesh.geometry !== pick) {
        mesh.geometry = pick
        changes++
      }
    }
  })
  return null
}
