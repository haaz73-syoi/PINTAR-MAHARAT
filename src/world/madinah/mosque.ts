import * as THREE from 'three'
import { Builder, Frame } from './kit'
import { MINARETS, MOSQUE, MOSQUE_WALLS, type Area } from './layout'

/*
 * Masjid Nabawi, the owner's green-dome design (docs/rujukan/masjid/): pale
 * limestone with bands of green star tiles, pointed arches, carved wooden doors and
 * lattice (mashrabiya) windows, brass lanterns, a ribbed green dome over the prayer
 * hall, stone porticoes round the courtyard, an ablution room and toilets to the
 * west and the Hujrah, closed, to the east. A game design, not a historical record.
 *
 * Tile bands sit on multiples of 0.45 m so one row of stars shows whole.
 */

type Side = 'n' | 's' | 'e' | 'w'

/** An opening in a wall: centre along the wall, width, sill, springing height, pointedness. */
interface Opening {
  x: number
  w: number
  sill: number
  spring: number
  k?: number
}

const ROT: Record<Side, number> = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }

/**
 * A frame on one side of an area, its +z pointing out of the area, with a function
 * turning a world coordinate along that side into the frame's local x.
 */
function sideFrame(a: Area, side: Side, inset: number) {
  const cx = (a.minX + a.maxX) / 2
  const cz = (a.minZ + a.maxZ) / 2
  const at: Record<Side, [number, number]> = {
    n: [cx, a.minZ + inset],
    s: [cx, a.maxZ - inset],
    e: [a.maxX - inset, cz],
    w: [a.minX + inset, cz],
  }
  const local: Record<Side, (v: number) => number> = {
    n: (wx) => -(wx - cx),
    s: (wx) => wx - cx,
    e: (wz) => -(wz - cz),
    w: (wz) => wz - cz,
  }
  return { frame: new Frame(at[side][0], at[side][1], ROT[side]), local: local[side] }
}

/** Points of a pointed (two-centred) arch over [cx - w/2, cx + w/2], from left to right. */
function archPoints(cx: number, w: number, spring: number, k = 0.66, seg = 7): [number, number][] {
  const a = w / 2
  const R = Math.max(a, w * k)
  const off = R - a
  const end = Math.acos(-off / R)
  // Left arc: centre at cx + off, from the springing point up to the apex.
  const pts: [number, number][] = []
  for (let i = 0; i <= seg; i++) {
    const t = Math.PI - ((Math.PI - end) * i) / seg
    pts.push([cx + off + R * Math.cos(t), spring + R * Math.sin(t)])
  }
  for (let i = seg - 1; i >= 0; i--) pts.push([2 * cx - pts[i][0], pts[i][1]])
  return pts
}

function archTop(o: Opening) {
  const a = o.w / 2
  const R = Math.max(a, o.w * (o.k ?? 0.66))
  return o.spring + Math.sqrt(R * R - (R - a) * (R - a))
}

/** A wall L long, H high and T thick, centred on its frame, with doors cut from the ground and window holes. */
function pierced(b: Builder, mat: Parameters<Builder['add']>[0], L: number, H: number, T: number, doors: Opening[], windows: Opening[], frame: Frame) {
  const s = new THREE.Shape()
  s.moveTo(-L / 2, 0)
  for (const d of [...doors].sort((p, q) => p.x - q.x)) {
    s.lineTo(d.x - d.w / 2, 0)
    for (const [x, y] of archPoints(d.x, d.w, d.spring, d.k)) s.lineTo(x, y)
    s.lineTo(d.x + d.w / 2, 0)
  }
  s.lineTo(L / 2, 0)
  s.lineTo(L / 2, H)
  s.lineTo(-L / 2, H)
  s.closePath()
  for (const w of windows) {
    const h = new THREE.Path()
    h.moveTo(w.x - w.w / 2, w.sill)
    for (const [x, y] of archPoints(w.x, w.w, w.spring, w.k)) h.lineTo(x, y)
    h.lineTo(w.x + w.w / 2, w.sill)
    h.closePath()
    s.holes.push(h)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false })
  g.translate(0, 0, -T / 2)
  b.add(mat, g, frame)
}

/** A moulded frame round a pointed opening, standing proud of a wall face at local z. */
function archRing(b: Builder, mat: Parameters<Builder['add']>[0], o: Opening, m: number, z: number, depth: number, frame: Frame) {
  const s = new THREE.Shape()
  s.moveTo(o.x - o.w / 2 - m, o.sill)
  for (const [x, y] of archPoints(o.x, o.w + 2 * m, o.spring, (o.k ?? 0.66) * (o.w / (o.w + 2 * m)) + 0.02)) s.lineTo(x, y)
  s.lineTo(o.x + o.w / 2 + m, o.sill)
  s.lineTo(o.x + o.w / 2, o.sill)
  const inner = archPoints(o.x, o.w, o.spring, o.k)
  for (let i = inner.length - 1; i >= 0; i--) s.lineTo(inner[i][0], inner[i][1])
  s.lineTo(o.x - o.w / 2, o.sill)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.abs(depth), bevelEnabled: false })
  g.translate(0, 0, depth > 0 ? z : z + depth)
  b.add(mat, g, frame)
}

/** Flat infill (lattice, door leaf) in the shape of a pointed opening, at local z. */
function archPanel(b: Builder, mat: Parameters<Builder['add']>[0], o: Opening, z: number, frame: Frame) {
  const s = new THREE.Shape()
  s.moveTo(o.x - o.w / 2, o.sill)
  for (const [x, y] of archPoints(o.x, o.w, o.spring, o.k)) s.lineTo(x, y)
  s.lineTo(o.x + o.w / 2, o.sill)
  s.closePath()
  const g = new THREE.ShapeGeometry(s)
  g.translate(0, 0, z)
  b.add(mat, g, frame)
}

/** A horizontal band along a wall face, broken where an opening crosses it. */
function band(b: Builder, mat: Parameters<Builder['add']>[0], L: number, y0: number, h: number, openings: Opening[], z: number, proud: number, frame: Frame) {
  const cuts = openings
    .filter((o) => o.sill < y0 + h && archTop(o) > y0)
    .map((o) => [o.x - o.w / 2 - 0.18, o.x + o.w / 2 + 0.18] as [number, number])
    .sort((p, q) => p[0] - q[0])
  let start = -L / 2
  const segs: [number, number][] = []
  for (const [c0, c1] of cuts) {
    if (c0 > start) segs.push([start, c0])
    start = Math.max(start, c1)
  }
  if (L / 2 > start) segs.push([start, L / 2])
  for (const [a0, a1] of segs) {
    if (a1 - a0 < 0.05) continue
    b.box(mat, a1 - a0, h, Math.abs(proud), (a0 + a1) / 2, y0, z + proud / 2, frame)
  }
}

