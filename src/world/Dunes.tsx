import { useMemo } from 'react'
import * as THREE from 'three'
import { terrainHeight } from './terrain'

const SIZE = 640
const SEGMENTS = 320

const SAND_LOW = new THREE.Color('#8f5a36')
const SAND_MID = new THREE.Color('#c98f4e')
const SAND_HIGH = new THREE.Color('#e8bb7c')

export function Dunes() {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS)
    geo.rotateX(-Math.PI / 2)
    geo.translate(0, 0, -SIZE / 2 + 60)

    const pos = geo.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const h = terrainHeight(x, z)
      pos.setY(i, h)
      // Troughs hold shadow, crests catch the last light.
      const t = Math.min(1, Math.max(0, h / 11))
      if (t < 0.5) c.lerpColors(SAND_LOW, SAND_MID, t * 2)
      else c.lerpColors(SAND_MID, SAND_HIGH, (t - 0.5) * 2)
      colors.set([c.r, c.g, c.b], i * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [])

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.96} metalness={0} />
    </mesh>
  )
}
