import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BASIN, BASKETS, BEDS, BRIDGE, CHANNEL, CHANNELS, DRYING, GARDEN, GATES, LADDER, LADDER_PALM, MATS, WALL, WALL_LINES, type Line } from './kebun'
import { Builder, Frame, hash2, type Mat } from './kit'
import { LAYOUT } from './layout'
import { useMadinahPbr } from './pbr'
import { playerPosition } from './playerState'
import { SAND_TEX, sandMaterials, type SandTex } from './sand'
import { pool, sheet, spoutAt, waterMaterial, waterTime, withFlow } from './air'
import { useLowQuality } from './worldStore'

/*
 * The date garden, built in code (see kebun.ts for where things stand): mud wall and gateways, a stone
 * well with its pulley and bucket, the basin it fills, earth channels, vegetable beds, the drying place
 * and a ladder against a palm. The palms themselves are in Buildings.tsx.
 */

const [WX, WZ] = LAYOUT.well
/** Shown from this far off (metres from the garden's edge); the small plants from closer. */
const SEEN = 230
const PLANTS_SEEN = 70

/** Smooth 0..1 noise along a line. */
const wobble = (t: number, salt: number) => {
  const i = Math.floor(t)
  const f = t - i
  return THREE.MathUtils.lerp(hash2(i, salt), hash2(i + 1, salt), f * f * (3 - 2 * f))
}

/** Sweeps a cross-section (across, up) along a straight run, asking `at` for its shape every `step` metres. */
function sweep(a: [number, number], b: [number, number], step: number, at: (s: number) => [number, number][], caps = true) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const n = Math.max(1, Math.ceil(len / step))
  const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
  const pos: number[] = []
  const idx: number[] = []
  let m = 0
  for (let i = 0; i <= n; i++) {
    const s = (len * i) / n
    const ring = at(s)
    m = ring.length
    for (const [o, y] of ring) pos.push(a[0] + ux * s - uz * o, y, a[1] + uz * s + ux * o)
    if (i < n)
      for (let k = 0; k < m - 1; k++) {
        const p = i * m + k
        idx.push(p, p + 1, p + m, p + 1, p + m + 1, p + m)
      }
  }
  if (caps)
    for (let k = 1; k < m - 1; k++) {
      idx.push(0, k + 1, k)
      idx.push(n * m, n * m + k, n * m + k + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/* ---------- wall and gateways ---------- */

/** Hand-laid mud: the top is worn round and never level, the foot spreads. */
function wall(b: Builder, line: Line) {
  line.slice(1).forEach((p, i) => {
    const salt = 3 + i * 7 + line[0][1]
    b.setTint(0.96 + hash2(i, salt) * 0.08)
    b.add(
      'clay',
      sweep(line[i], p, 0.6, (s) => {
        const h = WALL.height - 0.1 + wobble(s / 2.3, salt) * 0.16 + wobble(s / 0.7, salt + 1) * 0.05
        const t = WALL.thick / 2 + wobble(s / 1.6, salt + 2) * 0.03
        return [
          [-t - 0.09, 0],
          [-t - 0.02, 0.22],
          [-t + 0.02, h - 0.14],
          [-t * 0.6, h - 0.02],
          [0, h + 0.03],
          [t * 0.6, h - 0.02],
          [t - 0.02, h - 0.14],
          [t + 0.02, 0.22],
          [t + 0.09, 0],
        ]
      }),
    )
  })
}

function gateway(b: Builder, x: number, z0: number, z1: number) {
  for (const z of [z0, z1]) {
    b.setTint(1.02)
    b.soft('clay', 0.95, 1.75, 0.95, x, 0, z, undefined, 0.14)
    b.soft('clay', 1.12, 0.2, 1.12, x, 1.68, z, undefined, 0.09)
    b.add('clay', new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 1.86, z))
    // A foot of rough stones.
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2
      b.setTint(0.8 + hash2(k, z) * 0.3)
      b.soft('sandstone', 0.3 + hash2(k, z + 1) * 0.14, 0.2 + hash2(k, z + 2) * 0.12, 0.28, x + Math.cos(a) * 0.56, 0, z + Math.sin(a) * 0.56, undefined, 0.09)
    }
  }
}

/* ---------- well and basin ---------- */