/** Windows: a lattice in the middle of the wall, moulded frames and sills on both faces. */
function latticeWindows(b: Builder, windows: Opening[], T: number, frame: Frame, inside = true) {
  for (const w of windows) {
    archPanel(b, 'lattice', w, 0, frame)
    archRing(b, 'beige', w, 0.22, T / 2, 0.08, frame)
    b.box('beige', w.w + 0.6, 0.14, 0.3, w.x, w.sill - 0.14, T / 2 + 0.1, frame)
    if (inside) {
      archRing(b, 'beige', w, 0.18, -T / 2, -0.06, frame)
      b.box('beige', w.w + 0.4, 0.12, 0.22, w.x, w.sill - 0.12, -T / 2 - 0.08, frame)
    }
  }
}

/** A small stone pinnacle: plinth, shaft, cap and ball. */
function pinnacle(b: Builder, x: number, y: number, z: number, s = 1) {
  b.box('sandstone', 0.9 * s, 0.7 * s, 0.9 * s, x, y, z)
  b.box('beige', 1.05 * s, 0.14 * s, 1.05 * s, x, y + 0.7 * s, z)
  const cap = new THREE.ConeGeometry(0.55 * s, 0.7 * s, 4, 1)
  cap.rotateY(Math.PI / 4)
  cap.translate(x, y + 0.84 * s + 0.35 * s, z)
  b.add('beige', cap)
  const ball = new THREE.SphereGeometry(0.16 * s, 8, 6)
  ball.translate(x, y + 1.62 * s, z)
  b.add('beige', ball)
}

/** Brass lantern on a chain, hanging from height top; its glass glows. */
function lantern(b: Builder, x: number, top: number, z: number, drop: number, s = 1) {
  const y = top - drop
  b.box('brass', 0.03, drop - 0.55 * s, 0.03, x, y + 0.55 * s, z)
  const cap = new THREE.ConeGeometry(0.24 * s, 0.22 * s, 6)
  cap.translate(x, y + 0.5 * s, z)
  b.add('brass', cap)
  b.cylinder('brass', 0.25 * s, 0.25 * s, 0.05 * s, 6, (g) => g.translate(x, y + 0.37 * s, z))
  b.cylinder('glow', 0.19 * s, 0.17 * s, 0.32 * s, 6, (g) => g.translate(x, y + 0.18 * s, z))
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6
    b.box('brass', 0.025, 0.36 * s, 0.025, x + Math.cos(a) * 0.21 * s, y, z + Math.sin(a) * 0.21 * s)
  }
  const foot = new THREE.ConeGeometry(0.2 * s, 0.18 * s, 6)
  foot.rotateX(Math.PI)
  foot.translate(x, y - 0.09 * s, z)
  b.add('brass', foot)
}

