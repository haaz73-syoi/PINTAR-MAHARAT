import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { lessMotion } from '../../app/settings'
import type { Light } from '../madinah/cahaya'
import { openWater, waterMaterial, waterTime } from '../madinah/air'
import { ROCK_TEX, rockMaterial, type RockTex } from '../madinah/gunungMaterial'
import { valueNoise } from '../madinah/medan'
import { SAND_TEX, sandMaterials, type SandTex } from '../madinah/sand'
import { roadShape } from './jalan'
import type { Paint } from './medan'
import type { City } from './masuk'

/** The colours of a mountain: darker in its folds, paler where the wind keeps it bare. */
function stonePaint(tones: [string, string, string]): Paint {
  const [dark, mid, light] = tones.map((t) => new THREE.Color(t))
  const c = new THREE.Color()
  return (x, z, y) => {
    const band = 0.5 + 0.5 * Math.sin(y * 0.21 + valueNoise(x / 55, z / 55) * 7)
    const t = Math.max(0, Math.min(1, valueNoise(x / 46 + 9, z / 46) * 0.62 + valueNoise(x / 12, z / 12 + 3) * 0.36 + band * 0.22 - 0.12))
    if (t < 0.5) c.lerpColors(dark, mid, t * 2)
    else c.lerpColors(mid, light, t * 2 - 1)
    return [c.r, c.g, c.b, 0]
  }
}

/** Stones along the water's edge, where the pack lays them. */
function bankStones(city: City) {
  const { rocks } = city.data
  if (!rocks.length || !city.land.river) return null
  const tones = ['#8d7a62', '#a28d70', '#77685a'].map((t) => new THREE.Color(t))
  const list = rocks.map(([x, , z, size, squash], i) => {
    const raw = new THREE.IcosahedronGeometry(1, 2)
    raw.deleteAttribute('uv')
    raw.deleteAttribute('normal')
    const g = mergeVertices(raw)
    const p = g.getAttribute('position') as THREE.BufferAttribute
    for (let k = 0; k < p.count; k++) {
      const [a, b, c] = [p.getX(k), p.getY(k), p.getZ(k)]
      const dent = 0.7 + valueNoise(a * 1.6 + i * 3.1, c * 1.6 + b * 1.3) * 0.44 + valueNoise(a * 4.2 + i, b * 4 - c * 3) * 0.14
      p.setXYZ(k, a * dent * size, b * dent * size * squash, c * dent * size)
    }
    g.rotateY(i * 1.3)
    g.translate(x, city.land.at(x, z) + size * squash * 0.12, z)
    g.computeVertexNormals()
    const t = tones[i % 3]
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).map((_, k) => t.toArray()[k % 3] * (0.86 + ((i * 7) % 5) * 0.06)), 3))
    return g
  })
  return mergeGeometries(list)
}

/** The land of a city: earth, caravan ways, mountains and its river or canal. */
export function Tanah({ city, low, light }: { city: City; low: boolean; light: Light }) {
  const sandTex = useTexture(SAND_TEX) as SandTex
  const rockTex = useTexture(ROCK_TEX) as RockTex
  const sand = useMemo(() => sandMaterials(sandTex, low, '#fffaf2'), [sandTex, low])
  const rock = useMemo(() => rockMaterial(rockTex, low), [rockTex, low])
  const { land } = city
  const shapes = useMemo(() => {
    const ground = land.sand.geometry(land.paint)
    const roads = mergeGeometries(city.roads.map((r) => roadShape(r, land.at, city.under)))!
    const rocks = land.rock.map(({ field, stone }) => field.geometry(stonePaint(stone), -0.6))
    const stones = bankStones(city)
    let water: THREE.BufferGeometry | null = null
    if (land.water) {
      water = land.water.field.geometry(() => [1, 1, 1, 0])
      const p = water.getAttribute('position')
      const flow = new Float32Array(p.count * 4)
      const [vx, vz] = land.water.flow
      for (let i = 0; i < p.count; i++) flow.set([vx, vz, 0.42, 0.18 + 0.82 * land.water.at(p.getX(i), p.getZ(i))], i * 4)
      water.setAttribute('flow', new THREE.BufferAttribute(flow, 4))
    }
    return { ground, roads, rocks, stones, water }
  }, [city, land])
  useEffect(
    () => () => {
      for (const g of [shapes.ground, shapes.roads, shapes.stones, shapes.water, ...shapes.rocks]) g?.dispose()
    },
    [shapes],
  )
  useEffect(() => () => rock.dispose(), [rock])
  // The river mirrors this hour's sky.
  useEffect(() => {
    openWater.on.value = 1
    openWater.horizon.value.set(light.sky.horizon).multiplyScalar(0.62)
    openWater.high.value.set(light.sky.mid).multiplyScalar(0.7)
    return () => {
      openWater.on.value = 0
    }
  }, [light])
  useFrame(({ clock }) => {
    waterTime.value = clock.elapsedTime * (lessMotion() ? 0.3 : 1)
  })
  return (
    <group name="tanah">
      <mesh geometry={shapes.ground} material={sand.ground} receiveShadow />
      <mesh geometry={shapes.roads} material={sand.road} receiveShadow />
      {shapes.rocks.map((g, i) => (
        <mesh key={i} geometry={g} material={rock} castShadow={i > 0} receiveShadow />
      ))}
      {shapes.stones && <mesh geometry={shapes.stones} material={rock} castShadow receiveShadow />}
      {shapes.water && <mesh name="air-kota" geometry={shapes.water} material={waterMaterial()} receiveShadow />}
    </group>
  )
}

