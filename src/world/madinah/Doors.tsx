import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DOORS, DOOR_STYLES, LEAF_MATS, doorDistance, ease, leafMatrix, leafMirrored, leafParts, mirrorX, type Door, type DoorStyle } from './doors'
import { doorSound } from './bunyi'
import { input } from './input'
import { doorNear, mountWins, questWins, rackWins, ride } from './mounts'
import { shoesForbidden, useShoes } from './shoes'
import { useMadinahPbr } from './pbr'
import { playerLevel, playerPosition } from './playerState'
import { useWorld } from './worldStore'

/** Within this distance of a doorway the player can open or close it. */
const REACH = 1.9

interface Group {
  style: DoorStyle
  mirrored: boolean
  /** Door index and leaf index of each instance. */
  slots: [number, number][]
}

/**
 * All door leaves, drawn as instances (one draw call per style, side and material),
 * and the door logic: nearest door, E / Buka to open or close, closing by itself.
 */
export function Doors() {
  const m = useMadinahPbr()
  const setDoor = useWorld((s) => s.setDoor)

  const { groups, where } = useMemo(() => {
    const byKey = new Map<string, Group>()
    const where: [string, number][][] = DOORS.map(() => [])
    DOORS.forEach((d, i) => {
      // A gate's leaves belong to its model (Gates.tsx).
      if (d.style === 'bab') return
      for (let k = 0; k < d.leaves; k++) {
        const mirrored = leafMirrored(d, k)
        const key = `${d.style}-${mirrored ? 'm' : 'n'}`
        const g = byKey.get(key) ?? { style: d.style, mirrored, slots: [] }
        where[i].push([key, g.slots.length])
        g.slots.push([i, k])
        byKey.set(key, g)
      }
    })
    return { groups: [...byKey.entries()], where }
  }, [])

  const shapes = useMemo(() => {
    const out = new Map<string, Map<string, THREE.BufferGeometry>>()
    for (const style of DOOR_STYLES) {
      const parts = leafParts(style)
      const normal = new Map<string, THREE.BufferGeometry>()
      const mirror = new Map<string, THREE.BufferGeometry>()
      for (const [mat, g] of parts) {
        normal.set(mat, g)
        mirror.set(mat, mirrorX(g))
      }
      out.set(`${style}-n`, normal)
      out.set(`${style}-m`, mirror)
    }
    return out
  }, [])

  const meshes = useRef(new Map<string, THREE.InstancedMesh[]>())
  const matrix = useMemo(() => new THREE.Matrix4(), [])

  const place = (i: number) => {
    const d = DOORS[i]
    const angle = d.maxAngle * ease(d.t)
    for (const [key, slot] of where[i]) {
      const list = meshes.current.get(key)
      if (!list) continue
      const k = groups.find(([gk]) => gk === key)![1].slots[slot][1]
      leafMatrix(d, k, angle, matrix)
      for (const mesh of list) {
        mesh.setMatrixAt(slot, matrix)
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }

  useLayoutEffect(() => {
    DOORS.forEach((_, i) => place(i))
    // Test builds only: where each door is, which way it faces, how far open.
    if (import.meta.env.VITE_USE_EMULATORS === '1') {
      ;(window as unknown as { __rawiDoors?: () => object[] }).__rawiDoors = () =>
        DOORS.map((d) => ({ style: d.style, gate: d.gate, x: d.centre.x, z: d.centre.z, ox: d.frame.elements[8], oz: d.frame.elements[10], w: d.width, t: d.t, target: d.target, level: d.level, leaves: d.leaves, dynamic: !!d.dynamic }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const near = useRef<Door | null>(null)

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const px = playerPosition.x
    const pz = playerPosition.z
    let best: Door | null = null
    let bestD = REACH
    DOORS.forEach((d, i) => {
      // Cheap rejection first: most doors are far away.
      const far = Math.abs(d.centre.x - px) + Math.abs(d.centre.z - pz)
      if (far < d.width + 6 && d.level === playerLevel.value) {
        const dist = doorDistance(d, px, pz)
        if (dist < bestD) {
          bestD = dist
          best = d
        }
      }
      if (d.target === 1 && Math.hypot(d.centre.x - px, d.centre.z - pz) > d.autoClose + d.width / 2) d.target = 0
      if (d.t !== d.target) {
        const step = dt / d.seconds
        const next = d.target > d.t ? Math.min(1, d.t + step) : Math.max(0, d.t - step)
        // Closing onto someone standing in the swing: the door waits (V2 doors).
        if (!(next < d.t && d.blocked?.(next))) {
          if (d.t === 0) doorSound(d, 'opens')
          else if (next === 0) doorSound(d, 'shuts')
          d.t = next
          place(i)
        }
      }
    })
    doorNear.dist = best ? bestD : Infinity
    // Riding, or an animal nearer than the door: E belongs to the animal.
    if (ride.phase !== 'none' || mountWins() || questWins() || rackWins()) best = null
    if (input.interact && !mountWins() && !questWins() && !rackWins()) {
      input.interact = false
      const d = best as Door | null
      // Masjid Nabawi's gates open to those who have left their shoes at a rack.
      const shod = d?.gate && useShoes.getState().storedIn === null && !shoesForbidden(px, pz)
      if (d && d.target === 0 && shod) useShoes.getState().flash('takeOff')
      else if (d) d.target = d.target === 1 ? 0 : 1
    }
    near.current = best
    const b = best as Door | null
    setDoor(b ? (b.target === 1 ? 'open' : 'closed') : null, b?.gate ?? null)
  })

  return (
    <group>
      {groups.map(([key, g]) => {
        const parts = shapes.get(key)!
        return LEAF_MATS[g.style].map((mat, j) => {
          const geo = parts.get(mat)
          if (!geo) return null
          return (
            <instancedMesh
              key={`${key}-${mat}`}
              args={[geo, m[mat as keyof typeof m], g.slots.length]}
              frustumCulled={false}
              castShadow={mat !== 'gold' && mat !== 'dark'}
              receiveShadow
              ref={(mesh) => {
                if (!mesh) return
                const list = meshes.current.get(key) ?? []
                list[j] = mesh
                meshes.current.set(key, list)
              }}
            />
          )
        })
      })}
    </group>
  )
}