/** A low wooden railing with a lattice panel, from (x0, z0) to (x1, z1). */
function railing(b: Builder, x0: number, z0: number, x1: number, z1: number, h = 1.1) {
  const len = Math.hypot(x1 - x0, z1 - z0)
  const f = new Frame((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(z1 - z0, -(x1 - x0)) + Math.PI)
  for (const s of [-1, 1]) {
    b.box('wood', 0.14, h, 0.14, (s * len) / 2, 0, 0, f)
    const ball = new THREE.SphereGeometry(0.09, 8, 6)
    ball.translate((s * len) / 2, h + 0.08, 0)
    b.add('brass', ball, f)
  }
  b.box('wood', len, 0.1, 0.12, 0, h - 0.1, 0, f)
  b.box('wood', len, 0.12, 0.12, 0, 0.08, 0, f)
  const p = new THREE.PlaneGeometry(len - 0.14, h - 0.3)
  p.translate(0, 0.2 + (h - 0.3) / 2, 0)
  b.add('lattice', p, f)
}

/** Carved double door: two leaves, opened by `open` radians towards the inside (-z). */
function doubleDoor(b: Builder, o: Opening, T: number, frame: Frame, open: number) {
  const leafW = o.w / 2 - 0.04
  const h = o.spring + 0.3
  for (const s of [-1, 1]) {
    const hinge = frame.child(o.x + (s * o.w) / 2, -T / 2 + 0.06, 0)
    const leaf = hinge.child(0, 0, s * open)
    const cx = (-s * leafW) / 2
    b.box('wood', leafW, h, 0.1, cx, 0, -0.05, leaf)
    // Raised panels and a lattice light in the upper half.
    b.box('wood', leafW * 0.7, h * 0.32, 0.06, cx, 0.4, -0.12, leaf)
    b.box('wood', leafW * 0.7, h * 0.08, 0.06, cx, h * 0.82, -0.12, leaf)
    const p = new THREE.PlaneGeometry(leafW * 0.62, h * 0.32)
    p.translate(cx, h * 0.6, -0.125)
    b.add('lattice', p, leaf)
    b.box('brass', 0.06, 0.3, 0.06, -s * (leafW - 0.18), h * 0.42, -0.14, leaf)
  }
}

/* ---------- outer walls, gates and porticoes ---------- */

function enclosure(b: Builder) {
  const { minX, maxX, minZ, maxZ, wallHeight: H } = MOSQUE
  for (const w of MOSQUE_WALLS) {
    const sx = w.maxX - w.minX
    const sz = w.maxZ - w.minZ
    const cx = (w.minX + w.maxX) / 2
    const cz = (w.minZ + w.maxZ) / 2
    const alongX = sx > sz
    const grow = (d: number) => [sx + (alongX ? 0 : d), sz + (alongX ? d : 0)] as const
    b.box('sandstone', sx, H, sz, cx, 0, cz)
    const [px, pz] = grow(0.5)
    b.box('beige', px, 0.5, pz, cx, 0, cz)
    const [tx, tz] = grow(0.06)
    b.box('tile', tx, 0.45, tz, cx, 4.5, cz)
    const [mx, mz] = grow(0.16)
    b.box('beige', mx, 0.1, mz, cx, 4.38, cz)
    b.box('beige', mx, 0.1, mz, cx, 4.97, cz)
    const [cx2, cz2] = grow(0.4)
    b.box('beige', cx2, 0.3, cz2, cx, H, cz)
    // Buttresses on the outside, each with a pinnacle.
    const len = alongX ? sx : sz
    const n = Math.max(1, Math.round(len / 10))
    for (let k = 1; k < n; k++) {
      const t = (alongX ? w.minX : w.minZ) + (k * len) / n
      const outward = alongX ? (cz < (minZ + maxZ) / 2 ? -1 : 1) : cx < (minX + maxX) / 2 ? -1 : 1
      const bx = alongX ? t : (outward > 0 ? w.maxX : w.minX) + outward * 0.3
      const bz = alongX ? (outward > 0 ? w.maxZ : w.minZ) + outward * 0.3 : t
      b.box('sandstone', alongX ? 1.1 : 0.6, H + 0.3, alongX ? 0.6 : 1.1, bx, 0, bz)
      pinnacle(b, bx, H + 0.3, bz, 0.8)
    }
  }
}

/** A tiled gateway: pylons, a pointed arch, a rectangular tile frame and a star above. */
function gateway(b: Builder, side: Side, at: number, width: number, spring: number, height: number, depth: number, open: number) {
  const { minX, maxX, minZ, maxZ, wall } = MOSQUE
  const area: Area = { minX, maxX, minZ, maxZ }
  const { frame: f0, local } = sideFrame(area, side, wall / 2)
  const f = f0.child(local(at), 0, 0)
  const o: Opening = { x: 0, w: width, sill: 0, spring, k: 0.62 }
  const L = width + 4.8
  pierced(b, 'sandstone', L, height, depth, [o], [], f)
  const face = depth / 2
  // Rectangular tile frame (alfiz) and a tiled band round the arch, on the outer face.
  const top = archTop(o)
  const fx = width / 2 + 0.9
  b.box('tile', 0.9, top + 0.9, 0.06, -fx + 0.45, 0, face + 0.03, f)
  b.box('tile', 0.9, top + 0.9, 0.06, fx - 0.45, 0, face + 0.03, f)
  b.box('tile', 2 * fx, 0.9, 0.06, 0, top + 0.45, face + 0.03, f)
  archRing(b, 'tile', o, 0.55, face, 0.05, f)
  archRing(b, 'beige', o, 0.14, face, 0.12, f)
  archRing(b, 'beige', o, 0.14, -face, -0.1, f)
  // Moulded border round the frame and a cornice.
  b.box('beige', 2 * fx + 0.4, 0.2, 0.2, 0, top + 1.35, face + 0.1, f)
  b.box('beige', L + 0.3, 0.35, depth + 0.3, 0, height, 0, f)
  for (const s of [-1, 1]) {
    b.box('beige', 0.18, top + 1.35, 0.18, s * (fx + 0.1), 0, face + 0.09, f)
    // Pylons standing above the wall, with pinnacles.
    b.box('sandstone', 2.2, height + 1.2, depth + 0.5, s * (L / 2 - 1.1), 0, 0, f)
    b.box('beige', 2.4, 0.3, depth + 0.7, s * (L / 2 - 1.1), height + 1.2, 0, f)
    pinnacle(b, s * (L / 2 - 1.1), height + 1.5, 0, 1.2)
    b.box('tile', 2.24, 0.45, depth + 0.54, s * (L / 2 - 1.1), 4.5, 0, f)
  }
  // Star medallion above the arch.
  const star = new THREE.CircleGeometry(0.75, 8)
  star.translate(0, top + 0.45, face + 0.1)
  b.add('gold', star, f)
  const inner = new THREE.CircleGeometry(0.5, 8)
  inner.rotateZ(Math.PI / 8)
  inner.translate(0, top + 0.45, face + 0.12)
  b.add('dome', inner, f)
  doubleDoor(b, o, depth, f, open)
  lantern(b, 0, top - 0.3, -0.2, 1.4, 1.3)
}

function porticoes(b: Builder) {
  const { porticoZ, porticoPierX, porticoPierZ, porticoHeight: H, maxX, minX, wall } = MOSQUE
  const [z0, z1] = porticoZ
  for (const s of [-1, 1]) {
    const xi = s * porticoPierX
    const xo = s > 0 ? maxX - wall : minX + wall
    const depth = Math.abs(xo - xi) + 0.5
    const xm = (xi + xo) / 2 + s * 0.25
    // Floor, flat roof and timber ceiling.
    // Lighter, warmer floor: it lies in the roof's shade and would read grey otherwise.
    b.setTint(new THREE.Color(1.4, 1.26, 1.02))
    b.box('beige', depth, 0.15, z1 - z0, xm, 0, (z0 + z1) / 2)
    b.setTint(1)
    b.box('sandstone', depth + 0.3, 0.45, z1 - z0 + 0.3, xm, H, (z0 + z1) / 2)
    const c = new THREE.PlaneGeometry(depth, z1 - z0).rotateX(Math.PI / 2)
    c.translate(xm, H - 0.01, (z0 + z1) / 2)
    b.add('ceiling', c)
    for (let z = z0 + 1.25; z < z1; z += 2.5) b.box('wood', depth, 0.22, 0.2, xm, H - 0.22, z)
    // Arcade facing the courtyard: piers, pointed arches, tile frieze and small merlons.
    const piers = [z0 + 0.5, ...[...porticoPierZ].sort((a, c) => a - c), z1 - 0.5]
    const f = new Frame(xi, (z0 + z1) / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2)
    const toLocal = (z: number) => (s > 0 ? z - (z0 + z1) / 2 : -(z - (z0 + z1) / 2))
    const doors: Opening[] = []
    for (let i = 0; i < piers.length - 1; i++) {
      const a = toLocal(piers[i])
      const c2 = toLocal(piers[i + 1])
      const lo = Math.min(a, c2) + 0.45
      const hi = Math.max(a, c2) - 0.45
      doors.push({ x: (lo + hi) / 2, w: hi - lo, sill: 0, spring: 3.1, k: 0.6 })
    }
    pierced(b, 'beige', z1 - z0, H + 0.45, 0.9, doors, [], f)
    band(b, 'tile', z1 - z0, 4.5, 0.45, [], 0.45, 0.05, f)
    b.box('beige', z1 - z0, 0.12, 0.25, 0, 4.38, 0.5, f)
    b.box('beige', z1 - z0 + 0.3, 0.25, 1.1, 0, H + 0.45, 0, f)
    for (let k = 0; k < Math.floor((z1 - z0) / 1.2); k++) {
      const lz = -(z1 - z0) / 2 + 0.6 + k * 1.2
      b.box('beige', 0.6, 0.4, 0.35, lz, H + 0.7, 0.3, f)
    }
    for (const z of piers.slice(1, -1)) {
      // Pier faces: a base and a carved capital at the springing.
      b.box('beige', 1.15, 0.45, 1.15, xi, 0, z)
      b.box('beige', 1.1, 0.35, 1.1, xi, 2.75, z)
    }
    for (let i = 0; i < piers.length - 1; i++) {
      const zc = (piers[i] + piers[i + 1]) / 2
      lantern(b, xi + s * 1.6, H, zc, 1.5)
      // Lattice rails between the piers, left open at the ends and beside the west gate.
      const nearGate = Math.abs(zc - MOSQUE.gateZ) < 3
      if (i === 0 || i === piers.length - 2 || nearGate) continue
      railing(b, xi, piers[i] + 0.6, xi, piers[i + 1] - 0.6)
    }
  }
}

/* ---------- the prayer hall ---------- */

function hallWalls(b: Builder) {
  const { hall, hallWall: T, hallHeight: H, hallDoors, hallDoorWidth } = MOSQUE
  const midX = (hall.minX + hall.maxX) / 2
  const win = (x: number): Opening => ({ x, w: 1.6, sill: 1.5, spring: 3.7 })
  const plans: { side: Side; doors: Opening[]; windows: Opening[]; L: number }[] = []
  // North front: three doors and windows between them.
  {
    const { local } = sideFrame(hall, 'n', T / 2)
    plans.push({
      side: 'n',
      L: hall.maxX - hall.minX,
      doors: hallDoors.map((x) => ({ x: local(x), w: hallDoorWidth, sill: 0, spring: 3.1 })),
      windows: [-29.5, -16.5, -10, 10, 16.5, 29.5].map((x) => win(local(midX + x))),
    })
  }
  // Qibla wall: the mihrab opening in the middle, windows either side.
  {
    const { local } = sideFrame(hall, 's', T / 2)
    plans.push({
      side: 's',
      L: hall.maxX - hall.minX,
      doors: [{ x: local(midX), w: 2.3, sill: 0, spring: 3.3, k: 0.7 }],
      windows: [-29.5, -23, -16.5, -10, 10, 16.5, 23, 29.5].map((x) => win(local(midX + x))),
    })
  }
  for (const side of ['e', 'w'] as const) {
    const { local } = sideFrame(hall, side, T / 2)
    const zs = [-8.75, -2.25, 4.25, 10.75].map((d) => hall.minZ + 12 + d)
    plans.push({ side, L: hall.maxZ - hall.minZ - 2 * T, doors: [], windows: zs.map((z) => win(local(z))) })
  }
  for (const p of plans) {
    const { frame } = sideFrame(hall, p.side, T / 2)
    pierced(b, 'sandstone', p.L, H, T, p.doors, p.windows, frame)
    latticeWindows(b, p.windows, T, frame)
    const all = [...p.doors, ...p.windows]
    // Outside: plinth, a tile band, a frieze under the cornice, cornice and small merlons.
    band(b, 'beige', p.L + 0.2, 0, 0.6, p.doors, T / 2, 0.12, frame)
    band(b, 'tile', p.L, 3.15, 0.45, all, T / 2, 0.05, frame)
    band(b, 'tile', p.L, 8.1, 0.45, all, T / 2, 0.05, frame)
    b.box('beige', p.L + 0.5, 0.25, 0.3, 0, 8.6, T / 2 + 0.1, frame)
    for (let k = 0; k < Math.floor(p.L / 1.4); k++) {
      b.box('beige', 0.7, 0.45, 0.3, -p.L / 2 + 0.7 + k * 1.4, H, 0.3, frame)
    }
    // Inside: a tile dado and a moulding under the ceiling.
    band(b, 'tile', p.L - 0.1, 2.25, 0.45, all, -T / 2, -0.05, frame)
    band(b, 'beige', p.L - 0.1, 2.15, 0.1, all, -T / 2, -0.09, frame)
    band(b, 'beige', p.L - 0.1, 7.55, 0.45, [], -T / 2, -0.16, frame)
    for (const d of p.doors) {
      if (p.side !== 'n') continue
      archRing(b, 'tile', d, 0.45, T / 2, 0.05, frame)
      archRing(b, 'tile', d, 0.35, -T / 2, -0.05, frame)
      doubleDoor(b, d, T, frame, 1.35)
    }
  }
  // Corner pinnacles.
  for (const x of [hall.minX, hall.maxX]) for (const z of [hall.minZ, hall.maxZ]) pinnacle(b, x, H, z, 1.1)
}

/** The tall tiled porch round the middle door, rising above the hall front. */
function hallPortal(b: Builder) {
  const { hall, hallWall: T } = MOSQUE
  const midX = (hall.minX + hall.maxX) / 2
  const f = new Frame(midX, hall.minZ - 0.7, Math.PI)
  const o: Opening = { x: 0, w: 5.2, sill: 0, spring: 6.2, k: 0.62 }
  const L = 10
  const H = 12.6
  pierced(b, 'sandstone', L, H, 1.4, [o], [], f)
  const face = 0.7
  const top = archTop(o)
  b.box('tile', 0.8, top + 0.8, 0.06, -L / 2 + 0.75, 0, face + 0.03, f)
  b.box('tile', 0.8, top + 0.8, 0.06, L / 2 - 0.75, 0, face + 0.03, f)
  b.box('tile', L - 0.7, 0.8, 0.06, 0, top + 0.4, face + 0.03, f)
  archRing(b, 'tile', o, 0.5, face, 0.05, f)
  archRing(b, 'beige', o, 0.14, face, 0.12, f)
  b.box('beige', L + 0.4, 0.35, 1.8, 0, H, 0, f)
  for (const s of [-1, 1]) pinnacle(b, s * (L / 2 - 0.4), H + 0.35, 0, 1.1)
  // An arched window in the recess above the door, with a lantern before it.
  const w: Opening = { x: 0, w: 1.8, sill: 4.4, spring: 6.4 }
  const back = new Frame(midX, hall.minZ + T / 2, Math.PI)
  archRing(b, 'tile', w, 0.3, T / 2, 0.06, back)
  archPanel(b, 'lattice', w, T / 2 + 0.07, back)
  lantern(b, 0, top - 0.2, 0, 1.8, 1.4)
}

function hallInterior(b: Builder) {
  const { hall, hallWall: T, hallCeiling: C, pierX, pierZ, dome } = MOSQUE
  const midX = (hall.minX + hall.maxX) / 2
  const inMinX = hall.minX + T
  const inMaxX = hall.maxX - T
  const inMinZ = hall.minZ + T
  const inMaxZ = hall.maxZ - T
  // Marble floor and the green carpet in prayer rows (one row every 1.2 m).
  b.box('beige', inMaxX - inMinX, 0.1, inMaxZ - inMinZ, midX, 0, (inMinZ + inMaxZ) / 2)
  b.box('carpet', inMaxX - inMinX - 3, 0.03, inMaxZ - inMinZ - 3.8, midX, 0.1, (inMinZ + inMaxZ) / 2 - 0.4)
  // Piers with bases and carved capitals; arcades of pointed arches running towards the qibla.
  for (const x of pierX) {
    for (const z of pierZ) {
      b.box('beige', 1.3, 0.5, 1.3, x, 0, z)
      b.box('beige', 0.95, 4.2, 0.95, x, 0.5, z)
      b.box('tile', 0.99, 0.45, 0.99, x, 1.8, z)
      b.box('beige', 1.2, 0.3, 1.2, x, 4.3, z)
      b.box('beige', 1.05, 0.25, 1.05, x, 4.6, z)
    }
    const f = new Frame(x, (inMinZ + inMaxZ) / 2, Math.PI / 2)
    const toLocal = (z: number) => -(z - (inMinZ + inMaxZ) / 2)
    const stops = [inMinZ, ...pierZ, inMaxZ]
    const doors: Opening[] = []
    for (let i = 0; i < stops.length - 1; i++) {
      const lo = Math.min(toLocal(stops[i]), toLocal(stops[i + 1])) + (i === stops.length - 2 ? 0.1 : 0.48)
      const hi = Math.max(toLocal(stops[i]), toLocal(stops[i + 1])) - (i === 0 ? 0.1 : 0.48)
      doors.push({ x: (lo + hi) / 2, w: hi - lo, sill: 0, spring: 4.85, k: 0.6 })
    }
    pierced(b, 'beige', inMaxZ - inMinZ, C, 0.8, doors, [], f)
  }
  // Timber ceiling with beams, open in the middle under the dome.
  const d = dome.r
  const pieces: [number, number, number, number][] = [
    [inMinX, inMaxX, inMinZ, dome.z - d],
    [inMinX, inMaxX, dome.z + d, inMaxZ],
    [inMinX, dome.x - d, dome.z - d, dome.z + d],
    [dome.x + d, inMaxX, dome.z - d, dome.z + d],
  ]
  for (const [x0, x1, z0, z1] of pieces) {
    const c = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2)
    c.translate((x0 + x1) / 2, C, (z0 + z1) / 2)
    b.add('ceiling', c)
  }
  for (let x = inMinX + 3.25; x < inMaxX; x += 3.25) {
    if (Math.abs(x - dome.x) < d) {
      b.box('wood', 0.3, 0.35, dome.z - d - inMinZ, x, C - 0.35, (inMinZ + dome.z - d) / 2)
      b.box('wood', 0.3, 0.35, inMaxZ - dome.z - d, x, C - 0.35, (inMaxZ + dome.z + d) / 2)
    } else b.box('wood', 0.3, 0.35, inMaxZ - inMinZ, x, C - 0.35, (inMinZ + inMaxZ) / 2)
  }
  // Roof slab above (seen from outside), with the opening for the dome.
  for (const [x0, x1, z0, z1] of pieces) b.box('sandstone', x1 - x0, 0.6, z1 - z0, (x0 + x1) / 2, C, (z0 + z1) / 2)
  // Under the dome: a tiled square frame, corner squinches and an octagonal drum.
  for (const s of [-1, 1]) {
    b.box('tile', 2 * d + 0.4, 0.45, 0.4, dome.x, C - 0.45, dome.z + s * (d + 0.2))
    b.box('tile', 0.4, 0.45, 2 * d + 0.4, dome.x + s * (d + 0.2), C - 0.45, dome.z)
  }
  const ring = new THREE.Shape()
  ring.moveTo(-d, -d)
  ring.lineTo(d, -d)
  ring.lineTo(d, d)
  ring.lineTo(-d, d)
  ring.closePath()
  const oct = new THREE.Path()
  const R8 = d / Math.cos(Math.PI / 8)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    if (i === 0) oct.moveTo(Math.cos(a) * R8 * 0.985, Math.sin(a) * R8 * 0.985)
    else oct.lineTo(Math.cos(a) * R8 * 0.985, Math.sin(a) * R8 * 0.985)
  }
  oct.closePath()
  ring.holes.push(oct)
  const sq = new THREE.ShapeGeometry(ring).rotateX(Math.PI / 2)
  sq.translate(dome.x, C - 0.01, dome.z)
  b.add('beige', sq)
  // Drum inside: octagonal walls, a tile band, windows of light, and the inner dome.
  const drum = new THREE.CylinderGeometry(R8 * 0.985, R8 * 0.985, 4, 8, 1, true)
  drum.rotateY(Math.PI / 8)
  flip(drum)
  drum.translate(dome.x, C + 2, dome.z)
  b.add('beige', drum)
  const tband = new THREE.CylinderGeometry(R8 * 0.97, R8 * 0.97, 0.9, 8, 1, true)
  tband.rotateY(Math.PI / 8)
  flip(tband)
  tband.translate(dome.x, C + 2.7, dome.z)
  b.add('tile', tband)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const r = d * 0.97
    const g = new THREE.PlaneGeometry(0.9, 1.3)
    g.rotateY(-a + Math.PI / 2 + Math.PI)
    g.translate(dome.x + Math.cos(a) * r, C + 1.3, dome.z + Math.sin(a) * r)
    b.add('glow', g)
  }
  const inner = domeGeometry(d * 0.97, 0, 32, 10)
  flip(inner)
  inner.translate(dome.x, C + 4, dome.z)
  b.add('beige', inner)
  const medal = new THREE.CircleGeometry(1.6, 8).rotateX(Math.PI / 2)
  medal.translate(dome.x, C + 4 + d * 0.97 * 1.05 - 0.06, dome.z)
  b.add('tile', medal)
  // Lanterns: down the nave, one large under the dome, and in every aisle bay.
  lantern(b, dome.x, C + 4 + d, dome.z, 6.4, 2.2)
  for (const z of [inMinZ + 2.6, inMaxZ - 2.2]) lantern(b, midX, C, z, 2.6, 1.3)
  const aisles = pierX.slice(0, -1).map((x, i) => (x + pierX[i + 1]) / 2).filter((x) => Math.abs(x - midX) > 1)
  for (const x of [...aisles, inMinX + 2.7, inMaxX - 2.7]) {
    for (const z of [inMinZ + 3, (pierZ[0] + pierZ[1]) / 2, (pierZ[1] + pierZ[2]) / 2, inMaxZ - 2.6]) lantern(b, x, C, z, 2.8)
  }
  // Lattice rails between the outer piers, as in the concept.
  for (const x of [pierX[0], pierX[pierX.length - 1]]) {
    for (let i = 0; i < pierZ.length - 1; i++) railing(b, x, pierZ[i] + 0.65, x, pierZ[i + 1] - 0.65)
  }
}