const WELL_R = 1.62
/** The gutter runs downhill from the well's rim to its lip over the basin. */
const GUTTER = { x0: WX + 1.35, x1: WX + 3.3, y0: 1.2, y1: 1.06 }
const slope = (g: THREE.BufferGeometry) => {
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + THREE.MathUtils.mapLinear(p.getX(i), GUTTER.x0, GUTTER.x1, GUTTER.y0, GUTTER.y1))
  g.computeVertexNormals()
  return g
}
/** Where the water leaves the gutter. */
const LIP = { x: GUTTER.x1, y: GUTTER.y1 - 0.07, z: WZ }
const WELL_WATER = 0.62

function ringOfStones(b: Builder, r: number, y: number, h: number, depth: number, n: number, turn: number) {
  for (let k = 0; k < n; k++) {
    const a = ((k + turn) / n) * Math.PI * 2
    const f = new Frame(WX + Math.sin(a) * r, WZ + Math.cos(a) * r, a)
    b.setTint(0.78 + hash2(k + y * 31, r) * 0.4)
    const w = ((Math.PI * 2 * r) / n) * (0.93 + hash2(k, y) * 0.04)
    b.soft('sandstone', w, h - 0.025, depth + hash2(k, y + 4) * 0.05, 0, y, 0, f, 0.055)
  }
}

function well(b: Builder) {
  // Worn paving round the well.
  for (let ring = 0; ring < 2; ring++) {
    const n = 17 + ring * 6
    for (let k = 0; k < n; k++) {
      const a = ((k + ring * 0.5) / n) * Math.PI * 2
      const r = 2.1 + ring * 0.62
      if (Math.abs(WX + Math.sin(a) * r - BASIN.x) < BASIN.w / 2 && Math.abs(WZ + Math.cos(a) * r - BASIN.z) < BASIN.d / 2) continue
      b.setTint(0.72 + hash2(k, ring + 9) * 0.35)
      b.soft('sandstone', ((Math.PI * 2 * r) / n) * 0.94, 0.07, 0.58, 0, 0, 0, new Frame(WX + Math.sin(a) * r, WZ + Math.cos(a) * r, a), 0.03)
    }
  }
  for (let c = 0; c < 3; c++) ringOfStones(b, WELL_R, c * 0.28, 0.28, 0.4, 17, c * 0.5)
  ringOfStones(b, WELL_R, 0.84, 0.15, 0.52, 13, 0.25)
  b.setTint(0.4)
  b.add('clay', new THREE.CylinderGeometry(WELL_R - 0.13, WELL_R - 0.13, 0.94, 28, 1, true).scale(-1, 1, 1).translate(WX, 0.47, WZ))
  // Palm-trunk posts, forked at the top, and the beam that carries the pulley.
  b.setTint(0.95)
  for (const s of [-1, 1]) {
    b.cylinder('bark', 0.1, 0.14, 2.9, 10, (g) => g.rotateX(s * 0.07).translate(WX, 1.45, WZ + s * 1.95))
    for (const t of [-1, 1]) b.cylinder('wood', 0.045, 0.06, 0.42, 7, (g) => g.rotateZ(t * 0.45).translate(WX - t * 0.09, 2.95, WZ + s * 1.85))
    // Braces.
    b.cylinder('wood', 0.045, 0.05, 1.3, 7, (g) => g.rotateX(-s * 0.75).translate(WX, 2.35, WZ + s * 1.45))
  }
  b.cylinder('wood', 0.085, 0.095, 4.3, 10, (g) => g.rotateX(Math.PI / 2).translate(WX, 2.88, WZ))
  // Pulley cheeks.
  for (const s of [-1, 1]) b.box('wood', 0.09, 0.5, 0.045, WX, 2.36, WZ + s * 0.1)
  // The rope's far end, tied to a post.
  b.setTint(1)
  for (let k = 0; k < 4; k++) b.add('thatch', new THREE.TorusGeometry(0.135, 0.018, 5, 14).rotateX(Math.PI / 2).translate(WX, 1.0 + k * 0.035, WZ + 1.98))

  // The basin: stone walls, a plastered rim.
  const { x, z, w, d, h, wall: t } = BASIN
  const stones = (cx: number, cz: number, len: number, rot: number) => {
    for (let c = 0; c < 2; c++) {
      const n = Math.round(len / 0.46)
      for (let k = 0; k < n; k++) {
        b.setTint(0.8 + hash2(k + c * 13, cx + cz) * 0.36)
        b.soft('sandstone', len / n - 0.02, h / 2 - 0.02, t, -len / 2 + ((k + 0.5) * len) / n, (c * h) / 2, 0, new Frame(cx, cz, rot), 0.05)
      }
    }
    b.setTint(1)
    b.soft('plaster', len + 0.06, 0.07, t + 0.08, 0, h - 0.03, 0, new Frame(cx, cz, rot), 0.03)
  }
  stones(x, z - d / 2 + t / 2, w, 0)
  stones(x, z + d / 2 - t / 2, w, 0)
  stones(x - w / 2 + t / 2, z, d - t * 2, Math.PI / 2)
  stones(x + w / 2 - t / 2, z, d - t * 2, Math.PI / 2)
  // Outlets: a stone lip on the north and south side, where the channels begin.
  for (const s of [-1, 1]) {
    b.setTint(0.85)
    b.soft('sandstone', 0.6, 0.12, 0.5, x, h - 0.1, z + s * (d / 2 + 0.05), undefined, 0.04)
  }
  // A hollowed half trunk carries the drawn water from the well to the basin.
  b.setTint(0.9)
  const turn = [...Array(9).keys()].map((k) => Math.PI + (k / 8) * Math.PI)
  const hollow = (r: number, list: number[]) => list.map((a): [number, number] => [Math.cos(a) * r, Math.sin(a) * r])
  const g = sweep([GUTTER.x0, WZ], [GUTTER.x1, WZ], 0.4, () => [...hollow(0.17, turn), ...hollow(0.13, [...turn].reverse())])
  b.add('wood', slope(g))
}


