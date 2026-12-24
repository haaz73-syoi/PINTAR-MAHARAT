import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mudWall } from './adobe'
import { buildHouses, HOUSE_PROPS, type RoomChunk } from './houses'
import { ROCKS } from './batu'
import { DOORS } from './doors'
import { playerPosition } from './playerState'
import { Builder, Frame, type Mat } from './kit'
import { useMadinahPbr } from './pbr'
import { GROUND_EDGE, LINE_X, LINE_Z, dune, valueNoise } from './medan'
import { SAND_TEX, sandMaterials, type SandTex } from './sand'
import { useLowQuality } from './worldStore'
import { Kebun } from './Kebun'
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

/*
 * Madinah blockout: everything is built from code. Shapes are deliberately
 * simple; each area gets its detail pass after the owner approves the layout.
 */

/* ---------- ground, roads, harrah ---------- */

function ribbon(points: [number, number][], width: number) {
  const pos: number[] = []
  const uv: number[] = []
  const wide: number[] = []
  const idx: number[] = []
  // Densify so corners are smooth.
  const pts: THREE.Vector2[] = []
  const curve = new THREE.SplineCurve(points.map(([x, z]) => new THREE.Vector2(x, z)))
  const n = points.length * 12
  for (let i = 0; i <= n; i++) pts.push(curve.getPoint(i / n))
  let along = 0
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(pts.length - 1, i + 1)]
    const dir = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize()
    const nrm = new THREE.Vector2(-dir.y, dir.x)
    if (i > 0) along += p.distanceTo(pts[i - 1])
    pos.push(p.x + nrm.x * width / 2, 0.03, p.y + nrm.y * width / 2, p.x - nrm.x * width / 2, 0.03, p.y - nrm.y * width / 2)
    uv.push(0, along, width, along)
    wide.push(width, width)
    if (i < pts.length - 1) {
      const k = i * 2
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  })
  // Where a tight bend folds the strip, turn the folded triangles to face up again.
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]
    const cross = (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2])
    if (cross < 0) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]]
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  // How wide the road is, so the material can fade its edges into the sand.
  g.setAttribute('width', new THREE.Float32BufferAttribute(wide, 1))
  g.setIndex(idx)
  // Flat road: normals straight up, so tight bends that fold the strip never shade dark.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return g
}