/** A dome profile turned round: slightly pointed, radius r, ribs of height `rib`. */
function domeGeometry(r: number, rib: number, segs: number, rows: number) {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= rows; i++) {
    const t = (i / rows) * (Math.PI / 2)
    const rr = r * Math.cos(t) * (1 + 0.05 * Math.sin(t * 2))
    pts.push(new THREE.Vector2(Math.max(rr, 0.001), r * Math.sin(t) * 1.05))
  }
  const g = new THREE.LatheGeometry(pts, segs)
  if (rib > 0) {
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const z = p.getZ(i)
      const rr = Math.hypot(x, z)
      if (rr < 1e-3) continue
      const a = Math.atan2(z, x)
      const bump = rib * Math.pow(Math.max(0, Math.cos(a * 24)), 8) * (rr / r)
      p.setX(i, x * (1 + bump / rr))
      p.setZ(i, z * (1 + bump / rr))
    }
    g.computeVertexNormals()
  }
  return g
}

/** Turns a geometry inside out (for surfaces seen from within). */
function flip(g: THREE.BufferGeometry) {
  const idx = g.getIndex()
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i + 1)
      idx.setX(i + 1, idx.getX(i + 2))
      idx.setX(i + 2, a)
    }
  }
  const n = g.getAttribute('normal')
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i))
  return g
}

