import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GATES, MASJID_LIGHTS } from './masjid'
import { OLD_LAMPS, type LampKind } from './pelita'
import { playerPosition } from './playerState'
import { V2_SITES } from './tapakV2'
import type { Phase } from './worldStore'

/*
 * The light the masjid's lanterns and gate lamps throw. Every point light in the scene is paid for
 * by every lit pixel, near or far, so the world keeps a few lights and hangs them at the lamps
 * nearest the player. The lamps themselves glow from any distance (their own meshes and sprites);
 * only the pool of light on the ground is local. A lamp that takes a light fades in.
 */

/** Lanterns inside the masjid: a soft fill by day, the main light after sunset. */
const LANTERN_POWER: Record<Phase, number> = { day: 16, dusk: 28, night: 42 }
/**
 * Gate lamps, dark by day. Soft and local (owner, 17 Dec 2026: darker nights, gentler lamps):
 * a warm pool at the doors, not a floodlight.
 */
const GATE_LAMP_POWER: Record<Phase, number> = { day: 0, dusk: 28, night: 46 }
/** Old-style lamps (pelita.ts): torches, hanging lamps, braziers; dark by day. */
const OLD_POWER: Record<LampKind, Record<Phase, number>> = {
  obor: { day: 0, dusk: 9, night: 16 },
  tiang: { day: 0, dusk: 12, night: 22 },
  api: { day: 0, dusk: 18, night: 30 },
  unggun: { day: 0, dusk: 20, night: 34 },
}
const OLD_REACH: Record<LampKind, number> = { obor: 8, tiang: 10, api: 13, unggun: 12 }
/** Where a gate lamp's light falls from, in gate space (+z is outside): just before the doors. */
const GATE_LIGHT = new THREE.Vector3(0, 4.6, 3)

interface Lamp {
  pos: THREE.Vector3
  power: number
  distance: number
  decay: number
}

/** Lights kept: enough for the lamps round any one spot. */
const POOL = { high: 4, low: 1 }

export function LampPool({ phase, low }: { phase: Phase; low: boolean }) {
  const lamps = useMemo<Lamp[]>(() => {
    const up = new THREE.Vector3(0, 1, 0)
    const list: Lamp[] = [
      ...MASJID_LIGHTS.map(([x, y, z], i) => ({ pos: new THREE.Vector3(x, y, z), power: LANTERN_POWER[phase], distance: i < 2 ? 26 : 14, decay: 1.6 })),
      ...GATES.map((g) => ({
        pos: GATE_LIGHT.clone().applyAxisAngle(up, g.rotY).add(new THREE.Vector3(g.x, 0, g.z)),
        power: GATE_LAMP_POWER[phase],
        distance: 16,
        decay: 1.8,
      })),
      // The chandeliers of the V2 places (Quba's prayer hall): lit like the masjid's lanterns.
      ...V2_SITES.flatMap((s) => s.lamps.map((pos) => ({ pos, power: LANTERN_POWER[phase], distance: 16, decay: 1.6 }))),
      ...OLD_LAMPS.map((l) => ({
        pos: new THREE.Vector3(l.flame[0], l.flame[1] + 0.25, l.flame[2]),
        power: OLD_POWER[l.kind][phase],
        distance: OLD_REACH[l.kind],
        decay: 1.7,
      })),
    ]
    return list.filter((l) => l.power > 0)
  }, [phase])
  const size = low ? POOL.low : POOL.high
  const lights = useRef<(THREE.PointLight | null)[]>([])
  const held = useRef<(Lamp | null)[]>([])
  const score = useRef<number[]>([])
  const order = useRef<number[]>([])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    // How far the player is from the edge of each lamp's reach: the smallest come first.
    const s = score.current
    const o = order.current
    s.length = o.length = lamps.length
    for (let i = 0; i < lamps.length; i++) {
      const p = lamps[i].pos
      s[i] = Math.hypot(p.x - playerPosition.x, p.z - playerPosition.z) - lamps[i].distance
      o[i] = i
    }
    o.sort((a, b) => s[a] - s[b])
    const want = o.slice(0, size).map((i) => lamps[i])
    // A lamp keeps its light while it is still wanted, so lights do not swap places.
    const h = held.current
    h.length = size
    for (let k = 0; k < size; k++) if (h[k] && !want.includes(h[k]!)) h[k] = null
    for (const l of want) {
      if (h.includes(l)) continue
      const k = h.findIndex((x) => !x)
      if (k < 0) break
      h[k] = l
      const light = lights.current[k]
      if (light) {
        light.position.copy(l.pos)
        light.distance = l.distance
        light.decay = l.decay
        light.intensity = 0
      }
    }
    const f = 1 - Math.exp(-dt * 6)
    for (let k = 0; k < size; k++) {
      const light = lights.current[k]
      if (!light) continue
      const target = h[k]?.power ?? 0
      light.intensity += (target - light.intensity) * f
    }
  })

  return (
    <>
      {Array.from({ length: size }, (_, k) => (
        <pointLight
          key={k}
          ref={(l) => {
            lights.current[k] = l
          }}
          color="#ffbf73"
          intensity={0}
        />
      ))}
    </>
  )
}