/* ---------- channels and beds ---------- */

function banks(b: Builder) {
  const { half, bank, bankH } = CHANNEL
  CHANNELS.forEach(({ a, b: e }, i) => {
    for (const side of [-1, 1]) {
      const salt = i * 5 + side
      b.setTint(0.74 + hash2(i, side) * 0.06)
      const ring = (s: number): [number, number][] => {
        const j = (wobble(s / 1.1, salt) - 0.5) * 0.09
        const h = bankH + (wobble(s / 0.8, salt + 2) - 0.5) * 0.06
        const r: [number, number][] = [
          [half - 0.08, 0.015],
          [half + 0.05 + j * 0.4, h * 0.8],
          [half + 0.17 + j, h],
          [bank - 0.17 + j, h * 0.55],
          [bank + 0.04, -0.01],
        ]
        const q = r.map(([o, y]): [number, number] => [o * side, y])
        return side > 0 ? q : q.reverse()
      }
      b.add('clay', sweep(a, e, 0.75, ring, false))
    }
  })
}

function bridge(b: Builder) {
  const n = 22
  for (let k = 0; k < n; k++) {
    b.setTint(0.85 + hash2(k, 77) * 0.3)
    const z = BRIDGE.z - BRIDGE.d / 2 + ((k + 0.5) * BRIDGE.d) / n
    const r = 0.155 + hash2(k, 5) * 0.02
    b.cylinder('bark', r, r, BRIDGE.w + (hash2(k, 8) - 0.5) * 0.3, 9, (g) => g.rotateZ(Math.PI / 2).scale(1, 0.62, 1).translate(BRIDGE.x, 0.14, z))
  }
}

function beds(b: Builder) {
  for (const { x, z, w, d } of BEDS) {
    // Raised rows of dark earth.
    for (let r = 0; r < 5; r++) {
      const cx = x - w / 2 + ((r + 0.5) * w) / 5
      b.setTint(0.6 + hash2(r, z) * 0.06)
      b.add(
        'clay',
        sweep([cx, z - d / 2], [cx, z + d / 2], 1.2, (s) => {
          const h = 0.13 + wobble(s, r + x) * 0.04
          return [
            [-0.33, -0.01],
            [-0.18, h * 0.85],
            [0, h],
            [0.18, h * 0.85],
            [0.33, -0.01],
          ]
        }),
      )
    }
  }
}

/* ---------- drying place and ladder ---------- */

function basket(b: Builder, x: number, z: number, s: number) {
  const f = new Frame(x, z, hash2(x, z) * 6)
  b.setTint(1.05)
  b.add('thatch', new THREE.CylinderGeometry(0.29 * s, 0.2 * s, 0.34 * s, 18, 3, true).translate(0, 0.17 * s, 0), f)
  b.add('thatch', new THREE.TorusGeometry(0.29 * s, 0.028 * s, 6, 20).rotateX(Math.PI / 2).translate(0, 0.34 * s, 0), f)
  // Full to the brim: no ground shows between the dates.
  b.setTint(0.22)
  b.add('clay', new THREE.SphereGeometry(0.28 * s, 16, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).translate(0, 0.295 * s, 0), f)
  b.setTint(1.05)
  for (const t of [-1, 1]) b.add('thatch', new THREE.TorusGeometry(0.075 * s, 0.014 * s, 5, 10, Math.PI).translate(0, 0.36 * s, 0).rotateY(Math.PI / 2).translate(t * 0.29 * s, 0, 0), f)
}

