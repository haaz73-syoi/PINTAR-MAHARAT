import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { playerPosition } from '../madinah/playerState'
import { useLowQuality } from '../madinah/worldStore'
import { useGambar } from '../gambar'

/*
 * Olive trees: one tree built in Blender (tools/blender/zaitun/zaitun.py), drawn many times. Near ones in
 * full; the rest with a sixth of the triangles, cell by cell, so those out of view cost nothing.
 */
const MODEL = '/models/alam/zaitun.glb'
const PICTURES = { leaf: '/textures/kota/zaitun_daun.webp', bark: '/textures/kota/zaitun_batang.webp' }
const NEAR = { high: 34, low: 16 }
const CELL = 60

export function Zaitun({ list }: { list: [x: number, z: number, size: number][] }) {
  const low = useLowQuality()
  const { scene } = useGLTF(MODEL)
  const pics = useGambar(PICTURES)
  const parts = useMemo(() => {
    const leaf = pics.leaf.clone()
    leaf.colorSpace = THREE.SRGBColorSpace
    leaf.flipY = false
    leaf.anisotropy = 4
    leaf.needsUpdate = true
    const bark = pics.bark.clone()
    bark.colorSpace = THREE.SRGBColorSpace
    bark.wrapS = bark.wrapT = THREE.RepeatWrapping
    bark.anisotropy = 4
    bark.needsUpdate = true
    const trunk = new THREE.MeshStandardMaterial({ map: bark, vertexColors: true, roughness: 0.95 })
    const crown = new THREE.MeshStandardMaterial({ map: leaf, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.7 })
    crown.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader
        // The crown is lit as one round mass, whichever side of a leaf is seen.
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
        // Sparse leaves fade away in the smaller pictures: far off the cut is gentler.
        .replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1.0 + 0.9 * smoothstep(12.0, 60.0, length(vViewPosition));\n#include <alphatest_fragment>')
        // Light shines through the leaves a little.
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.05, 0.06, 0.02);')
    }
    const geo = (name: string) => (scene.getObjectByName(name) as THREE.Mesh).geometry
    return [
      { mat: trunk, near: geo('batang'), far: geo('batang-jauh') },
      { mat: crown, near: geo('daun'), far: geo('daun-jauh') },
    ]
  }, [scene, pics])
  useEffect(
    () => () => {
      for (const p of parts) {
        p.mat.map?.dispose()
        p.mat.dispose()
      }
    },
    [parts],
  )
  const { matrices, cells } = useMemo(() => {
    const o = new THREE.Object3D()
    const matrices = list.map(([x, z, size], i) => {
      o.position.set(x, 0, z)
      o.rotation.set(0, i * 2.1, 0)
      const wide = size * (0.94 + ((i * 29) % 11) / 80)
      o.scale.set(wide, size * (0.92 + ((i * 17) % 9) / 60), wide)
      o.updateMatrix()
      return o.matrix.clone()
    })
    const by = new Map<string, number[]>()
    list.forEach(([x, z], i) => {
      const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`
      by.set(k, [...(by.get(k) ?? []), i])
    })
    return { matrices, cells: [...by.values()] }
  }, [list])
  const near = useRef<(THREE.InstancedMesh | null)[]>([])
  const far = useRef<(THREE.InstancedMesh | null)[]>([])
  const next = useRef(0)
  useFrame(({ clock }) => {
    const wait = next.current - clock.elapsedTime
    if (wait > 0 && wait <= 0.5) return
    next.current = clock.elapsedTime + 0.5
    const reach = NEAR[low ? 'low' : 'high']
    const close = list.map(([x, z]) => Math.hypot(x - playerPosition.x, z - playerPosition.z) < reach)
    const fill = (mesh: THREE.InstancedMesh | null, ids: number[]) => {
      if (!mesh) return
      ids.forEach((i, n) => mesh.setMatrixAt(n, matrices[i]))
      mesh.count = ids.length
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    const all = list.map((_, i) => i)
    parts.forEach((_, k) => {
      fill(near.current[k], all.filter((i) => close[i]))
      cells.forEach((cell, c) => fill(far.current[c * 2 + k], cell.filter((i) => !close[i])))
    })
  })
  return (
    <group name="zaitun">
      {parts.map((p, k) => (
        <instancedMesh key={k} ref={(m) => void (near.current[k] = m)} args={[p.near, p.mat, list.length]} castShadow receiveShadow />
      ))}
      {cells.flatMap((cell, c) =>
        parts.map((p, k) => <instancedMesh key={`${c}-${k}`} ref={(m) => void (far.current[c * 2 + k] = m)} args={[p.far, p.mat, cell.length]} castShadow receiveShadow />),
      )}
    </group>
  )
}
