import { useMemo } from 'react'
import * as THREE from 'three'
import { terrainHeight } from './terrain'

const TRUNK = '#4e3524'
const FROND = '#46602f'
const FROND_COUNT = 11

/**
 * One frond: a tapering leaf strip that arches up and droops at the tip,
 * folded along its spine like a real date-palm leaf.
 */
function makeFrondGeometry(length: number) {
  const steps = 10
  const positions: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = t * length
    const y = Math.sin(t * Math.PI * 0.85) * length * 0.32 - t * t * length * 0.35
    const half = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.55 + 0.04
    const fold = half * 0.45
    positions.push(x, y, 0) // spine
    positions.push(x, y - fold, half) // one blade
    positions.push(x, y - fold, -half) // other blade
    if (i < steps) {
      const a = i * 3
      const b = a + 3
      indices.push(a, a + 1, b + 1, a, b + 1, b, a, b, b + 2, a, b + 2, a + 2)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** A date palm: a gently curved, tapering trunk and a crown of arching fronds. */
export function Palm({ x, z, height = 7, lean = 0.15, seed = 0 }: { x: number; z: number; height?: number; lean?: number; seed?: number }) {
  const y = terrainHeight(x, z)

  const trunk = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(lean * height * 0.15, height * 0.55, 0),
      new THREE.Vector3(lean * height, height, 0),
    )
    const geo = new THREE.TubeGeometry(curve, 16, 0.32, 8, false)
    // Taper the trunk towards the crown.
    const pos = geo.attributes.position
    const centre = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      const ring = Math.floor(i / 9) / 16
      curve.getPoint(Math.min(1, ring), centre)
      const k = 1 - ring * 0.45
      pos.setXYZ(i, centre.x + (pos.getX(i) - centre.x) * k, pos.getY(i), centre.z + (pos.getZ(i) - centre.z) * k)
    }
    geo.computeVertexNormals()
    return { geo, top: curve.getPoint(1) }
  }, [height, lean])

  const frond = useMemo(() => makeFrondGeometry(height * 0.5), [height])

  return (
    <group position={[x, y - 0.2, z]} rotation={[0, seed, 0]}>
      <mesh geometry={trunk.geo} castShadow>
        <meshStandardMaterial color={TRUNK} roughness={1} />
      </mesh>
      <group position={trunk.top}>
        {Array.from({ length: FROND_COUNT }, (_, i) => (
          <mesh
            key={i}
            geometry={frond}
            rotation={[0, (i / FROND_COUNT) * Math.PI * 2 + (i % 3) * 0.2, (i % 2) * 0.25 - 0.1]}
            castShadow
          >
            <meshStandardMaterial color={FROND} roughness={0.85} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