function dryingPlace(b: Builder) {
  const { x, z, w, d, h } = DRYING.shade
  b.setTint(0.95)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylinder('bark', 0.075, 0.1, h, 9, (g) => g.translate(x + (sx * w) / 2, h / 2, z + (sz * d) / 2))
  b.setTint(0.9)
  for (const sx of [-1, 1]) b.cylinder('wood', 0.055, 0.055, d + 0.7, 7, (g) => g.rotateX(Math.PI / 2).translate(x + (sx * w) / 2, h + 0.03, z))
  for (let k = 0; k < 7; k++) b.cylinder('wood', 0.035, 0.035, w + 0.8, 6, (g) => g.rotateZ(Math.PI / 2).translate(x, h + 0.11, z - d / 2 + (k * d) / 6))
  // Two sagging layers of palm leaf.
  for (let l = 0; l < 2; l++) {
    b.setTint(1 - l * 0.1)
    const g = new THREE.BoxGeometry(w + 0.9 - l * 0.3, 0.07, d + 0.9 - l * 0.35, 8, 1, 12)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + h + 0.17 + l * 0.07 + (wobble(p.getX(i) * 1.7 + 9, l) + wobble(p.getZ(i) * 1.3 + 9, l + 3) - 1) * 0.07)
    g.computeVertexNormals()
    b.add('thatch', g.translate(x, 0, z))
  }
  for (const m of MATS) {
    b.setTint(1.1)
    b.box('thatch', m.w, 0.03, m.d, m.x, 0.01, m.z)
    b.setTint(0.3)
    b.box('clay', m.w - 0.3, 0.012, m.d - 0.3, m.x, 0.036, m.z)
    b.setTint(1.1)
    // Bound edges.
    for (const s of [-1, 1]) {
      b.cylinder('thatch', 0.025, 0.025, m.w, 6, (g) => g.rotateZ(Math.PI / 2).translate(m.x, 0.035, m.z + (s * m.d) / 2))
      b.cylinder('thatch', 0.025, 0.025, m.d, 6, (g) => g.rotateX(Math.PI / 2).translate(m.x + (s * m.w) / 2, 0.035, m.z))
    }
  }
  for (const [bx, bz, s] of BASKETS) basket(b, bx, bz, s)
}

function ladder(b: Builder) {
  const len = Math.hypot(LADDER.top, LADDER.x - LADDER_PALM[0] - 0.24)
  const lean = Math.atan2(LADDER.x - LADDER_PALM[0] - 0.24, LADDER.top)
  const set = (g: THREE.BufferGeometry) => g.rotateZ(lean).translate(LADDER.x, 0, LADDER.z)
  b.setTint(1.05)
  for (const s of [-1, 1]) b.cylinder('wood', 0.034, 0.046, len, 8, (g) => set(g.translate(0, len / 2, s * 0.24)))
  for (let k = 0; k < 10; k++) b.cylinder('wood', 0.022, 0.022, 0.6, 7, (g) => set(g.rotateX(Math.PI / 2 + (hash2(k, 2) - 0.5) * 0.05).translate(0, 0.3 + k * 0.34, 0)))
}

/* ---------- water ---------- */

