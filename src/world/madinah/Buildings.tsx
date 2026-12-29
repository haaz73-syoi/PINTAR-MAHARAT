import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mudWall } from './adobe'
import { blok, jauhkah, petak, stillRef } from '../ringan'
import { buildHouses, HOUSE_PROPS, type RoomChunk } from './houses'
import { ROCKS } from './batu'
import { DOORS } from './doors'
import { playerPosition } from './playerState'
import { Builder, Frame, type Mat } from './kit'
import { useMadinahPbr } from './pbr'
import { GROUND_EDGE, LINE_X, LINE_Z, dune, valueNoise } from './medan'
import { SAND_TEX, sandMaterials, type SandTex } from './sand'
import { useLowQuality } from './worldStore'
import { Kebun } from './Kebun.tsx'
import { ribbon } from './jalan'
import { Palms } from './Kurma'
import {
  BOUNDS,
  HALF,
  HOUSE_OF_LEARNING,
  LAYOUT,
  LEARNING_BENCHES,
  LEARNING_WALLS,
  PORTAL,
} from './layout'
import { madinahMaterials } from './materials'
import { useGambar } from '../gambar'

/*
 * Madinah blockout: everything is built from code. Shapes are deliberately
 * simple; each area gets its detail pass after the owner approves the layout.
 */

/* ---------- ground, roads, harrah ---------- */

function Ground() {
  const m = madinahMaterials()
  const low = useLowQuality()
  const tex = useGambar(SAND_TEX) as SandTex
  const sand = useMemo(() => sandMaterials(tex, low), [tex, low])
  const ground = useMemo(() => {
    // Past the end of Uhud, with its dunes as medan.ts has them (they are walked on).
    const size = GROUND_EDGE * 2
    const lineX = LINE_X
    const lineZ = LINE_Z
    const segX = lineX.length - 1
    const segZ = lineZ.length - 1
    const g = new THREE.PlaneGeometry(size, size, segX, segZ).rotateX(-Math.PI / 2)
    const pos = g.getAttribute('position') as THREE.BufferAttribute
    const uv = g.getAttribute('uv') as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    // 0 where people tread (packed, gravelly), 1 out in the open where the wind lays ripples.
    const wind = new Float32Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      const x = lineX[i % (segX + 1)]
      const z = lineZ[Math.floor(i / (segX + 1))]
      pos.setX(i, x)
      pos.setZ(i, z)
      uv.setXY(i, x + size / 2, size / 2 - z)
      // Large soft patches so the sand does not look like one repeated tile.
      const n = valueNoise(x / 38, z / 38) * 0.6 + valueNoise(x / 11 + 40, z / 11) * 0.4
      const high = dune(x, z)
      pos.setY(i, high)
      const past = Math.max(BOUNDS.x0 - x, x - BOUNDS.x1, Math.abs(z) - HALF)
      const g0 = Math.hypot(Math.max(Math.abs(x - LAYOUT.zones.kebun.x) - 34, 0), Math.max(Math.abs(z - LAYOUT.zones.kebun.z) - 65, 0))
      wind[i] = Math.max(0.5 * (1 - Math.min(g0 / 26, 1)), 0.12 + Math.min(Math.max(past + 60, 0) / 90, 1) * 0.88 * (past > -60 ? 1 : 0))
      const k = 0.84 + n * 0.24 + Math.min(high, 8) * 0.012
      colors[i * 3] = k
      colors[i * 3 + 1] = k * 0.985
      colors[i * 3 + 2] = k * 0.96
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.setAttribute('wind', new THREE.BufferAttribute(wind, 1))
    g.computeVertexNormals()
    return petak(g, 5)
  }, [])
  const roads = useMemo(
    // The main street runs on into the ring road at both ends, so its cut ends are never seen.
    () => mergeGeometries([ribbon([[0, 206], ...LAYOUT.road, [0, -206]], 11), ribbon(LAYOUT.roadEast, 7), ...LAYOUT.roadsOut.map(([pts, w]) => ribbon(pts, w))])!,
    [],
  )
  const harrah = useMemo(() => {
    const wide = 84
    const g = new THREE.PlaneGeometry(wide, LAYOUT.size + 60)
    const uv = g.getAttribute('uv') as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * wide)
    g.setAttribute('width', new THREE.BufferAttribute(new Float32Array(uv.count).fill(wide), 1))
    return g
  }, [])
  const rocks = useMemo(() => {
    // By stretches of the lava field, so that those out of view are skipped.
    const cells = new Map<string, THREE.BufferGeometry[]>()
    for (const { x, z, size, seed, flat, turn } of ROCKS) {
      // A rounded lump, dented all over: worn basalt, not a cut gem.
      const g = new THREE.IcosahedronGeometry(size, 1)
      const p = g.getAttribute('position') as THREE.BufferAttribute
      for (let k = 0; k < p.count; k++) {
        const [a, b, c] = [p.getX(k) / size, p.getY(k) / size, p.getZ(k) / size]
        const dent = 0.72 + valueNoise(a * 1.7 + seed, c * 1.7 + b * 1.3) * 0.42 + valueNoise(a * 4 + seed, b * 4 - c * 3) * 0.12
        p.setXYZ(k, p.getX(k) * dent, p.getY(k) * dent, p.getZ(k) * dent)
      }
      g.scale(1, flat, 1)
      g.rotateY(turn)
      g.translate(x, size * 0.15, z)
      g.computeVertexNormals()
      const key = `${Math.sign(x)} ${Math.floor(z / 100)}`
      cells.set(key, [...(cells.get(key) ?? []), g])
    }
    return [...cells.values()].map((list) => mergeGeometries(list)!)
  }, [])
  return (
    <group ref={stillRef}>
      {ground.map((g, i) => (
        <mesh key={i} geometry={g} material={sand.ground} receiveShadow />
      ))}
      <mesh geometry={roads} material={sand.road} receiveShadow />
      {rocks.map((g, i) => (
        <mesh key={i} geometry={g} material={m.lava} castShadow receiveShadow />
      ))}
      {/* Harrah: darker ground under the lava field. */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side < 0 ? BOUNDS.x0 - 2 : BOUNDS.x1 + 2, 0.015, 0]} rotation-x={-Math.PI / 2} geometry={harrah} material={sand.harrah} receiveShadow />
      ))}
    </group>
  )
}

