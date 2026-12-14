import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { stoneBox } from '../architecture/stone'
import {
  HALF,
  HOUSE_OF_LEARNING,
  LAYOUT,
  LEARNING_WALLS,
  MINARETS,
  MOSQUE,
  MOSQUE_WALLS,
  PORTAL,
  houseHeight,
  mosqueColumns,
  mosqueRoofs,
  type Box,
} from './layout'
import { madinahMaterials } from './materials'

/*
 * Madinah blockout: everything is built from code. Shapes are deliberately
 * simple; each area gets its detail pass after the owner approves the layout.
 */

function boxGeo(b: Box, y0 = 0) {
  const w = b.maxX - b.minX
  const d = b.maxZ - b.minZ
  const g = stoneBox(w, b.height, d)
  g.translate((b.minX + b.maxX) / 2, y0 + b.height / 2, (b.minZ + b.maxZ) / 2)
  return g
}

function useMerged(make: () => THREE.BufferGeometry[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => mergeGeometries(make(), false)!, [])
}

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
  g.setIndex(idx)
  // Flat road: normals straight up, so tight bends that fold the strip never shade dark.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return g
}

function Ground() {
  const m = madinahMaterials()
  const ground = useMemo(() => {
    const size = 1400
    const seg = 175
    const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2)
    const pos = g.getAttribute('position') as THREE.BufferAttribute
    const uv = g.getAttribute('uv') as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      uv.setXY(i, uv.getX(i) * size, uv.getY(i) * size)
      // Large soft patches so the sand does not look like one repeated tile.
      const n = valueNoise(x / 38, z / 38) * 0.6 + valueNoise(x / 11 + 40, z / 11) * 0.4
      // Low dunes only outside the city, where nobody walks.
      const out = Math.max(Math.abs(x) - (HALF + 45), Math.abs(z) - (HALF + 25), 0)
      const dune = Math.min(out / 60, 1) * (valueNoise(x / 70 + 9, z / 90) * 9 + valueNoise(x / 23, z / 23 + 5) * 2.5)
      pos.setY(i, dune)
      const k = 0.84 + n * 0.24 + Math.min(dune, 8) * 0.012
      colors[i * 3] = k
      colors[i * 3 + 1] = k * 0.985
      colors[i * 3 + 2] = k * 0.96
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    g.computeVertexNormals()
    return g
  }, [])
  const roads = useMemo(() => mergeGeometries([ribbon(LAYOUT.road, 11), ribbon(LAYOUT.roadEast, 7)])!, [])
  const rocks = useMemo(() => {
    const geos: THREE.BufferGeometry[] = []
    let s = 7
    const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    for (const side of [-1, 1]) {
      for (let i = 0; i < 260; i++) {
        const x = side * (HALF - 28 + r() * 60)
        const z = -HALF - 20 + r() * (LAYOUT.size + 40)
        const size = 0.6 + r() * 2.4
        const g = new THREE.DodecahedronGeometry(size, 0)
        g.scale(1, 0.45 + r() * 0.4, 1)
        g.rotateY(r() * 6)
        g.translate(x, size * 0.15, z)
        geos.push(g)
      }
    }
    return mergeGeometries(geos)!
  }, [])
  return (
    <group>
      <mesh geometry={ground} material={m.sand} receiveShadow />
      <mesh geometry={roads} material={m.road} receiveShadow />
      <mesh geometry={rocks} material={m.lava} castShadow receiveShadow />
      {/* Harrah: darker ground under the lava field. */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (HALF + 2), 0.015, 0]} rotation-x={-Math.PI / 2} receiveShadow>
          <planeGeometry args={[64, LAYOUT.size + 60]} />
          <meshStandardMaterial color="#6b5848" roughness={1} />
        </mesh>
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