function water() {
  const list: THREE.BufferGeometry[] = []
  list.push(pool(WELL_R - 0.1, 0.8, 0.95).translate(WX, WELL_WATER, WZ))
  list.push(sheet(BASIN.w - 0.4, BASIN.d - 0.4, 0.75, 0.55, 0.14).translate(BASIN.x, BASIN.water, BASIN.z))
  for (const { a, b } of CHANNELS) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
    const main = len < 40 && (a[0] === BASIN.x)
    const g = new THREE.PlaneGeometry(CHANNEL.half * 2 + 0.06, len + CHANNEL.half * 2, 2, Math.ceil(len / 0.5)).rotateX(-Math.PI / 2)
    if (ux) g.rotateY(Math.PI / 2)
    withFlow(g, ux * (main ? 0.55 : 0.36), uz * (main ? 0.55 : 0.36), main ? 0.5 : 0.36, 0.18)
    list.push(g.translate((a[0] + b[0]) / 2, CHANNEL.water, (a[1] + b[1]) / 2))
  }
  // From the basin's lips down to the channels, and the water running in the gutter.
  for (const s of [-1, 1]) {
    const g = withFlow(new THREE.PlaneGeometry(0.42, 0.62, 2, 5).rotateX(-Math.PI / 2), 0, s * 1.1, 0.7, 0.25)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 + (p.getZ(i) * s) / 0.62
      p.setY(i, THREE.MathUtils.lerp(BASIN.water + 0.09, CHANNEL.water, t * t))
    }
    list.push(g.translate(BASIN.x, 0, BASIN.z + s * (BASIN.d / 2 + 0.2)))
  }
  const run = new THREE.PlaneGeometry(GUTTER.x1 - GUTTER.x0, 0.22, 12, 2).rotateX(-Math.PI / 2).translate((GUTTER.x0 + GUTTER.x1) / 2, -0.07, WZ)
  list.push(withFlow(slope(run), 1.3, 0, 0.45, 0.3))
  const g = mergeGeometries(list.map((q) => (q.deleteAttribute('uv'), q)))!
  g.computeBoundingSphere()
  return g
}

