import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useLessMotion } from '../../app/settings'
import { playerPosition } from '../madinah/playerState'
import type { Phase } from '../madinah/worldStore'
import { KOTA_TEX, cityMaterials, cityUniforms, type Family, type KotaTex } from './bahan'
import { kotaModel } from './kota'
import type { City } from './masuk'
import { useGambar } from '../gambar'

/*
 * The town itself: the pack's own buildings (tools/kota/bina.py), a mesh for each quarter and each kind
 * of surface. Small things (jars, books, lamps, fringes) are drawn only near by. The boats' shapes come in
 * the same file, once each, and are floated here wherever the pack moors one.
 */

/** Metres from the camera beyond which small things are left out. */
const SMALL = { high: 62, low: 30 }
const CASTS = new Set<Family>(['lumpur', 'plaster', 'kayu', 'kain', 'serba'])
const NIGHT: Record<Phase, number> = { day: 0, dusk: 0.62, night: 1 }

interface Piece {
  mesh: THREE.Mesh
  small: boolean
  centre: THREE.Vector3
  radius: number
}

interface Float {
  group: THREE.Group
  y: number
  turn: number
  seed: number
}

export function Bangunan({ city, low, phase }: { city: City; low: boolean; phase: Phase }) {
  const url = kotaModel(city.id)
  const { scene } = useGLTF(url)
  const tex = useGambar(KOTA_TEX) as KotaTex
  const mats = useMemo(() => cityMaterials(tex, low), [tex, low])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])

  const { town, rock, thin } = useMemo(() => {
    const town = new THREE.Group()
    town.name = 'bangunan'
    const pieces: Piece[] = []
    const shapes: Record<string, THREE.Mesh[]> = { 'perahu-layar': [], 'perahu-kosong': [] }
    scene.updateMatrixWorld(true)
    scene.traverse((o) => {
      const from = o as THREE.Mesh
      if (!from.isMesh) return
      const [chunk, size, family] = String(o.userData.name ?? o.name).split('|')
      // The pack's own flat water: the river here is alive (Tanah.tsx).
      if (family === 'air') return
      const mesh = new THREE.Mesh(from.geometry, mats[family as Family])
      mesh.name = o.name
      mesh.applyMatrix4(from.matrixWorld)
      mesh.updateMatrix()
      mesh.matrixAutoUpdate = false
      mesh.castShadow = CASTS.has(family as Family)
      mesh.receiveShadow = true
      if (shapes[chunk]) {
        mesh.matrixAutoUpdate = true
        shapes[chunk].push(mesh)
        return
      }
      from.geometry.computeBoundingSphere()
      const ball = from.geometry.boundingSphere!.clone().applyMatrix4(from.matrixWorld)
      pieces.push({ mesh, small: size === 'kecil', centre: ball.center, radius: ball.radius })
      town.add(mesh)
    })
    const level = city.land.river ? -0.447 : -0.375
    const boats = city.data.boats.map(([x, z, turn, scale, sail], i): Float => {
      const group = new THREE.Group()
      for (const m of shapes[sail ? 'perahu-layar' : 'perahu-kosong']) group.add(m.clone())
      group.position.set(x, level - 0.31 * scale, z)
      group.scale.setScalar(scale)
      town.add(group)
      return { group, y: level - 0.31 * scale, turn, seed: i * 1.7 }
    })
    /** Boats at their moorings, never quite still. */
    const rock = (t: number, s: number) => {
      for (const b of boats) {
        b.group.position.y = b.y + 0.035 * s * Math.sin(t * 0.9 + b.seed)
        b.group.rotation.set(0.02 * s * Math.sin(t * 0.7 + b.seed * 2.1), b.turn + 0.02 * s * Math.sin(t * 0.23 + b.seed), 0.034 * s * Math.sin(t * 0.81 + b.seed * 1.3), 'YXZ')
      }
    }
    /** Small things are drawn only near by. */
    const thin = (eye: THREE.Vector3, reach: number) => {
      for (const p of pieces) if (p.small) p.mesh.visible = p.centre.distanceTo(eye) < p.radius + reach
    }
    return { town, rock, thin }
  }, [scene, mats, city])
  // Only one city is kept: the next one needs the room.
  useEffect(() => () => useGLTF.clear(url), [url])

  const calm = useLessMotion()
  const next = useRef(0)
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime
    cityUniforms.uTraveller.value.copy(playerPosition)
    cityUniforms.uNight.value = NIGHT[phase]
    rock(t, calm ? 0.25 : 1)
    const wait = next.current - t
    if (wait > 0 && wait <= 0.25) return
    next.current = t + 0.25
    thin(camera.position, SMALL[low ? 'low' : 'high'])
  })
  return <primitive object={town} />
}
