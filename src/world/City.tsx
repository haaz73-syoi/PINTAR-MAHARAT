import { useMemo } from 'react'
import * as THREE from 'three'
import { CITY_HEIGHT, CITY_Z } from './terrain'
import { GreatMosque } from './architecture/GreatMosque'
import { cityMaterials, stoneBox } from './architecture/stone'
import { archShape, domeProfile } from './architecture/shapes'

/** Deterministic pseudo-random numbers so the city is the same every visit. */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

interface House {
  x: number
  z: number
  w: number
  d: number
  h: number
  rot: number
  windows: number
  dome: boolean
}

function Houses() {
  const mats = cityMaterials()
  const houses = useMemo<House[]>(() => {
    const rand = seeded(7)
    const list: House[] = []
    while (list.length < 90) {
      const angle = rand() * Math.PI * 2
      const radius = 40 + rand() * 50
      const x = Math.cos(angle) * radius * 1.5
      const z = Math.sin(angle) * radius * 0.75
      // Keep the view of the mosque's face clear.
      if (z > 18 && Math.abs(x) < 50) continue
      list.push({
        x,
        z,
        w: 5 + rand() * 7,
        d: 5 + rand() * 7,
        h: 3.5 + rand() * 6,
        rot: (rand() - 0.5) * 0.25,
        windows: Math.floor(rand() * 3),
        dome: rand() > 0.82,
      })
    }
    return list
  }, [])
  const windowGeo = useMemo(() => new THREE.ShapeGeometry(archShape(0.7, 0.8), 4), [])
  const domeGeo = useMemo(() => new THREE.LatheGeometry(domeProfile(1, 1, 0.05, 0.1, 12), 16), [])

  return (
    <>
      {houses.map((h, i) => (
        <group key={i} position={[h.x, 0, h.z]} rotation-y={h.rot}>
          <mesh geometry={stoneBox(h.w, h.h, h.d)} material={i % 3 ? mats.stone : mats.stoneShade} position={[0, h.h / 2, 0]} castShadow receiveShadow />
          <mesh geometry={stoneBox(h.w + 0.3, 0.5, h.d + 0.3)} material={mats.stoneWarm} position={[0, h.h + 0.1, 0]} castShadow />
          {Array.from({ length: h.windows }, (_, k) => (
            <mesh key={k} geometry={windowGeo} material={mats.lampSoft} position={[(k - (h.windows - 1) / 2) * 1.8, h.h * 0.45, h.d / 2 + 0.03]} />
          ))}
          {h.dome && <mesh geometry={domeGeo} material={mats.stoneWarm} position={[0, h.h + 0.35, 0]} scale={Math.min(h.w, h.d) * 0.32} castShadow />}
        </group>
      ))}
    </>
  )
}

export function City() {
  return (
    <group position={[0, CITY_HEIGHT, CITY_Z]}>
      <GreatMosque />
      <Houses />
    </group>
  )
}
