/* Barq's head and neck as plain triangles (posed, coloured), for the ride icon: tools/blender/hud/ikon.py. */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

async function head(url: string, clip: string, low: number) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
  const mixer = new THREE.AnimationMixer(gltf.scene)
  mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, clip)).play()
  mixer.update(0.01)
  gltf.scene.updateMatrixWorld(true)
  const out: { name: string; material: string; v: number[][]; f: number[][] }[] = []
  const p = new THREE.Vector3()
  gltf.scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (!m.isMesh) return
    const g = m.geometry
    const { color, uv } = g.attributes
    const seen = new Map<number, number>()
    const v: number[][] = []
    const f: number[][] = []
    const at = (i: number) => {
      m.getVertexPosition(i, p)
      return p.applyMatrix4(m.matrixWorld).toArray()
    }
    const all = Array.from({ length: g.attributes.position.count }, (_, i) => at(i))
    const idx = g.index ? Array.from(g.index.array) : all.map((_, i) => i)
    for (let i = 0; i < idx.length; i += 3) {
      const t = [idx[i], idx[i + 1], idx[i + 2]]
      if (t.every((k) => all[k][2] < low)) continue
      f.push(
        t.map((k) => {
          if (!seen.has(k)) {
            seen.set(k, v.length)
            const mat = m.material as THREE.MeshStandardMaterial
            const c = color ? [color.getX(k), color.getY(k), color.getZ(k)] : mat.color.toArray()
            v.push([...all[k], ...c, uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0])
          }
          return seen.get(k)!
        }),
      )
    }
    if (f.length) out.push({ name: m.name, material: (m.material as THREE.Material).name, v, f })
  })
  return out
}
Object.assign(window, { kepala: head })
