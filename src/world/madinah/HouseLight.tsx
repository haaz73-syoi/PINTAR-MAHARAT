import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HOUSE_ROOMS, houseAt, houseToWorld } from './layout'
import { playerLevel, playerPosition } from './playerState'
import type { Phase } from './worldStore'

/** How bright the room light is: soft by day (the sun only comes in by the windows), warm at night. */
const POWER: Record<Phase, number> = { day: 14, dusk: 20, night: 26 }

/**
 * One warm light for the house the player is in, hung in the middle of the room on the
 * player's floor (the lamps there glow; this is the light they give). Outside, it fades out.
 * A single light that moves keeps every material's shader the same everywhere.
 */
export function HouseLight({ phase }: { phase: Phase }) {
  const ref = useRef<THREE.PointLight>(null)
  useFrame((_, rawDt) => {
    const l = ref.current
    if (!l) return
    const dt = Math.min(rawDt, 0.05)
    const h = houseAt(playerPosition.x, playerPosition.z)
    const want = h ? POWER[phase] : 0
    l.intensity += (want - l.intensity) * (1 - Math.exp(-dt * 5))
    if (!h) return
    if (playerLevel.value === 1 && h.upper) {
      const [x, z] = houseToWorld(h, h.upper.x, h.upper.z)
      l.position.set(x, h.H + 2.1, z)
    } else {
      const r = HOUSE_ROOMS[h.i]
      // Halfway between the middle of the house and the player: the room they are in.
      l.position.set((r.x + playerPosition.x) / 2, Math.min(2.3, h.H - 0.8), (r.z + playerPosition.z) / 2)
    }
  })
  return <pointLight ref={ref} color="#ffc47e" intensity={0} distance={11} decay={1.4} />
}
