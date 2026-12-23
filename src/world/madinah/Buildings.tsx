import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildHouses, type RoomChunk } from './houses'
import { playerPosition } from './playerState'
import { Builder, type Mat } from './kit'
import { useMadinahPbr } from './pbr'
import { SAND_TEX, sandMaterials, type SandTex } from './sand'
import { useLowQuality } from './worldStore'
import {
  BOUNDS,
  HALF,
  HOUSE_OF_LEARNING,
  LAYOUT,
  LEARNING_WALLS,
  PORTAL,
} from './layout'
import { madinahMaterials } from './materials'

/*
 * Madinah blockout: everything is built from code. Shapes are deliberately
 * simple; each area gets its detail pass after the owner approves the layout.
 */

/* ---------- ground, roads, harrah, distant hills ---------- */

function hash(x: number, z: number) {
  const k = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return k - Math.floor(k)
}

/** Smooth 0..1 noise for ground colour and dunes. */
function valueNoise(x: number, z: number) {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const fx = x - xi
  const fz = z - zi
  const u = fx * fx * (3 - 2 * fx)
  const v = fz * fz * (3 - 2 * fz)
  const a = hash(xi, zi)
  const b = hash(xi + 1, zi)
  const c = hash(xi, zi + 1)
  const d = hash(xi + 1, zi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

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

/**
 * Where the ground's grid lines fall along one axis, from -edge to edge: every `step` metres up to
 * `inner` either side of the centre, then `outer` cells each side growing to reach the edge.
 */
function groundLine(inner: number, step: number, edge: number, outer: number) {
  const n = Math.ceil(inner / step)
  const near = Array.from({ length: n + 1 }, (_, i) => (i * inner) / n)
  // Cells grow by the same factor each time; find it so the last one lands on the edge.
  let lo = 1
  let hi = 2
  for (let k = 0; k < 60; k++) {
    const r = (lo + hi) / 2
    const span = (step * (r ** outer - 1)) / (r - 1)
    if (span > edge - inner) hi = r
    else lo = r
  }
  const far: number[] = []
  let at = inner
  let cell = step
  for (let i = 0; i < outer; i++) {
    at += cell
    cell *= lo
    far.push(i === outer - 1 ? edge : at)
  }
  const half = [...near, ...far]
  return [...half.slice(1).reverse().map((v) => -v), ...half]
}

function Ground() {
  const m = madinahMaterials()
  const low = useLowQuality()
  const tex = useTexture(SAND_TEX) as SandTex
  const sand = useMemo(() => sandMaterials(tex, low), [tex, low])
  const ground = useMemo(() => {
    // Far enough for Uhud's foot (about a kilometre north). Cells of 8 m where people walk and
    // the dunes begin, then wider and wider towards the horizon, where nobody sees them up close.
    // The world reaches further east than west (Jannatul Baqi'), so x has more fine cells than z.
    const size = 3600
    const lineX = groundLine(BOUNDS.x1 + 70, 8, size / 2, 30)
    const lineZ = groundLine(HALF + 70, 8, size / 2, 30)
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
      // Low dunes only outside the city, where nobody walks.
      const out = Math.max(BOUNDS.x0 - 45 - x, x - (BOUNDS.x1 + 45), Math.abs(z) - (HALF + 25), 0)
      const dune = Math.min(out / 60, 1) * (valueNoise(x / 70 + 9, z / 90) * 9 + valueNoise(x / 23, z / 23 + 5) * 2.5)
      pos.setY(i, dune)
      const past = Math.max(BOUNDS.x0 - x, x - BOUNDS.x1, Math.abs(z) - HALF)
      const g0 = Math.hypot(Math.max(Math.abs(x - LAYOUT.zones.kebun.x) - 34, 0), Math.max(Math.abs(z - LAYOUT.zones.kebun.z) - 65, 0))
      wind[i] = Math.max(0.5 * (1 - Math.min(g0 / 26, 1)), 0.12 + Math.min(Math.max(past + 60, 0) / 90, 1) * 0.88 * (past > -60 ? 1 : 0))
      const k = 0.84 + n * 0.24 + Math.min(dune, 8) * 0.012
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
    () => mergeGeometries([ribbon(LAYOUT.road, 11), ribbon(LAYOUT.roadEast, 7), ...LAYOUT.roadsOut.map(([pts, w]) => ribbon(pts, w))])!,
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
    let s = 7
    const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    for (const side of [-1, 1]) {
      for (let i = 0; i < 500; i++) {
        const x = side < 0 ? BOUNDS.x0 + 28 - r() * 60 : BOUNDS.x1 - 28 + r() * 60
        const z = -HALF - 20 + r() * (LAYOUT.size + 40)
        const size = 0.6 + r() * 2.4
        // A rounded lump, dented all over: worn basalt, not a cut gem.
        const g = new THREE.IcosahedronGeometry(size, 1)
        const p = g.getAttribute('position') as THREE.BufferAttribute
        const seed = r() * 90
        for (let k = 0; k < p.count; k++) {
          const [a, b, c] = [p.getX(k) / size, p.getY(k) / size, p.getZ(k) / size]
          const dent = 0.72 + valueNoise(a * 1.7 + seed, c * 1.7 + b * 1.3) * 0.42 + valueNoise(a * 4 + seed, b * 4 - c * 3) * 0.12
          p.setXYZ(k, p.getX(k) * dent, p.getY(k) * dent, p.getZ(k) * dent)
        }
        g.scale(1, 0.45 + r() * 0.4, 1)
        g.rotateY(r() * 6)
        g.translate(x, size * 0.15, z)
        g.computeVertexNormals()
        geos.push(g)
      }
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

/** A smooth mountain ridge as one height field (no saw-tooth cones). */
function ridge(cx: number, cz: number, length: number, depth: number, height: number, seed: number) {
  const g = new THREE.PlaneGeometry(length, depth, 96, 18).rotateX(-Math.PI / 2)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = p.getZ(i)
    const along = 1 - Math.pow(Math.abs(x) / (length / 2), 2.2)
    const across = Math.max(0, 1 - Math.pow(Math.abs(z) / (depth / 2), 1.6))
    const rough = 0.62 + valueNoise(x / 90 + seed, z / 70) * 0.3 + valueNoise(x / 26 + seed, z / 24) * 0.12
    p.setY(i, Math.max(0, along) * across * rough * height - 4)
  }
  g.computeVertexNormals()
  g.translate(cx, 0, cz)
  return g
}

/** Low hills round the horizon: scenery only, out of reach. */
function DistantHills() {
  const geo = useMemo(
    () =>
      mergeGeometries([
        // Uhud is the owner's model now (AsetMadinah). Low hills to the south and the sides.
        ridge(-200, 1450, 1500, 300, 70, 7),
        ridge(1250, -200, 300, 1400, 80, 11),
        ridge(-1250, -100, 300, 1400, 65, 13),
      ])!,
    [],
  )
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color="#7d4f3c" roughness={1} />
    </mesh>
  )
}

/* ---------- houses, Masjid Nabawi, rumah ilmu (photographed materials) ---------- */

/** Flat or tiny pieces that need not cast shadows (saves drawing them twice). */
const NO_SHADOW = new Set<Mat>(['fabric', 'cloth', 'carpet', 'dark', 'gold', 'glow', 'mirror'])

/** One mesh per material for a merged group of pieces. */
function Merged({ parts, shadows = true }: { parts: Map<Mat, THREE.BufferGeometry>; shadows?: boolean }) {
  const m = useMadinahPbr()
  return (
    <group>
      {[...parts].map(([mat, g]) => (
        <mesh key={mat} geometry={g} material={m[mat]} castShadow={shadows && !NO_SHADOW.has(mat)} receiveShadow />
      ))}
    </group>
  )
}

/** Rooms are drawn only within this distance of the player (their doors close behind anyone farther). */
const ROOMS_SHOWN = 30

/** The furniture of the rooms, square by square of the city: only the squares near the player are drawn. */
function Rooms({ chunks }: { chunks: RoomChunk[] }) {
  const groups = useRef<(THREE.Group | null)[]>([])
  useFrame(() => {
    const { x, z } = playerPosition
    chunks.forEach((c, i) => {
      const g = groups.current[i]
      if (!g) return
      const dx = Math.max(c.minX - x, 0, x - c.maxX)
      const dz = Math.max(c.minZ - z, 0, z - c.maxZ)
      g.visible = Math.hypot(dx, dz) < ROOMS_SHOWN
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
  return (
    <group>
      {chunks.map((c, i) => (
        <group key={i}>
          <Merged parts={c.houses} />
          {/* Pots, sacks, mats and benches by the doors: left out on the low setting. */}
          {!low && <Merged parts={c.props} shadows={false} />}
        </group>
      ))}
      <Rooms chunks={rooms} />
    </group>
  )
}

function HouseOfLearning() {
  const parts = useMemo(() => {
    const b = new Builder()
    for (const w of LEARNING_WALLS) {
      b.soft('plaster', w.maxX - w.minX, w.height, w.maxZ - w.minZ, (w.minX + w.maxX) / 2, 0, (w.minZ + w.maxZ) / 2, undefined, 0.12)
      b.box('plaster', w.maxX - w.minX + 0.1, 0.5, w.maxZ - w.minZ + 0.1, (w.minX + w.maxX) / 2, w.height, (w.minZ + w.maxZ) / 2)
    }
    const h = HOUSE_OF_LEARNING
    // Over the doorway: a wall on a palm-trunk lintel (the plank doors swing below it, doors.ts).
    b.soft('plaster', h.wall, h.height - 2.85, h.doorWidth + 0.2, h.maxX - h.wall / 2, 2.85, h.doorZ, undefined, 0.08)
    b.box('bark', h.wall + 0.3, 0.25, h.doorWidth + 0.8, h.maxX - h.wall / 2, 2.8, h.doorZ)
    // Shaded reading benches along the inner walls.
    for (const z of [h.minZ + 3, h.maxZ - 3]) b.box('planks', h.maxX - h.minX - 4, 0.5, 2, (h.minX + h.maxX) / 2, 0, z)
    b.box('clay', h.maxX - h.minX - 1, 0.06, h.maxZ - h.minZ - 1, (h.minX + h.maxX) / 2, 0, (h.minZ + h.maxZ) / 2)
    return b.merged()
  }, [])
  return <Merged parts={parts} />
}

/* ---------- pasar, karavan, kebun ---------- */

function Tents() {
  return (
    <group>
      {LAYOUT.tents.map(([x, z, colour], i) => (
        <mesh key={i} position={[x, 1.5, z]} rotation-y={i * 0.7} castShadow receiveShadow>
          <coneGeometry args={[2.6, 3, 4]} />
          <meshStandardMaterial color={colour} roughness={0.95} />
        </mesh>
      ))}
    </group>
  )
}

/*
 * Date palms: one model built in Blender from the owner's sketch (tools/blender/kurma/kurma.py),
 * drawn as instanced meshes. Every palm has a trunk and crown; some also carry date bunches.
 */
const PALM_MODEL = '/models/alam/kurma-rendah.glb'
const TEX = '/textures/madinah/'
/** Palms that carry dates: about three in five, picked by position in the list. */
const bearsFruit = (i: number) => (i * 7) % 5 < 3
/** Date bunches are small: drawn only on palms this near the player (rechecked twice a second). */
const FRUIT_SHOWN = 45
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
useGLTF.preload(PALM_MODEL)
useTexture.preload(Object.values(PALM_TEX))
useTexture.preload(Object.values(SAND_TEX))

function Palms() {
  const gltf = useGLTF(PALM_MODEL)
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
    const frond = new THREE.MeshStandardMaterial({ map: setUp(tex.frond, true, false), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.78 })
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
  useLayoutEffect(() => {
    // Trunks and crowns: fixed, one instanced mesh per part and cell.
    PALM_CELLS.forEach((list, c) => {
      parts.forEach((part, k) => {
        const mesh = cellRefs.current[c * parts.length + k]
        if (!mesh || part.fruit) return
        list.forEach((i, n) => mesh.setMatrixAt(n, matrices[i]))
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
      })
    })
  }, [parts, matrices])
  const nextCheck = useRef(0)
  useFrame(({ clock }) => {
    if (clock.elapsedTime < nextCheck.current) return
    nextCheck.current = clock.elapsedTime + 0.5
    const near = (i: number) => {
      const [x, z] = LAYOUT.palms[i]
      return bearsFruit(i) && Math.hypot(x - playerPosition.x, z - playerPosition.z) < FRUIT_SHOWN
    }
    parts.forEach((part, k) => {
      if (part.fruit) fill(k, near)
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
              args={[part.geo, part.mat, list.length]}
              castShadow
              receiveShadow
            />
          ),
        ),
      )}
      {parts.map((part, k) =>
        part.fruit ? (
          <instancedMesh
            key={k}
            ref={(m) => {
              refs.current[k] = m
            }}
            args={[part.geo, part.mat, LAYOUT.palms.length]}
            receiveShadow
          />
        ) : null,
      )}
    </group>
  )
}

function Well() {
  const m = madinahMaterials()
  const [x, z] = LAYOUT.well
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={0.5} castShadow receiveShadow material={m.limewash}>
        <cylinderGeometry args={[1.7, 1.8, 1, 20, 1, true]} />
      </mesh>
      <mesh position-y={0.55} rotation-x={-Math.PI / 2} material={m.water}>
        <circleGeometry args={[1.6, 20]} />
      </mesh>
      {[-1.5, 1.5].map((dx) => (
        <mesh key={dx} position={[dx, 1.6, 0]} material={m.wood} castShadow>
          <boxGeometry args={[0.2, 2.2, 0.2]} />
        </mesh>
      ))}
      <mesh position-y={2.7} rotation-z={Math.PI / 2} material={m.wood}>
        <cylinderGeometry args={[0.1, 0.1, 3.4, 8]} />
      </mesh>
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
      <DistantHills />
      <Houses />
      <HouseOfLearning />
      <Tents />
      <Palms />
      <Well />
      <Portal />
    </group>
  )
}
