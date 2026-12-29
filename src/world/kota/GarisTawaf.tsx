import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { playerPosition } from '../madinah/playerState'
import type { City } from './masuk'
import { countRounds, HAJAR, KAABAH, leaveTawaf, useTawaf } from './tawaf'

/** Counts the traveller's rounds, and shows on the marble where each begins: a thin gold line out from the corner of the Black Stone. */
export function Tawaf({ city }: { city: City }) {
  const shown = useTawaf((s) => s.stage !== 'away' && s.stage !== 'done')
  useEffect(() => leaveTawaf, [])
  useFrame(() => {
    const { x, z } = playerPosition
    countRounds(x, z, city.here.mosque(x, z))
  })
  const line = useMemo(() => {
    const dx = HAJAR.x - KAABAH.x
    const dz = HAJAR.z - KAABAH.z
    const d = Math.hypot(dx, dz)
    const [from, to] = [d + 0.95, d + 9.2]
    const g = new THREE.PlaneGeometry(to - from, 0.13).rotateX(-Math.PI / 2).translate((from + to) / 2, 0, 0)
    const m = new THREE.MeshBasicMaterial({ color: '#c9963f', transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    const mesh = new THREE.Mesh(g, m)
    mesh.name = 'garis-hajar-aswad'
    mesh.position.set(KAABAH.x, city.here.ground(HAJAR.x + (dx / d) * 3, HAJAR.z + (dz / d) * 3) + 0.062, KAABAH.z)
    mesh.rotation.y = -Math.atan2(dz, dx)
    return mesh
  }, [city])
  useEffect(
    () => () => {
      line.geometry.dispose()
      ;(line.material as THREE.Material).dispose()
    },
    [line],
  )
  return <primitive object={line} visible={shown} />
}
