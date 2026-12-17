import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { MASJID_LAMPS, POST } from './masjidLamps'
import type { Phase } from './worldStore'

/*
 * The lamp posts round the masjid, built in three.js: a stone base, a slim bronze pole and a
 * glass lantern. From dusk the lanterns glow and each throws a warm pool of light on the
 * ground. The pools are drawn (an additive disc), not lit, so thirty posts cost no more
 * than one draw call each for posts, glass, halos and pools.
 */

const GLOW: Record<Phase, number> = { day: 0, dusk: 0.45, night: 0.7 }
const POOL_SIZE = 13

function radial(stops: [number, string][]) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, colour] of stops) r.addColorStop(at, colour)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Instances({
  geometry,
  material,
  place,
}: {
  geometry: THREE.BufferGeometry
  material: THREE.Material
  place: (m: THREE.Matrix4, x: number, z: number) => void
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    MASJID_LAMPS.forEach(([x, z], i) => {
      place(m, x, z)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [place])
  return <instancedMesh ref={ref} args={[geometry, material, MASJID_LAMPS.length]} frustumCulled={false} />
}

const at = (y: number) => (m: THREE.Matrix4, x: number, z: number) => m.makeTranslation(x, y, z)

export function MasjidLamps({ phase }: { phase: Phase }) {
  const glow = GLOW[phase]
  const parts = useMemo(() => {
    const stone = new THREE.MeshStandardMaterial({ color: '#cdbb9b', roughness: 0.9 })
    const bronze = new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 0.45, metalness: 0.7 })
    const glass = new THREE.MeshStandardMaterial({ name: 'lamp-glass', color: '#ffe2b0', emissive: '#ffb45e', roughness: 0.3, transparent: true, opacity: 0.92 })
    const halo = new THREE.MeshBasicMaterial({
      name: 'lamp-glow',
      map: radial([
        [0, 'rgb(255 236 196 / 1)'],
        [0.2, 'rgb(255 196 112 / 0.7)'],
        [0.55, 'rgb(255 160 70 / 0.15)'],
        [1, 'rgb(255 140 50 / 0)'],
      ]),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
    const pool = new THREE.MeshBasicMaterial({
      name: 'lamp-glow',
      map: radial([
        [0, 'rgb(255 200 130 / 0.55)'],
        [0.35, 'rgb(255 180 100 / 0.3)'],
        [0.75, 'rgb(255 160 80 / 0.08)'],
        [1, 'rgb(255 150 70 / 0)'],
      ]),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
    const L = POST.lantern
    return {
      stone,
      bronze,
      glass,
      halo,
      pool,
      base: new THREE.BoxGeometry(POST.base, POST.baseH, POST.base),
      pole: new THREE.CylinderGeometry(POST.pole * 0.4, POST.pole * 0.5, POST.height - POST.baseH - L, 8),
      frame: new THREE.CylinderGeometry(L * 0.62, L * 0.5, 0.08, 8),
      cap: new THREE.ConeGeometry(L * 0.62, L * 0.5, 8),
      lantern: new THREE.CylinderGeometry(L * 0.42, L * 0.34, L, 8),
      haloQuad: new THREE.PlaneGeometry(2.6, 2.6),
      poolQuad: new THREE.PlaneGeometry(POOL_SIZE, POOL_SIZE).rotateX(-Math.PI / 2),
    }
  }, [])
  useEffect(
    () => () => {
      for (const v of Object.values(parts)) {
        const d = v as { dispose?: () => void; map?: THREE.Texture | null }
        d.map?.dispose()
        d.dispose?.()
      }
    },
    [parts],
  )

  // The lantern glows and its halo and pool show from dusk to dawn (set through the group,
  // so the memoised materials are not modified directly).
  const group = useRef<THREE.Group>(null)
  useEffect(() => {
    group.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m?.name === 'lamp-glass') m.emissiveIntensity = glow ? 1.2 + 1.5 * glow : 0.15
      else if (m?.name === 'lamp-glow') m.opacity = glow
    })
  }, [glow])

  const L = POST.lantern
  const top = POST.height - L
  const placers = useMemo(
    () => ({
      base: at(POST.baseH / 2),
      pole: at(POST.baseH + (top - POST.baseH) / 2),
      frame: at(top),
      lantern: at(top + L / 2),
      cap: at(top + L + 0.22),
      pool: at(0.04),
    }),
    [top, L],
  )
  // The halos always face the camera: a billboard per post would need a frame loop, so they are
  // crossed quads instead (two at right angles read as a round glow from any side).
  const haloA = useMemo(() => (m: THREE.Matrix4, x: number, z: number) => m.makeTranslation(x, top + L / 2, z), [top, L])
  const haloB = useMemo(() => (m: THREE.Matrix4, x: number, z: number) => m.makeRotationY(Math.PI / 2).setPosition(x, top + L / 2, z), [top, L])

  return (
    <group ref={group}>
      <Instances geometry={parts.base} material={parts.stone} place={placers.base} />
      <Instances geometry={parts.pole} material={parts.bronze} place={placers.pole} />
      <Instances geometry={parts.frame} material={parts.bronze} place={placers.frame} />
      <Instances geometry={parts.cap} material={parts.bronze} place={placers.cap} />
      <Instances geometry={parts.lantern} material={parts.glass} place={placers.lantern} />
      {glow > 0 && (
        <>
          <Instances geometry={parts.haloQuad} material={parts.halo} place={haloA} />
          <Instances geometry={parts.haloQuad} material={parts.halo} place={haloB} />
          <Instances geometry={parts.poolQuad} material={parts.pool} place={placers.pool} />
        </>
      )}
    </group>
  )
}
