import { useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { MOUNTAINS, SURFACES, Surface, lowHills, type Mountain } from './medan'
import { ROCK_TEX, rockMaterial, type RockTex } from './gunungMaterial'
import { useWorldReady } from './ready'
import { useLowQuality } from './worldStore'
import { useGambar } from '../gambar'
import { Diam } from '../jaga'

/** Jabal Uhud, Jabal Sila' and the low hills: seen from the town, and climbed (medan.ts). */
function Peak({ id, material }: { id: Mountain; material: THREE.Material }) {
  const { model, at } = MOUNTAINS[id]
  const { scene } = useGLTF(model)
  const { geometry, matrix } = useMemo(() => {
    let mesh: THREE.Mesh | null = null
    scene.updateMatrixWorld(true)
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh
    })
    const found = mesh! as THREE.Mesh
    return { geometry: found.geometry, matrix: new THREE.Matrix4().makeTranslation(...at).multiply(found.matrixWorld) }
  }, [scene, at])
  useEffect(() => {
    SURFACES[id] ??= new Surface(geometry, matrix, id === 'uhud' ? 40 : 16)
  }, [id, geometry, matrix])
  return <mesh geometry={geometry} material={material} matrix={matrix} matrixAutoUpdate={false} receiveShadow />
}

/** The horizon hills: one earth colour, as the vertices of the mountains carry theirs. */
function LowHills({ material }: { material: THREE.Material }) {
  const list = useMemo(() => {
    const c = new THREE.Color('#7d4f3c')
    return lowHills().map(({ geometry }) => {
      const n = geometry.getAttribute('position').count
      geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => c.toArray()[i % 3]), 3))
      return geometry
    })
  }, [])
  return list.map((g, i) => <mesh key={i} geometry={g} material={material} receiveShadow />)
}

export function Gunung() {
  const low = useLowQuality()
  const tex = useGambar(ROCK_TEX) as RockTex
  const material = useMemo(() => rockMaterial(tex, low), [tex, low])
  useEffect(() => () => material.dispose(), [material])
  // The mountains are fetched once the town has opened, and kept.
  const opened = useWorldReady((s) => s.opened)
  return (
    <group>
      <LowHills material={material} />
      {opened && (
        <Suspense fallback={null}>
          <Diam url={MOUNTAINS.uhud.model}>
            <Peak id="uhud" material={material} />
          </Diam>
          <Diam url={MOUNTAINS.sila.model}>
            <Peak id="sila" material={material} />
          </Diam>
        </Suspense>
      )}
    </group>
  )
}

/** Test builds only: which mountains are there to stand on. */
if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiGunung?: () => string[] }).__rawiGunung = () => Object.keys(SURFACES)
