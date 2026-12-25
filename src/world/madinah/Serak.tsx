import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useLessMotion } from '../../app/settings'
import { builtOn } from './collide'
import { GARDEN } from './kebun'
import { hash2 } from './kit'
import { landmarkAt } from './aset'
import { HOUSES, HOUSE_OF_LEARNING, LAYOUT, PORTAL, groundHeight, insideMosque, worldToHouse } from './layout'
import { inCountry, valueNoise } from './medan'
import { insidePasar } from './pasar'
import { kini } from '../kota/kini'
import { nearTent } from './khemah'
import { playerPosition } from './playerState'
import { useLowQuality } from './worldStore'

/*
 * What lies on the ground: pebbles kicked to the side of the road, stones, tufts of dry grass at the
 * foot of walls, and low desert bushes in the open. Every piece keeps its place from visit to visit.
 * Only what is near the traveller is drawn (a handful of draws in all) and it grows out of the sand
 * at the edge of sight, so nothing pops up. All of it is ankle high or soft, so nothing is solid.
 */

const CELL = 12
const REACH = { high: 46, low: 20 }

type Kind = 'pebble' | 'stone' | 'tuft' | 'bush'
const KINDS: Kind[] = ['pebble', 'stone', 'tuft', 'bush']
const MOST: Record<Kind, number> = { pebble: 2200, stone: 520, tuft: 1300, bush: 130 }

interface Piece {
  kind: Kind
  matrix: THREE.Matrix4
  color: THREE.Color
}

/* ---------- where the roads run ---------- */

const ROADS: { ax: number; az: number; bx: number; bz: number; half: number }[] = []
for (const [pts, w] of [[LAYOUT.road, 11], [LAYOUT.roadEast, 7], ...LAYOUT.roadsOut] as [[number, number][], number][])
  for (let i = 0; i + 1 < pts.length; i++) ROADS.push({ ax: pts[i][0], az: pts[i][1], bx: pts[i + 1][0], bz: pts[i + 1][1], half: w / 2 })