function greenDome(b: Builder) {
  const { dome, hallCeiling: C } = MOSQUE
  const y0 = C + 0.6
  const R8 = (dome.r + 0.8) / Math.cos(Math.PI / 8)
  // Octagonal drum with a stepped base, star medallions on each face and a cornice.
  const base = new THREE.CylinderGeometry(R8 + 0.5, R8 + 0.5, 0.6, 8)
  base.rotateY(Math.PI / 8)
  base.translate(dome.x, y0 + 0.3, dome.z)
  b.add('beige', base)
  const drum = new THREE.CylinderGeometry(R8, R8, 3.4, 8, 1, true)
  drum.rotateY(Math.PI / 8)
  drum.translate(dome.x, y0 + 0.6 + 1.7, dome.z)
  b.add('sandstone', drum)
  const tb = new THREE.CylinderGeometry(R8 + 0.04, R8 + 0.04, 0.45, 8, 1, true)
  tb.rotateY(Math.PI / 8)
  tb.translate(dome.x, y0 + 0.6 + 2.7 + 0.225, dome.z)
  b.add('tile', tb)
  const cor = new THREE.CylinderGeometry(R8 + 0.35, R8 + 0.2, 0.4, 8)
  cor.rotateY(Math.PI / 8)
  cor.translate(dome.x, y0 + 4.2, dome.z)
  b.add('beige', cor)
  const apothem = R8 * Math.cos(Math.PI / 8)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const f = new Frame(dome.x + Math.cos(a) * apothem, dome.z + Math.sin(a) * apothem, Math.PI / 2 - a)
    const disc = new THREE.CircleGeometry(0.85, 8)
    disc.translate(0, y0 + 1.9, 0.04)
    b.add('gold', disc, f)
    const st = new THREE.CircleGeometry(0.62, 8)
    st.rotateZ(Math.PI / 8)
    st.translate(0, y0 + 1.9, 0.06)
    b.add('dome', st, f)
    const fr = new THREE.TorusGeometry(1.05, 0.07, 4, 8)
    fr.rotateZ(Math.PI / 8)
    fr.translate(0, y0 + 1.9, 0.05)
    b.add('beige', fr, f)
  }
  // Ribbed green dome and a gilded finial.
  const g = domeGeometry(dome.r + 0.5, 0.09, 96, 14)
  g.translate(dome.x, y0 + 4.5, dome.z)
  b.add('dome', g)
  const top = y0 + 4.5 + (dome.r + 0.5) * 1.05
  b.cylinder('gold', 0.5, 0.65, 0.3, 12, (q) => q.translate(dome.x, top, dome.z))
  for (const [r, y] of [
    [0.32, 0.65],
    [0.24, 1.25],
  ]) {
    const s = new THREE.SphereGeometry(r, 12, 8)
    s.translate(dome.x, top + y, dome.z)
    b.add('gold', s)
  }
  b.cylinder('gold', 0.07, 0.12, 0.6, 8, (q) => q.translate(dome.x, top + 0.95, dome.z))
  const tip = new THREE.ConeGeometry(0.12, 0.9, 8)
  tip.translate(dome.x, top + 1.9, dome.z)
  b.add('gold', tip)
}

