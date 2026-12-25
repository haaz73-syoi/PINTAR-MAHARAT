import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { lessMotion } from '../../app/settings'

/*
 * A small cut emerald in gold over the head of the one to see next: the same stone that marks the way on
 * the compass and the maps. It shows only from nearby, or when the player asks to be shown.
 */
const T = 0.17
const L = 0.115
const permata = (() => {
  // Two four-sided points, base to base.
  const g = new THREE.OctahedronGeometry(1, 0).scale(L, T, L)
  g.computeVertexNormals()
  return g
})()
const cincin = new THREE.TorusGeometry(L * 0.74, 0.011, 8, 4).rotateX(Math.PI / 2).rotateY(0)
const hijau = new THREE.MeshStandardMaterial({ color: '#0f9a63', emissive: '#0b7a4d', emissiveIntensity: 0.75, roughness: 0.18, metalness: 0.1, flatShading: true })
const emas = new THREE.MeshStandardMaterial({ color: '#e7bf6b', emissive: '#7a5418', emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.75 })

export function Penanda({ di }: { di: () => { x: number; y: number; z: number } | null }) {
  const ref = useRef<THREE.Group>(null)
  const saiz = useRef(0)
  useFrame(({ clock }, dt) => {
    const g = ref.current
    if (!g) return
    const p = di()
    const s = (saiz.current += ((p ? 1 : 0) - saiz.current) * Math.min(1, dt * 7))
    g.visible = s > 0.02
    if (p) {
      const tenang = lessMotion()
      g.position.set(p.x, p.y + (tenang ? 0 : Math.sin(clock.elapsedTime * 2.1) * 0.045), p.z)
      g.rotation.y = tenang ? 0.4 : clock.elapsedTime * 0.9
    }
    g.scale.setScalar(s)
  })
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={permata} material={hijau} />
      <mesh geometry={cincin} material={emas} />
    </group>
  )
}