/** Metres from the nearest road's edge (below zero on it). */
function toRoad(x: number, z: number) {
  if (kini.kota) return kini.kota.toRoad(x, z)
  let best = 99
  for (const r of ROADS) {
    const dx = r.bx - r.ax
    const dz = r.bz - r.az
    const t = Math.max(0, Math.min(1, ((x - r.ax) * dx + (z - r.az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - r.ax - dx * t, z - r.az - dz * t) - r.half)
  }
  return best
}

/** Floors, rooms and cared-for ground, where nothing is strewn. */
function swept(x: number, z: number) {
  if (kini.kota) return kini.kota.swept(x, z)
  if (inCountry(x, z) || insideMosque(x, z) || insidePasar(x, z) || landmarkAt(x, z) || nearTent(x, z, 0)) return true
  if (x > GARDEN.x0 - 1 && x < GARDEN.x1 + 1 && z > GARDEN.z0 - 1 && z < GARDEN.z1 + 1) return true
  const h = HOUSE_OF_LEARNING
  if (x > h.minX && x < h.maxX && z > h.minZ && z < h.maxZ) return true
  if (Math.hypot(x - PORTAL.x, z - PORTAL.z) < 9) return true
  return HOUSES.some((p) => {
    if (Math.abs(x - p.x) > 16 || Math.abs(z - p.z) > 16) return false
    const [u, v] = worldToHouse(p, x, z)
    return Math.abs(u) < p.W / 2 && Math.abs(v) < p.D / 2
  })
}

/* ---------- one square of ground ---------- */

const STONE = ['#b99b72', '#a58a65', '#c4a77f', '#8d7862', '#a08d76'].map((c) => new THREE.Color(c))
const GRASS = ['#dcc07c', '#cdb670', '#b7ac68', '#e6cd8f'].map((c) => new THREE.Color(c))
const BUSH = ['#a5a868', '#b3ad72', '#94995f', '#beb27e'].map((c) => new THREE.Color(c))
/** Where a river or canal feeds the ground. */
const MEADOW = ['#8fa35a', '#a2b066', '#7f9650', '#b3b56e'].map((c) => new THREE.Color(c))
const o = new THREE.Object3D()

function strew(i: number, j: number): Piece[] {
  const out: Piece[] = []
  let k = 0
  const r = () => hash2(i * 3.17 + k * 0.731, j * 5.39 + k++ * 0.417)
  const put = (kind: Kind, x: number, z: number, size: number, squash: number, tones: THREE.Color[]) => {
    o.position.set(x, groundHeight(x, z) - (kind === 'pebble' || kind === 'stone' ? size * 0.22 : 0.01), z)
    o.rotation.set(kind === 'bush' || kind === 'tuft' ? 0 : r() * 0.5, r() * 6.283, 0)
    o.scale.set(size, size * squash, size * (0.75 + r() * 0.5))
    o.updateMatrix()
    out.push({ kind, matrix: o.matrix.clone(), color: tones[Math.floor(r() * tones.length)].clone().multiplyScalar(0.82 + r() * 0.36) })
  }
  const free = (x: number, z: number, room: number) => !swept(x, z) && !builtOn(x, z, room)

  // Pebbles: thick along the edges of a road, thin on it and in the open, gathered in drifts.
  for (let n = 0; n < 70; n++) {
    const x = (i + r()) * CELL
    const z = (j + r()) * CELL
    const road = toRoad(x, z)
    const want = (road < -1 ? 0.12 : road < 1.8 ? 0.85 : 0.22) * (0.35 + valueNoise(x / 5, z / 5) * 1.3)
    if (r() > want || !free(x, z, 0.1)) continue
    put('pebble', x, z, 0.026 + r() ** 3 * 0.07, 0.62, STONE)
  }
  // Stones: a few together, away from where people tread.
  for (let n = 0; n < 7; n++) {
    const x = (i + r()) * CELL
    const z = (j + r()) * CELL
    if (r() > valueNoise(x / 19 + 7, z / 19) || toRoad(x, z) < 0.6) continue
    const many = 1 + Math.floor(r() * 3)
    for (let q = 0; q < many; q++) {
      const sx = x + (r() - 0.5) * 0.9
      const sz = z + (r() - 0.5) * 0.9
      const size = (q ? 0.05 : 0.1) + r() * 0.1
      if (free(sx, sz, 0.25)) put('stone', sx, sz, size, 0.68, STONE)
    }
  }
  // Dry grass: it lives where walls give shade, and in hollows of the open ground.
  for (let n = 0; n < 80; n++) {
    const x = (i + r()) * CELL
    const z = (j + r()) * CELL
    if (toRoad(x, z) < 0.4) continue
    const byWall = builtOn(x, z, 0.75)
    const patch = valueNoise(x / 9 + 31, z / 9 + 3)
    const lush = kini.kota ? kini.kota.green(x, z) : 0
    if (r() > Math.max(byWall ? 0.8 : Math.max(0, patch - 0.55) * 0.95, lush * (0.25 + patch * 0.6)) || !free(x, z, 0.12)) continue
    put('tuft', x, z, 0.17 + r() * 0.23, 1 + r() * 0.4, r() < lush * 1.4 ? MEADOW : GRASS)
  }
  // Bushes of the open desert, never in the lanes.
  if (r() < 0.75) {
    const x = (i + r()) * CELL
    const z = (j + r()) * CELL
    if (toRoad(x, z) > 3 && valueNoise(x / 34 + 3, z / 34 + 9) > 0.36 && free(x, z, 1.6)) put('bush', x, z, 0.4 + r() * 0.4, 0.75 + r() * 0.3, BUSH)
  }
  return out
}

/* ---------- the pieces ---------- */

function lump(detail: number) {
  // Corners shared, so a worn stone is lit round and not cut like a gem.
  const raw = new THREE.IcosahedronGeometry(1, detail)
  raw.deleteAttribute('uv')
  raw.deleteAttribute('normal')
  const g = mergeVertices(raw)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const k = 0.74 + valueNoise(p.getX(i) * 1.6 + 4, p.getZ(i) * 1.6 + p.getY(i) * 1.1 + 9) * 0.5
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k)
  }
  g.computeVertexNormals()
  // Darker where it meets the sand.
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count * 3 }, (_, i) => 0.62 + 0.38 * Math.max(0, Math.min(1, p.getY(Math.floor(i / 3)) + 0.7))), 3))
  return g
}