function Ground() {
  const m = madinahMaterials()
  const low = useLowQuality()
  const tex = useTexture(SAND_TEX) as SandTex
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
    return g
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
    const geos: THREE.BufferGeometry[] = []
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
      geos.push(g)
    }
    return mergeGeometries(geos)!
  }, [])
  return (
    <group>
      <mesh geometry={ground} material={sand.ground} receiveShadow />
      <mesh geometry={roads} material={sand.road} receiveShadow />
      <mesh geometry={rocks} material={m.lava} castShadow receiveShadow />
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
function Merged({ parts, shadows = true, low = false, house = false }: { parts: Map<Mat, THREE.BufferGeometry>; shadows?: boolean; low?: boolean; house?: boolean }) {
  const m = useMadinahPbr()
  return (
    <group>
      {[...parts].map(([mat, g]) => (
        <mesh key={mat} name={mat} geometry={g} material={m[mat === 'mud' && low ? 'mudLow' : mat]} castShadow={shadows && !NO_SHADOW.has(mat) && !(house && INDOORS.has(mat))} receiveShadow />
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

function Houses() {
  const { chunks, rooms } = useMemo(() => buildHouses(), [])
  const low = useLowQuality()
  useLayoutEffect(() => void (HOUSE_PROPS.shown = !low), [low])
  return (
    <group>
      {chunks.map((c, i) => (
        <group key={i}>
          <Merged parts={c.houses} low={low} house />
          {/* Pots, sacks, mats and benches by the doors: left out on the low setting. */}
          {!low && <Merged parts={c.props} shadows={false} />}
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

/*
 * Date palms: one model built in Blender from the owner's sketch (tools/blender/kurma/kurma.py),
 * drawn as instanced meshes. Every palm has a trunk and crown; some also carry date bunches.
 */
const PALM_MODEL = '/models/alam/kurma-rendah.glb'
/** The same palm with a third of the triangles, for those too far off to tell. */
const PALM_FAR = '/models/alam/kurma-jauh.glb'
const PALM_NEAR = { high: 36, low: 22 }
const TEX = '/textures/madinah/'
/** Palms that carry dates: about three in five, picked by position in the list. */
const bearsFruit = (i: number) => (i * 7) % 5 < 3
/** Date bunches are small: drawn only on palms this near the player (rechecked twice a second). */
const FRUIT_SHOWN = { high: 34, low: 22 }
/** Trunks and crowns are grouped by 60 m cells, so cells out of view (and out of the shadow) are skipped. */
const PALM_CELL = 60
const PALM_CELLS = (() => {
  const cells = new Map<string, number[]>()
  LAYOUT.palms.forEach(([x, z], i) => {
    const key = `${Math.floor(x / PALM_CELL)},${Math.floor(z / PALM_CELL)}`
    cells.set(key, [...(cells.get(key) ?? []), i])
  })
  return [...cells.values()]
})()

const PALM_TEX = {
  bark: TEX + 'kurma_batang_diff.webp',
  barkN: TEX + 'kurma_batang_nor_gl.webp',
  barkA: TEX + 'kurma_batang_arm.webp',
  frond: TEX + 'kurma_pelepah_diff.webp',
}
// Fetched with everything else when the world opens, not after the palms' turn comes.
useGLTF.preload([PALM_MODEL, PALM_FAR])
useTexture.preload(Object.values(PALM_TEX))
useTexture.preload(Object.values(SAND_TEX))

function Palms() {
  const low = useLowQuality()
  const [gltf, distant] = useGLTF([PALM_MODEL, PALM_FAR])
  const tex = useTexture(PALM_TEX)
  const parts = useMemo(() => {
    const geo = (name: string) => (gltf.scene.getObjectByName(name) as THREE.Mesh).geometry
    // Own copies of the loaded textures (sharing their images), set up for this model.
    const setUp = (t: THREE.Texture, colour: boolean, wrap: boolean) => {
      const c = t.clone()
      if (wrap) c.wrapS = c.wrapT = THREE.RepeatWrapping
      if (colour) c.colorSpace = THREE.SRGBColorSpace
      c.anisotropy = 8
      c.needsUpdate = true
      return c
    }
    const barkA = setUp(tex.barkA, false, true)
    const bark = new THREE.MeshStandardMaterial({
      map: setUp(tex.bark, true, true),
      normalMap: setUp(tex.barkN, false, true),
      roughnessMap: barkA,
      aoMap: barkA,
      aoMapIntensity: 0.4,
      color: new THREE.Color(1.3, 1.22, 1.12),
      normalScale: new THREE.Vector2(1.3, 1.3),
    })
    // Alpha-tested leaflets, lit on both sides; the shadow follows the leaflets too.
    // Toned down towards the grey-green of leaves that live in dust and sun.
    const frond = new THREE.MeshStandardMaterial({ map: setUp(tex.frond, true, false), color: new THREE.Color(0.8, 0.74, 0.62), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.72 })
    // The leaflet normals point up (set in Blender); keep them on the underside too, so fronds
    // seen from below are lit like the sky-facing side instead of turning black.
    frond.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
      )
    }
    // Golden dates as in the sketch; a little glow keeps them golden in the crown's shade.
    const dates = new THREE.MeshStandardMaterial({ color: '#f2b334', emissive: '#a8620c', emissiveIntensity: 0.35, roughness: 0.4 })
    return [
      { geo: geo('batang'), mat: bark, fruit: false },
      { geo: geo('pelepah'), mat: frond, fruit: false },
      { geo: geo('tandan'), mat: frond, fruit: true },
      { geo: geo('buah'), mat: dates, fruit: true },
    ]
  }, [gltf, tex])
  const farGeo = useMemo(() => parts.map((_, k) => (k < 2 ? (distant.scene.getObjectByName(k ? 'pelepah' : 'batang') as THREE.Mesh).geometry : null)), [distant, parts])
  const matrices = useMemo(() => {
    const o = new THREE.Object3D()
    return LAYOUT.palms.map(([x, z], i) => {
      const s = 0.9 + ((i * 37) % 10) / 30
      o.position.set(x, 0, z)
      o.rotation.set(((i % 5) - 2) * 0.02, i * 1.7, ((i % 3) - 1) * 0.025)
      o.scale.set(s, s * (0.95 + ((i * 13) % 7) / 40), s)
      o.updateMatrix()
      return o.matrix.clone()
    })
  }, [])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  /** Fills a part's instances with the palms that pass `keep`. */
  const fill = (k: number, keep: (i: number) => boolean) => {
    const mesh = refs.current[k]
    if (!mesh) return
    let n = 0
    matrices.forEach((m, i) => {
      if (keep(i)) mesh.setMatrixAt(n++, m)
    })
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }
  const cellRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const nextCheck = useRef(0)
  useFrame(({ clock }) => {
    // The clock starts from nothing again when the world has waited behind the settings.
    const wait = nextCheck.current - clock.elapsedTime
    if (wait > 0 && wait <= 0.5) return
    nextCheck.current = clock.elapsedTime + 0.5
    const level = low ? 'low' : 'high'
    const away = LAYOUT.palms.map(([x, z]) => Math.hypot(x - playerPosition.x, z - playerPosition.z))
    parts.forEach((part, k) => {
      if (part.fruit) return fill(k, (i) => bearsFruit(i) && away[i] < FRUIT_SHOWN[level])
      // Near palms in full; the rest, cell by cell, as the lighter model.
      fill(k, (i) => away[i] < PALM_NEAR[level])
      PALM_CELLS.forEach((list, c) => {
        const mesh = cellRefs.current[c * parts.length + k]
        if (!mesh) return
        let n = 0
        for (const i of list) if (away[i] >= PALM_NEAR[level]) mesh.setMatrixAt(n++, matrices[i])
        mesh.count = n
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
      })
    })
  })
  return (
    <group>
      {PALM_CELLS.map((list, c) =>
        parts.map((part, k) =>
          part.fruit ? null : (
            <instancedMesh
              key={`${c}-${k}`}
              ref={(m) => {
                cellRefs.current[c * parts.length + k] = m
              }}
              args={[farGeo[k]!, part.mat, list.length]}
              castShadow
              receiveShadow
            />
          ),
        ),
      )}
      {parts.map((part, k) => (
        <instancedMesh
          key={k}
          ref={(m) => {
            refs.current[k] = m
          }}
          args={[part.geo, part.mat, LAYOUT.palms.length]}
          castShadow={!part.fruit}
          receiveShadow
        />
      ))}
    </group>
  )
}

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
      <Palms />
      <Kebun />
      <Portal />
    </group>
  )
}