/* ---------- houses, Masjid Nabawi, rumah ilmu (photographed materials) ---------- */

/** Flat or tiny pieces that need not cast shadows (saves drawing them twice). */
const NO_SHADOW = new Set<Mat>(['fabric', 'cloth', 'carpet', 'dark', 'gold', 'glow', 'mirror'])

/** The rooms' own walls and floors: under a roof, inside walls of mud that already keep the sun out. */
const INDOORS = new Set<Mat>(['clay', 'plaster'])

/** One mesh per material for a merged group of pieces. */
function Merged({ parts, shadows = true, low = false }: { parts: Map<Mat, THREE.BufferGeometry>; shadows?: boolean; low?: boolean }) {
  const m = useMadinahPbr()
  return (
    <group>
      {[...parts].map(([mat, g]) => (
        <mesh key={mat} name={mat} geometry={g} material={m[mat === 'mud' && low ? 'mudLow' : mat]} castShadow={shadows && !NO_SHADOW.has(mat)} receiveShadow />
      ))}
    </group>
  )
}

/**
 * The insides of the houses. Doors are closed and windows dark, so a house's rooms are drawn only
 * when the player stands by it, or while its door is open (it shuts itself once they have gone).
 */
function Rooms({ chunks }: { chunks: RoomChunk[] }) {
  const groups = useRef<(THREE.Group | null)[]>([])
  const doors = useMemo(
    () => chunks.map(({ box: b }) => DOORS.filter((d) => d.centre.x > b.minX - 0.5 && d.centre.x < b.maxX + 0.5 && d.centre.z > b.minZ - 0.5 && d.centre.z < b.maxZ + 0.5)),
    [chunks],
  )
  useFrame(() => {
    const { x, z } = playerPosition
    chunks.forEach((c, i) => {
      const g = groups.current[i]
      if (!g) return
      const dx = Math.max(c.box.minX - x, 0, x - c.box.maxX)
      const dz = Math.max(c.box.minZ - z, 0, z - c.box.maxZ)
      g.visible = Math.hypot(dx, dz) < c.near || doors[i].some((d) => d.t > 0 || d.target === 1)
    })
  })
  return (
    <group>
      {chunks.map((c, i) => (
        <group key={i} ref={(g) => void (groups.current[i] = g)}>
          {/* In the roof's shade: no shadows of their own. */}
          <Merged parts={c.parts} shadows={false} />
        </group>
      ))}
    </group>
  )
}