/** Mihrab: a tiled frame on the qibla wall, a niche behind it, and the minbar to its right. */
function mihrabAndMinbar(b: Builder) {
  const { hall, hallWall: T } = MOSQUE
  const midX = (hall.minX + hall.maxX) / 2
  const f = new Frame(midX, hall.maxZ - T / 2, 0)
  const o: Opening = { x: 0, w: 2.3, sill: 0, spring: 3.3, k: 0.7 }
  // Inside face is local -z. Tile frame, inner moulding and a star medallion above.
  const face = -T / 2
  b.box('tile', 0.85, 6.2, 0.1, -2.2, 0, face - 0.05, f)
  b.box('tile', 0.85, 6.2, 0.1, 2.2, 0, face - 0.05, f)
  b.box('tile', 5.25, 1.1, 0.1, 0, 5.1, face - 0.05, f)
  b.box('beige', 5.6, 0.25, 0.3, 0, 6.2, face - 0.12, f)
  archRing(b, 'tile', o, 0.55, face, -0.06, f)
  archRing(b, 'beige', o, 0.16, face, -0.14, f)
  const star = new THREE.CircleGeometry(0.55, 8)
  star.rotateY(Math.PI)
  star.translate(0, 5.65, face - 0.12)
  b.add('gold', star, f)
  // The niche: a half-octagon recess closed by a block outside the wall.
  b.box('sandstone', 4.6, 7, 1.8, 0, 0, T / 2 + 0.9, f)
  b.box('beige', 4.8, 0.3, 2, 0, 7, T / 2 + 0.9, f)
  for (let i = 0; i < 3; i++) {
    const a = (-1 + i) * (Math.PI / 4)
    const w = i === 1 ? 1.1 : 0.85
    const p = new THREE.PlaneGeometry(w, 3.6)
    p.rotateY(Math.PI + a)
    p.translate(Math.sin(a) * 0.75, 1.8, T / 2 + 0.75 * Math.cos(a) - 0.05)
    b.add('beige', p, f)
  }
  const hood = new THREE.SphereGeometry(1.15, 12, 6, 0, Math.PI, 0, Math.PI / 2)
  hood.rotateY(Math.PI / 2 + Math.PI / 2)
  flip(hood)
  hood.translate(0, 3.3, T / 2)
  b.add('tile', hood, f)
  b.box('beige', 2.3, 0.08, 0.9, 0, 0.1, T / 2 + 0.3, f)
  lantern(b, 0, 3.8, -T / 2 - 0.6, 1.2, 0.9)

  // Minbar to the right of the mihrab (west, for one facing the qibla): steps, lattice sides, a canopy.
  const m = new Frame(midX - 3.4, hall.maxZ - T, 0)
  const steps = 7
  for (let k = 0; k < steps; k++) {
    b.box('wood', 1.1, 0.32 * (k + 1), 0.5, 0, 0, -3.9 + k * 0.5, m)
  }
  b.box('wood', 1.1, 2.4, 0.6, 0, 0, -0.35, m)
  for (const s of [-1, 1]) {
    const side = new THREE.Shape()
    side.moveTo(-4.15, 0)
    side.lineTo(-0.05, 0)
    side.lineTo(-0.05, 3.1)
    side.lineTo(-4.15, 0.9)
    side.closePath()
    const p = new THREE.ShapeGeometry(side)
    p.rotateY(-Math.PI / 2)
    p.translate(s * 0.62, 0, 0)
    b.add('lattice', p, m)
    const rail = new THREE.BoxGeometry(0.1, 0.12, 4.6)
    rail.rotateX(-0.5)
    rail.translate(s * 0.62, 2.15, -2.05)
    b.add('wood', rail, m)
    b.box('wood', 0.14, 1.2, 0.14, s * 0.62, 0, -4.1, m)
    // Canopy posts on the top seat.
    b.box('wood', 0.12, 2.3, 0.12, s * 0.5, 2.4, -0.62, m)
    b.box('wood', 0.12, 2.3, 0.12, s * 0.5, 2.4, -0.08, m)
  }
  b.box('wood', 1.3, 0.14, 0.9, 0, 4.7, -0.35, m)
  const roof = new THREE.ConeGeometry(0.85, 0.9, 4)
  roof.rotateY(Math.PI / 4)
  roof.translate(0, 4.84 + 0.45, -0.35)
  b.add('wood', roof, m)
  const ball = new THREE.SphereGeometry(0.12, 8, 6)
  ball.translate(0, 5.82, -0.35)
  b.add('brass', ball, m)
  // An arched gate at the foot of the steps.
  b.box('wood', 1.4, 0.18, 0.18, 0, 2.3, -4.1, m)
}

/* ---------- Hujrah, wuduk and toilets ---------- */