/** Uhud on the northern horizon, and low hills around: scenery only, out of reach. */
function DistantHills() {
  const geo = useMemo(
    () =>
      mergeGeometries([
        // Uhud: a long reddish ridge to the north.
        ridge(-60, -1600, 1900, 420, 230, 1),
        ridge(-700, -1420, 700, 260, 90, 4),
        // Low hills to the south and the sides.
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

/* ---------- houses ---------- */

function Houses() {
  const m = madinahMaterials()
  const walls = useMerged(() =>
    LAYOUT.houses.map(([x, z, w, d], i) => {
      const g = stoneBox(w, houseHeight(i), d)
      g.translate(x, houseHeight(i) / 2, z)
      return g
    }),
  )
  // A low parapet around each flat roof, and dark door openings.
  const trims = useMerged(() =>
    LAYOUT.houses.flatMap(([x, z, w, d], i) => {
      const h = houseHeight(i)
      const t = 0.25
      const top = (gw: number, gd: number, gx: number, gz: number) => {
        const g = stoneBox(gw, 0.5, gd)
        g.translate(gx, h + 0.25, gz)
        return g
      }
      return [top(w, t, x, z - d / 2 + t / 2), top(w, t, x, z + d / 2 - t / 2), top(t, d, x - w / 2 + t / 2, z), top(t, d, x + w / 2 - t / 2, z)]
    }),
  )
  const doors = useMerged(() =>
    LAYOUT.houses.map(([x, z, w, d], i) => {
      const g = new THREE.BoxGeometry(1.3, 2.2, 0.08)
      // Doors face the nearest road side (simply: towards x = 0).
      const side = i % 2 === 0 ? 1 : -1
      g.translate(x + (w / 4) * side * 0.5, 1.1, z + (d / 2 + 0.04) * (z < 0 ? 1 : -1))
      return g
    }),
  )
  return (
    <group>
      <mesh geometry={walls} material={m.mud} castShadow receiveShadow />
      <mesh geometry={trims} material={m.mudDark} castShadow />
      <mesh geometry={doors}>
        <meshStandardMaterial color="#3a2618" roughness={1} />
      </mesh>
    </group>
  )
}

/* ---------- Masjid Nabawi (blockout) ---------- */

function Mosque() {
  const m = madinahMaterials()
  const walls = useMerged(() => [...MOSQUE_WALLS.map((b) => boxGeo(b)), boxGeo(MOSQUE.hujrah)])
  const columns = useMerged(() =>
    mosqueColumns().map(([x, z]) => {
      const g = new THREE.CylinderGeometry(0.32, 0.38, MOSQUE.roofHeight, 10)
      g.translate(x, MOSQUE.roofHeight / 2, z)
      return g
    }),
  )
  // Roofs face downward only: seen from inside, see-through from the player's camera above.
  const roofs = useMerged(() =>
    mosqueRoofs().map((r) => {
      const g = new THREE.PlaneGeometry(r.w, r.h).rotateX(Math.PI / 2)
      g.translate(r.x, MOSQUE.roofHeight, r.z)
      return g
    }),
  )
  const minarets = useMerged(() =>
    MINARETS.flatMap(([x, z]) => {
      const shaft = stoneBox(3.4, 16, 3.4)
      shaft.translate(x, 8, z)
      const gallery = stoneBox(4.4, 0.6, 4.4)
      gallery.translate(x, 16.3, z)
      const top = stoneBox(2.2, 2.4, 2.2)
      top.translate(x, 17.8, z)
      return [shaft, gallery, top]
    }),
  )
  const floor = useMemo(() => {
    const g = stoneBox(MOSQUE.maxX - MOSQUE.minX - 2, 0.12, MOSQUE.maxZ - MOSQUE.minZ - 2)
    g.translate((MOSQUE.minX + MOSQUE.maxX) / 2, 0.06, (MOSQUE.minZ + MOSQUE.maxZ) / 2)
    return g
  }, [])
  return (
    <group>
      <mesh geometry={floor} material={m.limewash} receiveShadow />
      <mesh geometry={walls} material={m.limewash} castShadow receiveShadow />
      <mesh geometry={columns} material={m.wood} castShadow />
      <mesh geometry={roofs} receiveShadow>
        <meshStandardMaterial color="#6e5236" roughness={1} side={THREE.FrontSide} />
      </mesh>
      <mesh geometry={minarets} material={m.limewash} castShadow />
    </group>
  )
}

/* ---------- rumah ilmu ---------- */

function HouseOfLearning() {
  const m = madinahMaterials()
  const walls = useMerged(() => LEARNING_WALLS.map((b) => boxGeo(b)))
  const h = HOUSE_OF_LEARNING
  return (
    <group>
      <mesh geometry={walls} material={m.limewash} castShadow receiveShadow />
      {/* Shaded reading benches along the inner walls. */}
      <mesh position={[(h.minX + h.maxX) / 2, 0.25, h.minZ + 3]} castShadow receiveShadow>
        <boxGeometry args={[h.maxX - h.minX - 4, 0.5, 2]} />
        <meshStandardMaterial color="#8a6a48" roughness={0.9} />
      </mesh>
      <mesh position={[(h.minX + h.maxX) / 2, 0.25, h.maxZ - 3]} castShadow receiveShadow>
        <boxGeometry args={[h.maxX - h.minX - 4, 0.5, 2]} />
        <meshStandardMaterial color="#8a6a48" roughness={0.9} />
      </mesh>
    </group>
  )
}

/* ---------- pasar, karavan, kebun ---------- */

function Stalls() {
  const m = madinahMaterials()
  const frames = useMerged(() =>
    LAYOUT.stalls.flatMap(([x, z]) => {
      const out: THREE.BufferGeometry[] = []
      for (const [dx, dz] of [[-2.8, -2], [2.8, -2], [-2.8, 2], [2.8, 2]]) {
        const p = new THREE.CylinderGeometry(0.09, 0.09, 2.8, 6)
        p.translate(x + dx, 1.4, z + dz)
        out.push(p)
      }
      const counter = new THREE.BoxGeometry(5, 0.9, 1.2)
      counter.translate(x, 0.45, z + (x < 0 ? 1.2 : -1.2))
      out.push(counter)
      return out
    }),
  )
  return (
    <group>
      <mesh geometry={frames} material={m.wood} castShadow receiveShadow />
      {LAYOUT.stalls.map(([x, z, colour], i) => (
        <mesh key={i} position={[x, 2.9, z]} rotation-z={x < 0 ? -0.12 : 0.12} castShadow>
          <boxGeometry args={[6.2, 0.06, 4.6]} />
          <meshStandardMaterial color={colour} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}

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

/** Date palms as two instanced meshes (trunks and crowns) for speed. */
function Palms() {
  const m = madinahMaterials()
  const trunkRef = useRef<THREE.InstancedMesh>(null)
  const crownRef = useRef<THREE.InstancedMesh>(null)
  const geos = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.22, 0.34, 7, 7, 4).translate(0, 3.5, 0)
    const fronds: THREE.BufferGeometry[] = []
    for (let i = 0; i < 9; i++) {
      const f = new THREE.PlaneGeometry(3.6, 0.7, 6, 1)
      const p = f.getAttribute('position') as THREE.BufferAttribute
      for (let v = 0; v < p.count; v++) {
        const x = p.getX(v) + 1.8
        p.setXYZ(v, x, Math.sin((x / 3.6) * Math.PI * 0.8) * 0.9 - (x * x) / 9, p.getY(v))
      }
      f.rotateY((i / 9) * Math.PI * 2)
      fronds.push(f)
    }
    const crown = mergeGeometries(fronds)!.translate(0, 7, 0)
    crown.computeVertexNormals()
    return { trunk, crown }
  }, [])
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    LAYOUT.palms.forEach(([x, z], i) => {
      const s = 0.8 + ((i * 37) % 10) / 25
      o.position.set(x, 0, z)
      o.rotation.set(((i % 5) - 2) * 0.03, i * 1.7, ((i % 3) - 1) * 0.04)
      o.scale.set(s, s, s)
      o.updateMatrix()
      trunkRef.current!.setMatrixAt(i, o.matrix)
      crownRef.current!.setMatrixAt(i, o.matrix)
    })
    trunkRef.current!.instanceMatrix.needsUpdate = true
    crownRef.current!.instanceMatrix.needsUpdate = true
  }, [])
  return (
    <group>
      <instancedMesh ref={trunkRef} args={[geos.trunk, m.palmTrunk, LAYOUT.palms.length]} castShadow />
      <instancedMesh ref={crownRef} args={[geos.crown, m.frond, LAYOUT.palms.length]} castShadow />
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
      <Mosque />
      <HouseOfLearning />
      <Stalls />
      <Tents />
      <Palms />
      <Well />
      <Portal />
    </group>
  )
}