/** From this far (metres, to the block's nearest side) a block of houses is drawn in the mean colours of its materials. */
const BLOCK_FAR = { low: 36, high: 75 }

function Houses() {
  const { chunks, rooms } = useMemo(() => buildHouses(), [])
  const low = useLowQuality()
  const m = useMadinahPbr()
  useLayoutEffect(() => void (HOUSE_PROPS.shown = !low), [low])
  const blocks = useMemo(
    () =>
      chunks.map((c) => {
        const parts = [...c.houses].filter(([mat]) => mat !== 'mud')
        const casts = (mat: Mat) => !NO_SHADOW.has(mat) && !INDOORS.has(mat)
        // Without shadows one piece will do; with them, what throws one is kept apart from what does not.
        const sets = low
          ? [{ cast: false, blok: blok(parts, m) }]
          : [
              { cast: true, blok: blok(parts.filter(([mat]) => casts(mat)), m) },
              { cast: false, blok: blok(parts.filter(([mat]) => !casts(mat)), m) },
              // Pots, sacks, mats and benches by the doors: left out on the low setting.
              { cast: false, blok: blok([...c.props], m) },
            ]
        const box = new THREE.Box3()
        for (const g of c.houses.values()) box.expandByObject(new THREE.Mesh(g))
        return { mud: c.houses.get('mud'), sets: sets.flatMap((s) => (s.blok ? [{ cast: s.cast, ...s.blok }] : [])), box }
      }),
    [chunks, low, m],
  )
  useEffect(() => () => blocks.forEach((b) => b.sets.forEach((s) => s.geometry.dispose())), [blocks])
  const groups = useRef<(THREE.Group | null)[]>([])
  const away = useRef<boolean[]>([])
  useFrame(({ camera }) => {
    const { x, z } = camera.position
    blocks.forEach(({ box, sets }, i) => {
      const dx = Math.max(box.min.x - x, 0, x - box.max.x)
      const dz = Math.max(box.min.z - z, 0, z - box.max.z)
      const off = jauhkah(Math.hypot(dx, dz), BLOCK_FAR[low ? 'low' : 'high'], away.current[i])
      if (off === away.current[i]) return
      away.current[i] = off
      groups.current[i]?.children.forEach((o, k) => {
        if (!sets[k]) return
        const mesh = o as THREE.Mesh
        mesh.material = off ? sets[k].far : sets[k].near
        // (From afar it may be wearing a lighter version, jauh.tsx.)
        mesh.geometry = sets[k].geometry
      })
    })
  })
  useLayoutEffect(() => void (away.current = []), [blocks])
  return (
    <group ref={stillRef}>
      {blocks.map((b, i) => (
        <group key={i} ref={(g) => void (groups.current[i] = g)}>
          {b.sets.map((s, k) => (
            <mesh key={k} name="blok" geometry={s.geometry} material={s.near} castShadow={s.cast} receiveShadow />
          ))}
          {b.mud && <mesh name="mud" geometry={b.mud} material={m[low ? 'mudLow' : 'mud']} castShadow receiveShadow />}
        </group>
      ))}
      <Rooms chunks={rooms} />
    </group>
  )
}

