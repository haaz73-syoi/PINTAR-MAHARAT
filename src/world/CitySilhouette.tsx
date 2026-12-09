import { useMemo } from 'react'
import * as THREE from 'three'
import { CITY_HEIGHT, CITY_Z } from './terrain'

/** Deterministic pseudo-random numbers so the skyline is the same every visit. */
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
  lit: boolean
}

const WALL = '#3a2f3f'
const WALL_NEAR = '#4a3a44'
const DOME_GREEN = '#2c6b5c'
const LAMP = '#ffcf85'

function Minaret({ x, z, height }: { x: number; z: number; height: number }) {
  return (
    <group position={[x, CITY_HEIGHT, z]}>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.9, 1.2, height, 10]} />
        <meshStandardMaterial color={WALL} roughness={0.9} />
      </mesh>
      {/* Balcony where the call to prayer is given, lit at dusk. */}
      <mesh position={[0, height * 0.78, 0]}>
        <cylinderGeometry args={[1.5, 1.5, 0.5, 12]} />
        <meshStandardMaterial color={WALL_NEAR} roughness={0.9} />
      </mesh>
      <mesh position={[0, height * 0.72, 0]}>
        <torusGeometry args={[1.25, 0.12, 6, 16]} />
        <meshBasicMaterial color={LAMP} toneMapped={false} />
      </mesh>
      <mesh position={[0, height + 0.9, 0]}>
        <coneGeometry args={[0.8, 2.4, 10]} />
        <meshStandardMaterial color={DOME_GREEN} roughness={0.6} />
      </mesh>
    </group>
  )
}

export function CitySilhouette() {
  const houses = useMemo<House[]>(() => {
    const rand = seeded(7)
    const list: House[] = []
    for (let i = 0; i < 70; i++) {
      const angle = rand() * Math.PI * 2
      const radius = 14 + rand() * 38
      const x = Math.cos(angle) * radius * 1.4
      const z = CITY_Z + Math.sin(angle) * radius * 0.6
      list.push({ x, z, w: 3 + rand() * 5, d: 3 + rand() * 5, h: 2.5 + rand() * 5, lit: rand() > 0.45 })
    }
    return list
  }, [])

  const lampGeometry = useMemo(() => new THREE.PlaneGeometry(0.6, 0.9), [])

  return (
    <group>
      {/* The great mosque at the heart of the city. */}
      <group position={[0, CITY_HEIGHT, CITY_Z]}>
        <mesh position={[0, 4, 0]}>
          <boxGeometry args={[30, 8, 22]} />
          <meshStandardMaterial color={WALL_NEAR} roughness={0.9} />
        </mesh>
        <mesh position={[0, 8, 0]}>
          <cylinderGeometry args={[6.2, 6.2, 3, 24]} />
          <meshStandardMaterial color={WALL_NEAR} roughness={0.9} />
        </mesh>
        <mesh position={[0, 9.5, 0]}>
          <sphereGeometry args={[6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={DOME_GREEN} roughness={0.5} metalness={0.1} />
        </mesh>
        <mesh position={[0, 16.4, 0]}>
          <coneGeometry args={[0.35, 2, 8]} />
          <meshBasicMaterial color={LAMP} toneMapped={false} />
        </mesh>
        {/* Arched windows glowing along the front wall. */}
        {[-12, -8, -4, 0, 4, 8, 12].map((x) => (
          <mesh key={x} position={[x, 3.6, 11.05]}>
            <planeGeometry args={[1.4, 3]} />
            <meshBasicMaterial color={LAMP} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <Minaret x={-17} z={CITY_Z - 9} height={22} />
      <Minaret x={17} z={CITY_Z - 9} height={22} />
      <Minaret x={-17} z={CITY_Z + 9} height={18} />
      <Minaret x={17} z={CITY_Z + 9} height={18} />

      {houses.map((h, i) => (
        <group key={i} position={[h.x, CITY_HEIGHT, h.z]}>
          <mesh position={[0, h.h / 2, 0]}>
            <boxGeometry args={[h.w, h.h, h.d]} />
            <meshStandardMaterial color={WALL} roughness={0.95} />
          </mesh>
          {h.lit && (
            <mesh geometry={lampGeometry} position={[h.w * 0.2, h.h * 0.55, h.d / 2 + 0.02]}>
              <meshBasicMaterial color={LAMP} toneMapped={false} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  )
}