function hujrah(b: Builder) {
  const h = MOSQUE.hujrah
  const cx = (h.minX + h.maxX) / 2
  const cz = (h.minZ + h.maxZ) / 2
  const w = h.maxX - h.minX
  const d = h.maxZ - h.minZ
  b.box('sandstone', w, h.height, d, cx, 0, cz)
  b.box('beige', w + 0.4, 0.5, d + 0.4, cx, 0, cz)
  b.box('tile', w + 0.08, 0.45, d + 0.08, cx, 4.5, cz)
  b.box('beige', w + 0.5, 0.3, d + 0.5, cx, h.height, cz)
  // Green and brass grilles on the west and north faces: closed, there is no way in.
  b.setTint(new THREE.Color(1.7, 1.45, 0.75))
  for (let k = 0; k < 4; k++) {
    const z = h.minZ + 2 + k * 4
    b.box('dome', 0.06, 2.8, 2.6, h.minX - 0.03, 1, z)
    const p = new THREE.PlaneGeometry(2.6, 2.8).rotateY(Math.PI / 2)
    p.translate(h.minX - 0.08, 2.4, z)
    b.add('lattice', p)
  }
  for (const x of [cx - 2.2, cx + 2.2]) {
    b.box('dome', 2.6, 2.8, 0.06, x, 1, h.minZ - 0.03)
    const p = new THREE.PlaneGeometry(2.6, 2.8)
    p.translate(x, 2.4, h.minZ - 0.08)
    b.add('lattice', p)
  }
  b.setTint(1)
  for (let k = 0; k < Math.floor(d / 1.4); k++) b.box('beige', 0.35, 0.45, 0.7, h.minX + 0.2, h.height + 0.3, h.minZ + 0.7 + k * 1.4)
}

/** A room with its own walls, a timber ceiling and a flat roof. */
function room(b: Builder, a: Area, door: { side: Side; at: number; w: number }, windows: { side: Side; at: number }[]) {
  const H = MOSQUE.roomHeight
  const T = 0.3
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const { frame, local } = sideFrame(a, side, T / 2)
    const L = side === 'n' || side === 's' ? a.maxX - a.minX : a.maxZ - a.minZ - 2 * T
    const doors: Opening[] = door.side === side ? [{ x: local(door.at), w: door.w, sill: 0, spring: 2.2, k: 0.62 }] : []
    const wins: Opening[] = windows.filter((w) => w.side === side).map((w) => ({ x: local(w.at), w: 1.1, sill: 1.3, spring: 2.5 }))
    pierced(b, 'sandstone', L, H + 0.5, T, doors, wins, frame)
    latticeWindows(b, wins, T, frame)
    band(b, 'tile', L - 0.1, 2.25, 0.45, [...doors, ...wins], -T / 2, -0.04, frame)
    band(b, 'tile', L, 3.15, 0.45, [...doors, ...wins], T / 2, 0.04, frame)
    b.box('beige', L + 0.3, 0.2, 0.25, 0, H + 0.5, T / 2, frame)
    for (const d of doors) {
      archRing(b, 'beige', d, 0.2, T / 2, 0.1, frame)
      doubleDoor(b, d, T, frame, 1.3)
    }
  }
  const cx = (a.minX + a.maxX) / 2
  const cz = (a.minZ + a.maxZ) / 2
  const w = a.maxX - a.minX
  const d = a.maxZ - a.minZ
  b.box('beige', w - 0.1, 0.08, d - 0.1, cx, 0, cz)
  const c = new THREE.PlaneGeometry(w - 0.4, d - 0.4).rotateX(Math.PI / 2)
  c.translate(cx, H, cz)
  b.add('ceiling', c)
  for (let x = a.minX + 1.25; x < a.maxX - 0.5; x += 1.9) b.box('wood', 0.22, 0.25, d - 0.4, x, H - 0.25, cz)
  b.box('sandstone', w, 0.35, d, cx, H, cz)
  lantern(b, cx, H, cz - d / 4, 1.1)
  lantern(b, cx, H, cz + d / 4, 1.1)
}

function wuduk(b: Builder) {
  const a = MOSQUE.wuduk
  const cx = (a.minX + a.maxX) / 2
  room(b, a, { side: 'n', at: cx + 1.2, w: 2.2 }, [
    { side: 'e', at: a.minZ + 3 },
    { side: 'e', at: a.maxZ - 3 },
  ])
  // Taps over a drain along the south wall, a stone seat before each.
  const zw = a.maxZ - 0.3
  for (let k = 0; k < 4; k++) {
    const x = a.minX + 1.2 + k * 1.65
    b.box('brass', 0.05, 0.05, 0.22, x, 0.95, zw - 0.11)
    b.box('brass', 0.05, 0.14, 0.05, x, 0.82, zw - 0.2)
    b.box('beige', 0.5, 0.42, 0.45, x, 0, zw - 1.05)
    b.box('beige', 0.12, 1.35, 0.06, x + 0.82, 0.5, zw - 0.03)
  }
  b.box('dark', a.maxX - a.minX - 0.8, 0.03, 0.3, cx, 0.06, zw - 0.45)
  for (let x = a.minX + 0.5; x < a.maxX - 0.4; x += 0.12) b.box('brass', 0.03, 0.02, 0.3, x, 0.09, zw - 0.45)
  // A seated station with grab rails on the west wall, a bench and shoe shelves by the door.
  const xw = a.minX + 0.3
  b.box('beige', 0.5, 0.45, 2.4, xw + 0.3, 0, a.minZ + 4.4)
  b.box('brass', 0.05, 0.05, 1.8, xw + 0.05, 0.95, a.minZ + 4.4)
  b.box('brass', 0.05, 0.05, 0.22, xw + 0.11, 1.05, a.minZ + 4.4)
  b.box('brass', 0.05, 0.8, 0.05, xw + 0.35, 0.2, a.minZ + 3.1)
  b.box('wood', 2, 0.45, 0.5, a.minX + 1.4, 0, a.minZ + 0.6)
  b.box('wood', 1.6, 0.9, 0.4, a.maxX - 1.1, 0, a.minZ + 0.5)
  for (let k = 0; k < 4; k++) b.box('dark', 0.34, 0.3, 0.05, a.maxX - 1.68 + k * 0.38, 0.5, a.minZ + 0.72)
}