/** Water falling from the gutter: a bright, broken sheet. */
function fallMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: waterTime, uLight: { value: new THREE.Color(1, 1, 1) } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; uniform float uTime;
      void main() { vUv = uv; vec3 p = position; float d = 1.0 - uv.y; p.x += 0.012 * sin(uTime * 17.0 + d * 9.0 + position.z * 30.0) * d; p.z *= 1.0 - 0.35 * d; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uLight;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
      void main() {
        float d = 1.0 - vUv.y;
        float s = n(vec2(vUv.x * 9.0, vUv.y * 2.2 + uTime * 3.2)) * 0.65 + n(vec2(vUv.x * 21.0, vUv.y * 5.0 + uTime * 5.5)) * 0.35;
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float a = edge * mix(0.62, smoothstep(0.3, 0.7, s), 0.35 + d * 0.5);
        gl_FragColor = vec4(mix(vec3(0.35, 0.52, 0.55), vec3(1.0), smoothstep(0.42, 0.8, s)) * uLight, a * 0.85);
        #include <colorspace_fragment>
      }`,
  })
}

function Water() {
  const geometry = useMemo(() => water(), [])
  const fall = useMemo(() => {
    // Thrown forward a little, then straight down.
    const g = new THREE.PlaneGeometry(0.19, 1, 6, 10).rotateY(-Math.PI / 2)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const d = 0.5 - p.getY(i)
      p.setX(i, 0.24 * Math.sqrt(d))
      p.setY(i, LIP.y - d * (LIP.y - BASIN.water))
    }
    return { g, m: fallMaterial() }
  }, [])
  useFrame(({ scene }) => {
    spoutAt.value.set(LIP.x + 0.24, LIP.z)
    // As bright as the sky above it.
    const hemi = scene.getObjectByProperty('isHemisphereLight', true) as THREE.HemisphereLight | undefined
    if (hemi) fall.m.uniforms.uLight.value.copy(hemi.color).multiplyScalar(Math.min(1, hemi.intensity * 0.75))
  })
  return (
    <group>
      <mesh geometry={geometry} material={waterMaterial()} receiveShadow />
      <mesh geometry={fall.g} material={fall.m} position={[LIP.x, 0, LIP.z]} />
    </group>
  )
}

/* ---------- the bucket ---------- */

const BUCKET = (() => {
  const b = new Builder()
  const body = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.17, 0.3], [0.155, 0.3], [0.12, 0.02], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 16)
  b.add('planks', body)
  for (const y of [0.05, 0.24]) b.add('brass', new THREE.TorusGeometry(0.133 + y * 0.135, 0.009, 5, 18).rotateX(Math.PI / 2).translate(0, y, 0))
  b.add('wood', new THREE.TorusGeometry(0.165, 0.011, 5, 14, Math.PI).translate(0, 0.29, 0))
  return b.merged()
})()

function Bucket() {
  const m = useMadinahPbr()
  const swing = useRef<THREE.Group>(null)
  const wheel = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (swing.current) swing.current.rotation.set(Math.sin(t * 1.35) * 0.045, Math.sin(t * 0.4) * 0.5, Math.sin(t * 1.1 + 1) * 0.055)
    if (wheel.current) wheel.current.rotation.z = Math.sin(t * 1.35) * 0.05
  })
  return (
    <group position={[WX, 2.36, WZ]}>
      <mesh ref={wheel} material={m.wood} castShadow>
        <torusGeometry args={[0.17, 0.035, 7, 22]} />
      </mesh>
      <mesh material={m.wood} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.03, 0.03, 0.24, 8]} />
      </mesh>
      <group ref={swing}>
        <mesh position={[-0.19, -0.48, 0]} material={m.thatch}>
          <cylinderGeometry args={[0.013, 0.013, 0.98, 6]} />
        </mesh>
        <group position={[-0.19, -1.42, 0]}>
          {[...BUCKET].map(([k, g]) => (
            <mesh key={k} geometry={g} material={m[k]} castShadow />
          ))}
          <mesh geometry={BUCKET_WATER} material={waterMaterial()} position-y={0.25} />
        </group>
      </group>
      {/* The other end of the rope runs down to the post. */}
      <mesh position={[0.09, -0.62, 0.99]} rotation-x={-1.0} material={m.thatch}>
        <cylinderGeometry args={[0.013, 0.013, 2.38, 6]} />
      </mesh>
    </group>
  )
}
const BUCKET_WATER = pool(0.155, 0.5, 0.5, 2, 14)

/* ---------- plants and dates ---------- */

/** One leaf: a bent blade from the middle outwards. */
function blade(len: number, wide: number, lift: number, droop: number, turn: number, dark: THREE.Color, light: THREE.Color, parts = 3) {
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= parts; i++) {
    const t = i / parts
    const out = len * t * Math.cos(lift * (1 - t * 0.4))
    const up = len * (Math.sin(lift) * t - droop * t * t)
    const w = wide * (parts === 2 ? 1 - t * 0.96 : Math.sin(Math.PI * (0.12 + t * 0.86)))
    const c = dark.clone().lerp(light, t)
    for (const s of [-1, 1]) {
      pos.push(Math.sin(turn) * out + Math.cos(turn) * s * w, up, Math.cos(turn) * out - Math.sin(turn) * s * w)
      col.push(c.r, c.g, c.b)
    }
    if (i < parts) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  // Lit from above like a meadow, so no blade turns black on its far side.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 0.95 : 0.2)), 3))
  g.setIndex(idx)
  return g
}
const C = (c: string) => new THREE.Color(c)
const PLANTS = {
  grass: () => mergeGeometries(Array.from({ length: 5 }, (_, k) => blade(0.17 + hash2(k, 1) * 0.17, 0.012, 1.0 + hash2(k, 2) * 0.45, 0.25 * hash2(k, 3), k * 2.4, C('#47661f'), C('#9fb84c'), 2)))!,
  lettuce: () => mergeGeometries(Array.from({ length: 11 }, (_, k) => blade(0.12 + (k % 3) * 0.045, 0.055 + (k % 3) * 0.012, 1.25 - (k % 3) * 0.38, 0.22, k * 2.4, C('#4f7a26'), C('#a9c95a'))))!,
  onion: () => mergeGeometries(Array.from({ length: 9 }, (_, k) => blade(0.32 + hash2(k, 4) * 0.12, 0.011, 1.15 + hash2(k, 5) * 0.35, 0.18, k * 2.4, C('#5e8a3c'), C('#2f6a33'), 2)))!,
}
type Plant = keyof typeof PLANTS

function plantMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = waterTime
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 root = instanceMatrix[3].xz;
        float gust = sin(uTime * 1.3 + root.x * 0.35 + root.y * 0.22) * 0.5 + sin(uTime * 3.1 + root.x * 1.7) * 0.25;
        transformed.xz += vec2(0.55, 0.3) * gust * position.y * position.y;
      #endif`,
    )
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
  }
  return m
}