function HouseOfLearning() {
  const low = useLowQuality()
  const parts = useMemo(() => {
    const b = new Builder()
    const f = new Frame(0, 0, 0)
    const h = HOUSE_OF_LEARNING
    b.setTint(new THREE.Color('#dccaa8'))
    for (const w of LEARNING_WALLS) {
      const [dx, dz] = [w.maxX - w.minX, w.maxZ - w.minZ]
      mudWall(b, f, dx, w.height + 0.5, dz, (w.minX + w.maxX) / 2, 0, (w.minZ + w.maxZ) / 2)
    }
    mudWall(b, f, h.wall, h.height - 2.45, h.doorWidth + 0.6, h.maxX - h.wall / 2, 2.95, h.doorZ)
    b.setTint(1)
    // Palm-trunk ends along the long walls, high over anyone's head.
    for (const w of LEARNING_WALLS) {
      const along = w.maxX - w.minX > w.maxZ - w.minZ
      const L = along ? w.maxX - w.minX : w.maxZ - w.minZ
      if (L < 6) continue
      const n = Math.floor(L / 2.1)
      for (let i = 0; i < n; i++) {
        const u = -L / 2 + ((i + 0.5) * L) / n
        const cx = (w.minX + w.maxX) / 2
        const cz = (w.minZ + w.maxZ) / 2
        b.cylinder('bark', 0.1, 0.11, h.wall + 0.7, 7, (g) => (along ? g.rotateX(Math.PI / 2).translate(cx + u, w.height - 0.5, cz) : g.rotateZ(Math.PI / 2).translate(cx, w.height - 0.5, cz + u)))
      }
    }
    // The palm-trunk lintel under the wall over the doorway (the plank doors swing below it, doors.ts).
    b.box('bark', h.wall + 0.3, 0.25, h.doorWidth + 0.8, h.maxX - h.wall / 2, 2.8, h.doorZ)
    // Shaded reading benches along the inner walls.
    for (const s of LEARNING_BENCHES) b.box('planks', s.maxX - s.minX, s.height, s.maxZ - s.minZ, (s.minX + s.maxX) / 2, 0, (s.minZ + s.maxZ) / 2)
    b.box('clay', h.maxX - h.minX - 1, 0.06, h.maxZ - h.minZ - 1, (h.minX + h.maxX) / 2, 0, (h.minZ + h.maxZ) / 2)
    return b.merged()
  }, [])
  return <Merged parts={parts} low={low} />
}

/* ---------- pasar, karavan, kebun ---------- */

useGambar.preload(Object.values(SAND_TEX))

/** The locked portal at the north end: a stone arch holding a dim golden veil. */
function Portal() {
  const m = madinahMaterials()
  const { x, z, width, height } = PORTAL
  return (
    <group position={[x, 0, z]}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 + 0.8), height / 2, 0]} material={m.limewash} castShadow>
          <boxGeometry args={[1.6, height, 1.6]} />
        </mesh>
      ))}
      <mesh position={[0, height, 0]} material={m.limewash} castShadow>
        <boxGeometry args={[width + 3.2, 1.4, 1.8]} />
      </mesh>
      <mesh position={[0, height / 2, 0]} material={m.glow}>
        <planeGeometry args={[width, height]} />
      </mesh>
      <mesh position={[0, height + 0.9, 0.95]} material={m.gold}>
        <torusGeometry args={[0.6, 0.12, 8, 20]} />
      </mesh>
    </group>
  )
}

export function Buildings() {
  return (
    <group>
      <Ground />
      <Houses />
      <HouseOfLearning />
      <Palms list={LAYOUT.palms} />
      <Kebun />
      <Portal />
    </group>
  )
}