function toilet(b: Builder, x: number, z: number) {
  const bowl = new THREE.LatheGeometry(
    [
      [0.12, 0],
      [0.15, 0.2],
      [0.2, 0.36],
      [0.21, 0.42],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    12,
  )
  bowl.scale(1, 1, 1.25)
  bowl.translate(x, 0, z - 0.1)
  b.add('porcelain', bowl)
  b.box('porcelain', 0.44, 0.04, 0.55, x, 0.42, z - 0.1)
  b.box('porcelain', 0.46, 0.4, 0.2, x, 0.45, z + 0.28)
}

function tandas(b: Builder) {
  const a = MOSQUE.tandas
  room(b, a, { side: 'e', at: a.minZ + 1.8, w: 1.8 }, [
    { side: 'e', at: a.minZ + 6 },
    { side: 'e', at: a.maxZ - 2.4 },
  ])
  // Three cubicles along the south wall: wooden partitions and doors with a carved star.
  const x0 = a.minX + 0.3
  const x1 = a.maxX - 0.3
  const cw = (x1 - x0) / 3
  const zBack = a.maxZ - 0.3
  const zFront = zBack - 2.1
  for (let k = 0; k <= 3; k++) b.box('wood', 0.08, 2.3, 2.1, x0 + k * cw, 0.1, (zBack + zFront) / 2)
  for (let k = 0; k < 3; k++) {
    const cx = x0 + (k + 0.5) * cw
    toilet(b, cx, zBack - 0.55)
    // The last door stands ajar.
    const hinge = new Frame(cx - cw / 2 + 0.1, zFront, k === 2 ? -0.9 : 0)
    b.box('wood', cw - 0.2, 2.1, 0.06, (cw - 0.2) / 2, 0.15, 0, hinge)
    const st = new THREE.CircleGeometry(0.22, 8)
    st.rotateY(Math.PI)
    st.translate((cw - 0.2) / 2, 1.5, -0.04)
    b.add('gold', st, hinge)
    b.box('brass', 0.04, 0.16, 0.06, cw - 0.45, 1.0, -0.06, hinge)
    // Louvres above each door.
    for (let j = 0; j < 4; j++) b.box('wood', cw - 0.1, 0.05, 0.12, cx, 2.6 + j * 0.16, zFront)
  }
  // Basins on a stone counter along the north wall, with arched mirrors and lamps.
  const zc = a.minZ + 0.3 + 0.35
  const counter = [a.minX + 0.5, a.minX + 4.6]
  b.box('beige', counter[1] - counter[0], 0.85, 0.7, (counter[0] + counter[1]) / 2, 0, zc)
  b.box('wood', counter[1] - counter[0] - 0.4, 0.55, 0.05, (counter[0] + counter[1]) / 2, 0.15, zc + 0.36)
  for (const x of [counter[0] + 1.05, counter[1] - 1.05]) {
    b.cylinder('porcelain', 0.26, 0.18, 0.16, 14, (g) => g.translate(x, 0.93, zc))
    b.box('brass', 0.04, 0.22, 0.04, x, 0.95, zc - 0.28)
    const mf = new Frame(x, a.minZ + 0.3, Math.PI)
    const mo: Opening = { x: 0, w: 0.75, sill: 1.35, spring: 2.0, k: 0.7 }
    archPanel(b, 'mirror', mo, -0.03, mf)
    archRing(b, 'wood', mo, 0.08, -0.02, -0.05, mf)
  }
  lantern(b, counter[0] + 0.1, 2.5, zc - 0.25, 0.5, 0.7)
  lantern(b, counter[1] - 0.1, 2.5, zc - 0.25, 0.5, 0.7)
  // A lattice screen inside the door, so nothing is seen from the passage.
  railing(b, a.maxX - 1.4, a.minZ + 0.6, a.maxX - 1.4, a.minZ + 3.1, 2)
}

/* ---------- minarets (to be redrawn from the owner's sketch) ---------- */

function minaret(b: Builder, x: number, z: number) {
  b.box('sandstone', 4.2, 0.8, 4.2, x, 0, z)
  b.box('sandstone', 3.6, 10, 3.6, x, 0.8, z)
  b.box('tile', 3.66, 0.45, 3.66, x, 6.3, z)
  b.box('beige', 3.9, 0.35, 3.9, x, 10.8, z)
  b.box('sandstone', 2.9, 4.8, 2.9, x, 11.15, z)
  b.box('beige', 4.2, 0.3, 4.2, x, 15.95, z)
  for (const [w, d, dx, dz] of [
    [4.2, 0.2, 0, 2],
    [4.2, 0.2, 0, -2],
    [0.2, 3.8, 2, 0],
    [0.2, 3.8, -2, 0],
  ]) {
    b.box('beige', w, 0.85, d, x + dx, 16.25, z + dz)
  }
  b.box('sandstone', 2.0, 2.3, 2.0, x, 16.25, z)
  const cap = new THREE.ConeGeometry(1.55, 1.3, 4, 1)
  cap.rotateY(Math.PI / 4)
  cap.translate(x, 18.55 + 0.65, z)
  b.add('dome', cap)
  const ball = new THREE.SphereGeometry(0.22, 10, 6)
  ball.translate(x, 20.0, z)
  b.add('gold', ball)
}

export function buildMosque() {
  const b = new Builder()
  const { minX, maxX, minZ, maxZ, wall, court } = MOSQUE
  // Paving everywhere inside the walls, a raised path crossing the courtyard.
  b.box('sandstone', maxX - minX - wall * 2, 0.06, maxZ - minZ - wall * 2, (minX + maxX) / 2, 0, (minZ + maxZ) / 2)
  const ccx = (court.minX + court.maxX) / 2
  const ccz = (court.minZ + court.maxZ) / 2
  b.box('beige', 3.2, 0.1, MOSQUE.hall.minZ - (minZ + wall), ccx, 0, (minZ + wall + MOSQUE.hall.minZ) / 2)
  b.box('beige', court.maxX - court.minX, 0.1, 3.2, ccx, 0, ccz)
  for (const s of [-1, 1]) {
    b.box('tile', 0.3, 0.11, MOSQUE.hall.minZ - (minZ + wall), ccx + s * 1.75, 0, (minZ + wall + MOSQUE.hall.minZ) / 2)
    b.box('tile', court.maxX - court.minX, 0.11, 0.3, ccx, 0, ccz + s * 1.75)
  }
  enclosure(b)
  gateway(b, 'n', MOSQUE.mainGate.x, MOSQUE.mainGate.width, 6, 13, 2.4, 1.2)
  gateway(b, 'w', MOSQUE.gateZ, MOSQUE.gateWidth, 4, 9.2, 2.2, 1.2)
  porticoes(b)
  hallWalls(b)
  hallPortal(b)
  hallInterior(b)
  greenDome(b)
  mihrabAndMinbar(b)
  hujrah(b)
  wuduk(b)
  tandas(b)
  for (const [x, z] of MINARETS) minaret(b, x, z)
  return b.merged()
}

/** Warm lantern light: the hall, both porticoes, the main gate, the wuduk room and the toilets. */
export const MOSQUE_LIGHTS: [number, number, number][] = [
  [MOSQUE.dome.x - 18, 6, MOSQUE.dome.z],
  [MOSQUE.dome.x, 6, MOSQUE.dome.z],
  [MOSQUE.dome.x + 18, 6, MOSQUE.dome.z],
  [-37, 4, (MOSQUE.porticoZ[0] + MOSQUE.porticoZ[1]) / 2],
  [37, 4, (MOSQUE.porticoZ[0] + MOSQUE.porticoZ[1]) / 2],
  [MOSQUE.mainGate.x, 5, MOSQUE.minZ - 3],
  [(MOSQUE.wuduk.minX + MOSQUE.wuduk.maxX) / 2, 3, (MOSQUE.wuduk.minZ + MOSQUE.wuduk.maxZ) / 2],
  [(MOSQUE.tandas.minX + MOSQUE.tandas.maxX) / 2, 3, (MOSQUE.tandas.minZ + MOSQUE.tandas.maxZ) / 2],
]