function standing(kind: Plant): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = []
  const o = new THREE.Object3D()
  const put = (x: number, y: number, z: number, s: number) => {
    o.position.set(x, y, z)
    o.rotation.set(0, hash2(x, z) * 6.28, 0)
    o.scale.set(s, s * (0.8 + hash2(z, x) * 0.45), s)
    o.updateMatrix()
    out.push(o.matrix.clone())
  }
  if (kind === 'grass') {
    CHANNELS.forEach(({ a, b }, i) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]
      for (let k = 0; k < len * 34; k++) {
        const s = hash2(k, i + 0.3) * len
        const side = k % 2 ? 1 : -1
        // In clumps, thickest on the bank and thinning outwards.
        if (wobble(s / 1.4, i * 3 + side) < 0.2) continue
        const off = side * (0.42 + hash2(k, i + 0.7) ** 1.6 * 1.15)
        const x = a[0] + ux * s - uz * off
        const z = a[1] + uz * s + ux * off
        if (Math.abs(x - BRIDGE.x) < 2 && Math.abs(z - BRIDGE.z) < BRIDGE.d / 2 + 0.3) continue
        if (Math.abs(x - BASIN.x) < 1.6 && Math.abs(z - BASIN.z) < 2.1) continue
        put(x, Math.abs(off) < 0.62 ? 0.09 : 0, z, 0.45 + hash2(s, off) ** 2 * 0.75)
      }
    })
  } else {
    BEDS.forEach(({ x, z, w, d }, i) => {
      if ((i % 3 === 1) !== (kind === 'onion')) return
      const gap = kind === 'onion' ? 0.24 : 0.4
      for (let r = 0; r < 5; r++)
        for (let s = gap; s < d - gap / 2; s += gap)
          put(x - w / 2 + ((r + 0.5) * w) / 5 + (hash2(r, s + i) - 0.5) * 0.08, 0.12, z - d / 2 + s + (hash2(s, r) - 0.5) * 0.1, 0.8 + hash2(s + i, r) * 0.5)
    })
  }
  return out
}

/** The plants are drawn square by square, only the squares near the player. */
const PATCH = 26
const PATCH_SEEN = 40

function Plants() {
  const low = useLowQuality()
  const mat = useMemo(() => plantMaterial(), [])
  const patches = useMemo(() => {
    const out = new Map<string, { k: Plant; geo: THREE.BufferGeometry; at: THREE.Matrix4[]; x: number; z: number }>()
    for (const k of Object.keys(PLANTS) as Plant[]) {
      const geo = PLANTS[k]()
      for (const m of standing(k)) {
        const [i, j] = [Math.floor(m.elements[12] / PATCH), Math.floor(m.elements[14] / PATCH)]
        const key = `${k}${i},${j}`
        const patch = out.get(key) ?? { k, geo, at: [], x: (i + 0.5) * PATCH, z: (j + 0.5) * PATCH }
        patch.at.push(m)
        out.set(key, patch)
      }
    }
    return [...out.values()]
  }, [])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  useLayoutEffect(() => {
    patches.forEach(({ k, at }, i) => {
      const mesh = refs.current[i]
      if (!mesh) return
      at.forEach((m, n) => mesh.setMatrixAt(n, m))
      mesh.count = k === 'grass' && low ? Math.floor(at.length / 2) : at.length
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }, [patches, low])
  useFrame(() => {
    patches.forEach(({ x, z }, i) => {
      const mesh = refs.current[i]
      if (mesh) mesh.visible = Math.hypot(x - playerPosition.x, z - playerPosition.z) < (low ? PATCH_SEEN * 0.7 : PATCH_SEEN)
    })
  })
  return (
    <group>
      {patches.map(({ k, geo, at, x, z }, i) => (
        <instancedMesh
          key={`${k}${x},${z}`}
          ref={(m) => {
            refs.current[i] = m
          }}
          args={[geo, mat, at.length]}
          receiveShadow
        />
      ))}
    </group>
  )
}

/** Beyond this the dates are smaller than a pixel: a flat dark spread stands in for them. */
const DATES_SEEN = 26

const DATE_TONES = ['#4a2412', '#b8691c', '#7a3a16']

/** Dates laid out on the mats and heaped in the baskets. */
function Dates() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const at = useMemo(() => {
    const out: [THREE.Matrix4, THREE.Color][] = []
    const o = new THREE.Object3D()
    const put = (x: number, y: number, z: number, tone: number, k: number) => {
      o.position.set(x, y, z)
      o.rotation.set((hash2(k, x) - 0.5) * 0.7, hash2(x, z) * 6.28, Math.PI / 2 + (hash2(k, z) - 0.5) * 0.7)
      o.scale.setScalar(0.85 + hash2(k, 3) * 0.35)
      o.updateMatrix()
      out.push([o.matrix.clone(), new THREE.Color(DATE_TONES[tone]).multiplyScalar(0.75 + hash2(k, z) * 0.55)])
    }
    MATS.forEach((m, i) => {
      const nx = Math.floor((m.w - 0.24) / 0.068)
      const nz = Math.floor((m.d - 0.24) / 0.062)
      for (let a = 0; a < nx; a++)
        for (let c = 0; c < nz; c++) {
          if (hash2(a + i * 40, c) < 0.16) continue
          put(m.x - m.w / 2 + 0.14 + a * 0.068 + hash2(a, c + i) * 0.035, 0.058, m.z - m.d / 2 + 0.14 + c * 0.062 + hash2(c, a + i) * 0.03, m.tone, a * 100 + c)
        }
    })
    BASKETS.forEach(([x, z, s], i) => {
      for (let k = 0; k < 130; k++) {
        const r = Math.sqrt(k / 130) * 0.25 * s
        const a = k * 2.4
        put(x + Math.cos(a) * r, 0.3 * s + 0.09 * (1 - (r / (0.27 * s)) ** 2), z + Math.sin(a) * r, i % 3, k + i * 200)
      }
    })
    return out
  }, [])
  const geo = useMemo(() => new THREE.CapsuleGeometry(0.0145, 0.026, 1, 5), [])
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    at.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [at])
  useFrame(() => {
    if (ref.current) ref.current.visible = Math.hypot(DRYING.x - playerPosition.x, DRYING.z - playerPosition.z) < DATES_SEEN
  })
  return (
    <instancedMesh ref={ref} args={[geo, undefined, at.length]} receiveShadow>
      <meshStandardMaterial roughness={0.42} />
    </instancedMesh>
  )
}

