import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { cityMaterials, scaleUV } from './stone'
import { archShape, domeProfile, finialProfile, merlonGeometry } from './shapes'

/** Edges as [x1, z1, x2, z2] in local space; merlons are set along each. */
export function Crenellation({ edges, y, size = 0.9, gap = 0.35 }: { edges: [number, number, number, number][]; y: number; size?: number; gap?: number }) {
  const mats = cityMaterials()
  const ref = useRef<THREE.InstancedMesh>(null)
  const geometry = useMemo(() => merlonGeometry(size, size * 1.25, 0.35), [size])
  const placements = useMemo(() => {
    const list: { x: number; z: number; rot: number }[] = []
    for (const [x1, z1, x2, z2] of edges) {
      const len = Math.hypot(x2 - x1, z2 - z1)
      const n = Math.floor(len / (size + gap))
      const rot = -Math.atan2(z2 - z1, x2 - x1)
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n
        list.push({ x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t, rot })
      }
    }
    return list
  }, [edges, size, gap])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    placements.forEach((p, i) => {
      q.setFromAxisAngle(up, p.rot)
      m.compose(new THREE.Vector3(p.x, y, p.z), q, new THREE.Vector3(1, 1, 1))
      ref.current!.setMatrixAt(i, m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [placements, y])

  return <instancedMesh ref={ref} args={[geometry, mats.stoneWarm, placements.length]} castShadow />
}

/** A pointed dome on a drum, with lit windows round the drum and a golden finial. */
export function Dome({ radius, height, drum, gilded = false, windows = 12 }: { radius: number; height: number; drum: number; gilded?: boolean; windows?: number }) {
  const mats = cityMaterials()
  const domeGeo = useMemo(() => {
    const g = new THREE.LatheGeometry(domeProfile(radius, height), 48)
    return scaleUV(g, Math.PI * 2 * radius, height * 1.6)
  }, [radius, height])
  const drumGeo = useMemo(() => scaleUV(new THREE.CylinderGeometry(radius * 1.02, radius * 1.05, drum, 48, 1, true), Math.PI * 2 * radius, drum), [radius, drum])
  const ringGeo = useMemo(() => new THREE.TorusGeometry(radius * 1.04, radius * 0.035, 8, 64), [radius])
  const windowGeo = useMemo(() => {
    const w = (Math.PI * 2 * radius) / windows * 0.38
    const g = new THREE.ShapeGeometry(archShape(w, drum * 0.32), 6)
    g.translate(0, -drum * 0.3, 0)
    return g
  }, [radius, drum, windows])
  const finialGeo = useMemo(() => new THREE.LatheGeometry(finialProfile(radius * 0.38), 16), [radius])

  const tip = height * 1.18
  return (
    <group>
      <mesh geometry={drumGeo} material={mats.stoneWarm} position={[0, drum / 2, 0]} castShadow receiveShadow />
      <mesh geometry={ringGeo} material={mats.gold} position={[0, drum, 0]} rotation-x={Math.PI / 2} />
      {Array.from({ length: windows }, (_, i) => {
        const a = (i / windows) * Math.PI * 2
        return (
          <mesh
            key={i}
            geometry={windowGeo}
            material={mats.lamp}
            position={[Math.sin(a) * radius * 1.055, drum / 2, Math.cos(a) * radius * 1.055]}
            rotation-y={a}
          />
        )
      })}
      <mesh geometry={domeGeo} material={gilded ? mats.goldDome : mats.stoneWarm} position={[0, drum, 0]} castShadow />
      <group position={[0, drum + tip - 0.05, 0]}>
        <mesh geometry={finialGeo} material={mats.gold} />
        <Crescent size={radius * 0.32} y={radius * 0.38 * 1.8} />
      </group>
    </group>
  )
}

export function Crescent({ size, y }: { size: number; y: number }) {
  const mats = cityMaterials()
  const geo = useMemo(() => new THREE.TorusGeometry(size * 0.5, size * 0.11, 8, 24, Math.PI * 1.45), [size])
  return <mesh geometry={geo} material={mats.gold} position={[0, y + size * 0.45, 0]} rotation-z={Math.PI / 2 + Math.PI * 0.275} />
}

/** A minaret: square base, octagonal shaft, two lit balconies, gilded cap. */
export function Minaret({ height, base = 2.6 }: { height: number; base?: number }) {
  const mats = cityMaterials()
  const parts = useMemo(() => {
    const baseH = height * 0.28
    const shaftH = height * 0.36
    const upperH = height * 0.16
    const r = base * 0.36
    const shaft = scaleUV(new THREE.CylinderGeometry(r, r * 1.08, shaftH, 8), Math.PI * 2 * r, shaftH)
    const upper = scaleUV(new THREE.CylinderGeometry(r * 0.78, r * 0.82, upperH, 8), Math.PI * 2 * r, upperH)
    const corbel = (rad: number) =>
      new THREE.LatheGeometry(
        [new THREE.Vector2(rad * 0.7, 0), new THREE.Vector2(rad * 0.82, 0.25), new THREE.Vector2(rad * 1.0, 0.55), new THREE.Vector2(rad * 1.28, 0.8), new THREE.Vector2(rad * 1.3, 1.0), new THREE.Vector2(rad * 0.7, 1.0)],
        24,
      )
    const rail = (rad: number) => new THREE.CylinderGeometry(rad * 1.26, rad * 1.26, 0.55, 24, 1, true)
    const lampRing = (rad: number) => new THREE.TorusGeometry(rad * 1.1, 0.07, 6, 32)
    const cap = new THREE.LatheGeometry(domeProfile(r * 0.95, r * 1.6, 0.18, 0.35), 24)
    const finial = new THREE.LatheGeometry(finialProfile(r * 0.55), 12)
    const slitW = r * 0.45
    const slit = new THREE.ShapeGeometry(archShape(slitW, slitW * 1.5), 4)
    return { baseH, shaftH, upperH, r, shaft, upper, corbel, rail, lampRing, cap, finial, slit, slitW }
  }, [height, base])
  const { baseH, shaftH, upperH, r } = parts
  const baseGeo = useMemo(() => {
    const g = new THREE.BoxGeometry(base, baseH, base)
    return scaleUV(g, base, baseH)
  }, [base, baseH])
  const balcony1 = baseH + shaftH
  const balcony2 = balcony1 + 1 + upperH

  return (
    <group>
      <mesh geometry={baseGeo} material={mats.stone} position={[0, baseH / 2, 0]} castShadow receiveShadow />
      <mesh material={mats.stoneWarm} position={[0, baseH + 0.15, 0]} castShadow>
        <boxGeometry args={[base * 1.08, 0.3, base * 1.08]} />
      </mesh>
      <mesh geometry={parts.shaft} material={mats.stone} position={[0, baseH + shaftH / 2, 0]} castShadow />
      {[0.35, 0.7].map((t) => (
        <mesh key={t} geometry={parts.slit} material={mats.lampSoft} position={[0, baseH + shaftH * t, r * 0.98]} />
      ))}
      <mesh geometry={parts.corbel(r)} material={mats.stoneWarm} position={[0, balcony1 - 1, 0]} castShadow />
      <mesh geometry={parts.rail(r)} material={mats.stoneWarm} position={[0, balcony1 + 0.27, 0]} />
      <mesh geometry={parts.lampRing(r)} material={mats.lamp} position={[0, balcony1 + 0.6, 0]} rotation-x={Math.PI / 2} />
      <mesh geometry={parts.upper} material={mats.stone} position={[0, balcony1 + upperH / 2, 0]} castShadow />
      <mesh geometry={parts.corbel(r * 0.8)} material={mats.stoneWarm} position={[0, balcony2 - 1, 0]} castShadow />
      <mesh geometry={parts.rail(r * 0.8)} material={mats.stoneWarm} position={[0, balcony2 + 0.27, 0]} />
      <mesh geometry={parts.lampRing(r * 0.8)} material={mats.lamp} position={[0, balcony2 + 0.6, 0]} rotation-x={Math.PI / 2} />
      <mesh material={mats.stoneWarm} position={[0, balcony2 + 1.1, 0]} castShadow>
        <cylinderGeometry args={[r * 0.6, r * 0.62, 2.2, 8]} />
      </mesh>
      <mesh geometry={parts.cap} material={mats.goldDome} position={[0, balcony2 + 2.2, 0]} castShadow />
      <group position={[0, balcony2 + 2.2 + r * 1.6 * 1.3, 0]}>
        <mesh geometry={parts.finial} material={mats.gold} />
        <Crescent size={r * 0.6} y={r * 0.55 * 1.8} />
      </group>
    </group>
  )
}