/** Blades from one root: each a narrow leaf bent by its own weight. `spread` 1 lies almost flat. */
function blades(count: number, spread: number, wide: number, bend: number, twigs = false) {
  const pos: number[] = []
  const nor: number[] = []
  const col: number[] = []
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + hash2(i, 3) * 0.8
    const out = spread * (0.25 + 0.75 * hash2(i, 7))
    const tall = 0.62 + 0.5 * hash2(i, 11)
    const root = 0.12 * hash2(i, 13)
    const at = (t: number): [number, number, number] => {
      const reach = root + out * (t + bend * t * t)
      return [Math.cos(a) * reach, tall * (t - bend * 0.45 * t * t), Math.sin(a) * reach]
    }
    const [sx, sz] = [-Math.sin(a) * wide, Math.cos(a) * wide]
    const A = at(0)
    const B = at(0.55)
    const C = at(1)
    const face = (v: [number, number, number], s: number, shade: number) => {
      pos.push(v[0] + sx * s, v[1], v[2] + sz * s)
      nor.push(Math.cos(a) * 0.35, 0.9, Math.sin(a) * 0.35)
      const c = shade * (0.85 + hash2(i, 17) * 0.3)
      col.push(c, c, c)
    }
    face(A, -1, 0.5)
    face(A, 1, 0.5)
    face(B, 0.8, 0.88)
    face(A, -1, 0.5)
    face(B, 0.8, 0.88)
    face(B, -0.8, 0.88)
    face(B, -0.8, 0.88)
    face(B, 0.8, 0.88)
    face(C, 0, 1.1)
    if (!twigs) continue
    // Small leaves along the twig.
    for (let q = 0; q < 5; q++) {
      const v = at(0.35 + q * 0.15)
      const b = a + q * 2.1 + hash2(i, q) * 2
      const s = 0.055 + 0.03 * hash2(i + q, 5)
      for (const [dx, dy, dz] of [[0, 0, 0], [Math.cos(b) * s - Math.sin(b) * s * 0.5, s * 0.6, Math.sin(b) * s + Math.cos(b) * s * 0.5], [Math.cos(b) * s * 1.6, s * 0.15, Math.sin(b) * s * 1.6]]) {
        pos.push(v[0] + dx, v[1] + dy, v[2] + dz)
        nor.push(Math.cos(b) * 0.3, 0.9, Math.sin(b) * 0.3)
        col.push(0.95, 1, 0.86)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

const traveller = { value: new THREE.Vector3() }
const reachOut = { value: REACH.high }
const wind = { value: 0 }

function material(sways: boolean) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: true, side: sways ? THREE.DoubleSide : THREE.FrontSide })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTraveller: traveller, uReach: reachOut, uWind: wind })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTraveller;\nuniform float uReach;\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec3 root = instanceMatrix[3].xyz;
          ${sways ? 'float gust = sin(uWind * 1.6 + root.x * 0.7 + root.z * 0.5) + 0.4 * sin(uWind * 3.7 + root.x * 2.1);\n          transformed.xz += vec2(0.07, 0.035) * gust * transformed.y * transformed.y;' : ''}
          transformed *= 1.0 - smoothstep(0.72, 1.0, distance(root.xz, uTraveller.xz) / uReach);
        }`,
      )
    // Thin leaves are lit alike on both sides.
    if (sways) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
  }
  m.customProgramCacheKey = () => `serak-${sways}`
  return m
}

export function Serak() {
  const low = useLowQuality()
  const still = useLessMotion()
  const parts = useMemo(() => {
    const hard = material(false)
    const soft = material(true)
    return {
      pebble: [lump(0), hard],
      stone: [lump(1), hard],
      tuft: [blades(15, 0.62, 0.028, 0.55), soft],
      bush: [blades(34, 0.95, 0.016, 0.3, true), soft],
    } as Record<Kind, [THREE.BufferGeometry, THREE.MeshStandardMaterial]>
  }, [])
  const meshes = useRef<Partial<Record<Kind, THREE.InstancedMesh | null>>>({})
  const known = useRef(new Map<string, Piece[]>())
  const last = useRef('')

  useFrame(({ clock }) => {
    const reach = low ? REACH.low : REACH.high
    traveller.value.copy(playerPosition)
    reachOut.value = reach
    if (!still) wind.value = clock.elapsedTime
    const ci = Math.floor(playerPosition.x / CELL)
    const cj = Math.floor(playerPosition.z / CELL)
    const n = Math.ceil(reach / CELL)
    // New squares are looked over a few at a time, so walking on never stutters.
    let budget = last.current ? 2 : 400
    let missing = false
    const wanted: string[] = []
    for (let i = ci - n; i <= ci + n; i++)
      for (let j = cj - n; j <= cj + n; j++) {
        const dx = Math.max(i * CELL - playerPosition.x, 0, playerPosition.x - (i + 1) * CELL)
        const dz = Math.max(j * CELL - playerPosition.z, 0, playerPosition.z - (j + 1) * CELL)
        if (Math.hypot(dx, dz) > reach) continue
        const id = `${i},${j}`
        if (!known.current.has(id)) {
          if (budget-- <= 0) {
            missing = true
            continue
          }
          known.current.set(id, strew(i, j))
        }
        wanted.push(id)
      }
    const now = `${low}|${wanted.join(' ')}`
    if (now === last.current) return
    last.current = now
    const count: Record<Kind, number> = { pebble: 0, stone: 0, tuft: 0, bush: 0 }
    for (const id of wanted)
      for (const p of known.current.get(id)!) {
        const mesh = meshes.current[p.kind]
        if (!mesh || count[p.kind] >= MOST[p.kind] || (low && p.kind === 'pebble')) continue
        mesh.setMatrixAt(count[p.kind], p.matrix)
        mesh.setColorAt(count[p.kind]++, p.color)
      }
    for (const k of KINDS) {
      const mesh = meshes.current[k]
      if (!mesh) continue
      mesh.count = count[k]
      mesh.visible = count[k] > 0
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    // Far behind by now: forgotten (it comes out the same next time).
    if (!missing && known.current.size > 260) for (const id of [...known.current.keys()]) if (!wanted.includes(id)) known.current.delete(id)
  })

  return (
    <group>
      {KINDS.map((k) => (
        <instancedMesh
          key={k}
          name={`serak-${k}`}
          ref={(m) => {
            meshes.current[k] = m
          }}
          args={[parts[k][0], parts[k][1], MOST[k]]}
          visible={false}
          frustumCulled={false}
          castShadow={k === 'bush'}
          receiveShadow
        />
      ))}
    </group>
  )
}