/* ---------- all together ---------- */

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Damp earth along the channels and under the beds. */
function dampEarth() {
  const list: THREE.BufferGeometry[] = []
  const strip = (x: number, z: number, w: number, d: number) => {
    // Laid out like a hipped roof, so `uv.x` is the distance (m) to the nearest edge on every side: the
    // ragged edge is made from it (see sand.ts).
    const [wide, len] = [Math.min(w, d), Math.max(w, d)]
    const [a, b, r] = [wide / 2, len / 2, len / 2 - wide / 2]
    const p = [[-a, -b, 0], [a, -b, 0], [a, b, 0], [-a, b, 0], [0, -r, a], [0, r, a]]
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([px, pz]) => [px, 0, pz]), 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap(() => [0, 1, 0]), 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(([, , edge]) => [edge, 0]), 2))
    g.setAttribute('width', new THREE.Float32BufferAttribute(p.map(() => 1000), 1))
    g.setIndex([0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 3, 5, 4, 3, 4, 0])
    if (d < w) g.rotateY(Math.PI / 2)
    list.push(g.translate(x, 0.02, z))
  }
  for (const { a, b } of CHANNELS) strip((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]) + 5.4, Math.abs(a[1] - b[1]) + 5.4)
  for (const { x, z, w, d } of BEDS) strip(x, z, w + 2.6, d + 2)
  return mergeGeometries(list)!
}

export function Kebun() {
  const m = useMadinahPbr()
  const low = useLowQuality()
  const tex = useTexture(SAND_TEX) as SandTex
  const wet = useMemo(() => sandMaterials(tex, low).wet, [tex, low])
  const damp = useMemo(() => dampEarth(), [])
  const parts = useMemo(() => {
    const b = new Builder()
    WALL_LINES.forEach((l) => wall(b, l))
    gateway(b, GATES.west.x, GATES.west.z0, GATES.west.z1)
    gateway(b, GATES.east.x, GATES.east.z0, GATES.east.z1)
    well(b)
    banks(b)
    bridge(b)
    beds(b)
    dryingPlace(b)
    ladder(b)
    return b.merged()
  }, [])
  const all = useRef<THREE.Group>(null)
  const small = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    waterTime.value = clock.elapsedTime * (still ? 0.3 : 1)
    const { x, z } = playerPosition
    const away = Math.hypot(Math.max(GARDEN.x0 - x, x - GARDEN.x1, 0), Math.max(GARDEN.z0 - z, z - GARDEN.z1, 0))
    if (all.current) all.current.visible = away < SEEN
    if (small.current) small.current.visible = away < PLANTS_SEEN
  })
  return (
    <group ref={all} name="kebun">
      <mesh name="kebun-lembap" geometry={damp} material={wet} receiveShadow />
      {([...parts] as [Mat, THREE.BufferGeometry][]).map(([k, g]) => (
        <mesh key={k} geometry={g} material={m[k]} castShadow receiveShadow />
      ))}
      <group ref={small}>
        <group name="kebun-air">
          <Water />
        </group>
        <Bucket />
        <group name="kebun-tanaman">
          <Plants />
        </group>
        <group name="kebun-kurma">
          <Dates />
        </group>
      </group>
    </group>
  )
}
