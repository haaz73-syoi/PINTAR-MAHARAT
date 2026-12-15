import * as THREE from 'three'
import { Builder, Frame, type Mat } from './kit'
import { LAYOUT, STOREY, houseHeight, houseKind, houseRandom } from './layout'

/*
 * The houses of Madinah, built from code: hand-plastered mud walls, flat roofs
 * edged by a parapet with raised corners, palm-trunk beam ends along the walls,
 * plank doors under a lintel, small high windows and palm-frond shades.
 * Four kinds are mixed (see houseKind): single, tall, yard and roof.
 */

/** Closest point on the roads, so each house turns its door towards the street. */
function nearestRoad(x: number, z: number) {
  let best = { d: Infinity, x: 0, z: 0 }
  for (const road of [LAYOUT.road, LAYOUT.roadEast]) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, az] = road[i]
      const [bx, bz] = road[i + 1]
      const dx = bx - ax
      const dz = bz - az
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
      const px = ax + dx * t
      const pz = az + dz * t
      const d = Math.hypot(x - px, z - pz)
      if (d < best.d) best = { d, x: px, z: pz }
    }
  }
  return best
}

/** How much of each side (s, e, n, w) of house i is covered by a joined neighbour, 0..1. */
function sharedSides(i: number) {
  const [x, z, w, d] = LAYOUT.houses[i]
  const cover = { s: 0, e: 0, n: 0, w: 0 }
  LAYOUT.houses.forEach(([hx, hz, hw, hd], j) => {
    if (j === i) return
    const ox = Math.min(x + w / 2, hx + hw / 2) - Math.max(x - w / 2, hx - hw / 2)
    const oz = Math.min(z + d / 2, hz + hd / 2) - Math.max(z - d / 2, hz - hd / 2)
    if (ox > 0.5 && Math.abs(hz - hd / 2 - (z + d / 2)) < 0.3) cover.s += ox / w
    if (ox > 0.5 && Math.abs(hz + hd / 2 - (z - d / 2)) < 0.3) cover.n += ox / w
    if (oz > 0.5 && Math.abs(hx - hw / 2 - (x + w / 2)) < 0.3) cover.e += oz / d
    if (oz > 0.5 && Math.abs(hx + hw / 2 - (x - w / 2)) < 0.3) cover.w += oz / d
  })
  return cover
}

const SIDE_ROT = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }

/**
 * Which side is the front: the rotation that turns local +z towards the street,
 * skipping sides shared with a joined neighbour (the door must open onto a lane).
 */
function frontRotation(i: number) {
  const [x, z] = LAYOUT.houses[i]
  const r = nearestRoad(x, z)
  const vx = r.x - x
  const vz = r.z - z
  const cover = sharedSides(i)
  const sides = (['s', 'e', 'n', 'w'] as const)
    .map((s) => {
      const dir = s === 's' ? vz : s === 'n' ? -vz : s === 'e' ? vx : -vx
      return { s, score: cover[s] * 1000 - dir }
    })
    .sort((a, b) => a.score - b.score)
  return SIDE_ROT[sides[0].s]
}

interface Ctx {
  b: Builder
  /** Small things by the house (left out on the low quality setting). */
  p: Builder
  f: Frame
  wall: Mat
  rnd: (salt: number) => number
}

/** One plastered block with a parapet, beam ends and a spout. Returns nothing; adds pieces. */
function block(c: Ctx, W: number, D: number, H: number, cx: number, cz: number, y0 = 0, beams = true) {
  const { b, f, wall } = c
  b.soft(wall, W, H, D, cx, y0, cz, f, 0.14)
  // Parapet: a low wall around the roof, thicker at the corners.
  const t = 0.3
  const ph = 0.55
  const top = y0 + H
  b.box(wall, W, ph, t, cx, top, cz + D / 2 - t / 2, f)
  b.box(wall, W, ph, t, cx, top, cz - D / 2 + t / 2, f)
  b.box(wall, t, ph, D - t * 2, cx - W / 2 + t / 2, top, cz, f)
  b.box(wall, t, ph, D - t * 2, cx + W / 2 - t / 2, top, cz, f)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(wall, 0.62, ph + 0.35, 0.62, cx + sx * (W / 2 - 0.31), top, cz + sz * (D / 2 - 0.31), f)
    }
  }
  if (beams) {
    // Ends of the palm-trunk roof beams poke out along the front and back.
    // (Open-ended five-sided logs with one end cap: the other end is inside the wall.)
    const n = Math.max(2, Math.floor((W - 1) / 1.25))
    for (let i = 0; i < n; i++) {
      const x = cx - W / 2 + 0.5 + (i + 0.5) * ((W - 1) / n)
      for (const side of [1, -1]) {
        const log = new THREE.CylinderGeometry(0.1, 0.11, 0.5, 5, 1, true)
        const cap = new THREE.CircleGeometry(0.1, 5).rotateX(-Math.PI / 2).translate(0, 0.25, 0)
        for (const g of [log, cap]) {
          g.rotateX((side * Math.PI) / 2)
          g.translate(x, top - 0.32, cz + side * (D / 2 + 0.17))
          b.add('bark', g, f)
        }
      }
    }
  }
  // A wooden rain spout through the parapet.
  const sx = c.rnd(31) > 0.5 ? 1 : -1
  b.box('wood', 0.16, 0.12, 0.75, cx + sx * (W / 2 - 0.9), top + 0.05, cz + D / 2 + 0.3, f)
}

/** Plank door with a palm-trunk lintel and side posts, set on a wall facing +z at depth zFace. */
function door(c: Ctx, x: number, zFace: number, y0 = 0, wide = 1.15) {
  const { b, f } = c
  b.box('dark', wide + 0.1, 2.2, 0.06, x, y0, zFace + 0.01, f)
  b.box('planks', wide, 2.08, 0.08, x, y0, zFace + 0.05, f)
  b.box('bark', wide + 0.7, 0.2, 0.26, x, y0 + 2.12, zFace + 0.08, f)
  for (const s of [-1, 1]) b.box('wood', 0.1, 2.12, 0.12, x + s * (wide / 2 + 0.05), y0, zFace + 0.06, f)
  // A stone step.
  b.box('sandstone', wide + 0.5, 0.16, 0.5, x, y0, zFace + 0.25, f)
}

/** Small high window: a dark opening with a wooden sill, lintel and a shutter or grille. */
function windowAt(c: Ctx, x: number, y: number, zFace: number, w = 0.55, h = 0.6, f: Frame = c.f) {
  const { b } = c
  const place = (g: THREE.BufferGeometry, lx: number, ly: number, lz: number) => g.translate(lx, ly, lz)
  b.add('dark', place(new THREE.PlaneGeometry(w, h), x, y + h / 2, zFace + 0.02), f)
  b.add('wood', place(new THREE.BoxGeometry(w + 0.3, 0.09, 0.2), x, y - 0.04, zFace + 0.06), f)
  b.add('wood', place(new THREE.BoxGeometry(w + 0.36, 0.12, 0.2), x, y + h + 0.06, zFace + 0.06), f)
  // Two upright bars.
  for (let i = 1; i <= 2; i++) b.add('wood', place(new THREE.BoxGeometry(0.045, h, 0.045), x - w / 2 + (i * w) / 3, y + h / 2, zFace + 0.05), f)
}

/** Palm-frond shade on two posts over a door. */
function awning(c: Ctx, x: number, zFace: number, width: number, depth: number, y = 2.55) {
  const { b, f } = c
  const g = new THREE.BoxGeometry(width, 0.1, depth)
  g.rotateX(0.16)
  g.translate(x, y, zFace + depth / 2)
  b.add('thatch', g, f)
  for (const s of [-1, 1]) {
    b.cylinder('bark', 0.07, 0.08, y - 0.05, 6, (p) => p.translate(x + s * (width / 2 - 0.15), (y - 0.05) / 2, zFace + depth - 0.12), f)
  }
  b.box('wood', width, 0.1, 0.1, x, y - 0.12, zFace + depth - 0.12, f)
}

/** Ladder leaning on a wall (in frame f, the wall's face is at z = 0), up to height h, at x. */
function ladder(c: Ctx, f: Frame, x: number, h: number) {
  const { b } = c
  const len = h + 0.45
  const lean = 0.27
  const foot = Math.sin(lean) * len
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(0.07, len, 0.07)
    g.translate(0, len / 2, 0)
    g.rotateX(-lean)
    g.translate(x + s * 0.24, 0, 0.06 + foot)
    b.add('wood', g, f)
  }
  const rungs = Math.floor(h / 0.38)
  for (let i = 1; i <= rungs; i++) {
    const y = i * 0.38
    const g = new THREE.BoxGeometry(0.5, 0.05, 0.05)
    g.translate(x, y, 0.06 + foot * (1 - y / (len * Math.cos(lean))))
    b.add('wood', g, f)
  }
}

/** Shelter of palm fronds on posts, on a roof at height top. */
function roofShelter(c: Ctx, cx: number, cz: number, w: number, d: number, top: number) {
  const { b, f } = c
  const h = 2.05
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) b.cylinder('bark', 0.08, 0.09, h, 6, (g) => g.translate(cx + sx * (w / 2 - 0.15), top + h / 2, cz + sz * (d / 2 - 0.15)), f)
  }
  for (const sz of [-1, 1]) b.box('wood', w, 0.12, 0.12, cx, top + h - 0.1, cz + sz * (d / 2 - 0.15), f)
  b.box('thatch', w + 0.5, 0.14, d + 0.5, cx, top + h, cz, f)
}

/** Small square vents in a row under the parapet, on a wall facing +z of frame f. */
function vents(c: Ctx, f: Frame, x: number, y: number, n: number) {
  for (let k = 0; k < n; k++) c.b.add('dark', new THREE.PlaneGeometry(0.17, 0.17).translate(x + (k - (n - 1) / 2) * 0.55, y + 0.085, 0.02), f)
}

/** Windows and vents on the back and side walls of a block, so no wall is left bare. */
function dressWalls(c: Ctx, W: number, D: number, H: number, cx: number, cz: number, y0: number, salt: number) {
  const { f, rnd } = c
  const back = f.child(cx, cz - D / 2, Math.PI)
  const nb = Math.max(1, Math.floor(W / 4.5))
  for (let k = 0; k < nb; k++) windowAt(c, -W / 2 + (k + 0.5) * (W / nb) + (rnd(salt) - 0.5), y0 + H - 1.45, 0, 0.45, 0.5, back)
  vents(c, back, (rnd(salt + 1) - 0.5) * W * 0.4, y0 + H - 0.55, 3)
  for (const sgn of [-1, 1]) {
    const side = f.child(cx + (sgn * W) / 2, cz, (sgn * Math.PI) / 2)
    const off = (rnd(salt + 2 + sgn) - 0.5) * D * 0.5
    if (D > 5) windowAt(c, off, y0 + 1.8, 0, 0.5, 0.55, side)
    vents(c, side, -off * 0.6, y0 + H - 0.55, D > 8 ? 4 : 2)
  }
  vents(c, f.child(cx, cz + D / 2, 0), (rnd(salt + 5) - 0.5) * W * 0.5, y0 + H - 0.55, 3)
}

/** A clay water jar. */
function jar(p: Builder, f: Frame, x: number, z: number, s: number) {
  const pts = [
    [0.15, 0],
    [0.27, 0.2],
    [0.29, 0.42],
    [0.2, 0.64],
    [0.1, 0.74],
    [0.14, 0.82],
  ].map(([r, y]) => new THREE.Vector2(r * s, y * s))
  const g = new THREE.LatheGeometry(pts, 9)
  g.translate(x, 0, z)
  p.add('clay', g, f)
}

/** A full sack slumped on the ground. */
function sack(p: Builder, f: Frame, x: number, z: number, rot: number) {
  const g = new THREE.SphereGeometry(0.32, 9, 7)
  g.scale(1, 1.25, 0.8)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -0.15) pos.setY(i, -0.15 + (pos.getY(i) + 0.15) * 0.25)
  g.computeVertexNormals()
  g.rotateY(rot)
  g.translate(x, 0.2, z)
  p.add('beige', g, f)
}

/** Things by the front wall: a mud bench, jars, sacks or a rolled mat, away from the door. */
function frontProps(c: Ctx, W: number, zFace: number, doorX: number, salt: number) {
  const { p, f, rnd } = c
  const side = rnd(salt) > 0.5 ? 1 : -1
  const x0 = doorX + side * 1.4
  const room = side > 0 ? W / 2 - x0 - 0.3 : x0 + W / 2 - 0.3
  if (room < 1) return
  // A low mud bench (mastaba) along the wall.
  if (rnd(salt + 1) > 0.45 && room > 2.4) {
    const len = Math.min(room - 0.2, 2.2 + rnd(salt + 2) * 1.5)
    p.setTint(1)
    p.soft(c.wall, len, 0.45, 0.6, x0 + (side * len) / 2, 0, zFace + 0.3, f, 0.08)
  }
  const jars = 1 + Math.floor(rnd(salt + 3) * 3)
  p.setTint(new THREE.Color(1.08, 0.78, 0.58))
  for (let k = 0; k < jars; k++) {
    const x = x0 + side * (room - 0.35 - k * 0.62)
    jar(p, f, x, zFace + 0.35 + (k % 2) * 0.12, 0.85 + rnd(salt + 4 + k) * 0.4)
  }
  if (rnd(salt + 8) > 0.5) {
    p.setTint(new THREE.Color(0.92, 0.82, 0.68))
    sack(p, f, x0 + side * (room - 0.35 - jars * 0.62), zFace + 0.4, rnd(salt + 9) * 3)
  }
  if (rnd(salt + 10) > 0.6) {
    // A rolled mat leaning on the wall.
    p.setTint(0.9)
    p.cylinder(
      'fabric',
      0.13,
      0.13,
      1.5,
      10,
      (g) => {
        g.rotateX(-0.2)
        g.translate(doorX - side * 1.1, 0.74, zFace + 0.2)
      },
      f,
    )
  }
}

function house(b: Builder, p: Builder, i: number) {
  const [x, z, w, d] = LAYOUT.houses[i]
  const rot = frontRotation(i)
  const across = Math.abs(Math.sin(rot)) > 0.5
  // Local size: W along the front, D from front to back.
  const W = across ? d : w
  const D = across ? w : d
  const f = new Frame(x, z, rot)
  const rnd = (salt: number) => houseRandom(i, salt)
  const wall: Mat = rnd(5) < 0.55 ? 'clay' : 'plaster'
  // Each house slightly different in tone.
  const tone = 0.88 + rnd(6) * 0.16
  b.setTint(new THREE.Color(tone, tone * (0.97 + rnd(7) * 0.04), tone * (0.93 + rnd(8) * 0.06)))
  const c: Ctx = { b, p, f, wall, rnd }
  const kind = houseKind(i)
  const doorX = (rnd(9) - 0.5) * (W * 0.45)

  if (kind === 'yard') {
    // House at the back, a walled yard in front with a gate.
    const Dm = D * 0.55
    const H = houseHeight(i)
    const cz = -D / 2 + Dm / 2
    block(c, W, Dm, H, 0, cz)
    dressWalls(c, W, Dm, H, 0, cz, 0, 20)
    const yardFront = D / 2
    const yz0 = -D / 2 + Dm
    const t = 0.34
    const yh = 2.2
    const gate = 1.5
    // Front yard wall with a gate.
    const left = W / 2 + doorX - gate / 2
    const right = W / 2 - doorX - gate / 2
    b.soft(wall, left, yh, t, -W / 2 + left / 2, 0, yardFront - t / 2, f, 0.08)
    b.soft(wall, right, yh, t, W / 2 - right / 2, 0, yardFront - t / 2, f, 0.08)
    b.box(wall, gate + 0.6, 0.5, t + 0.04, doorX, yh, yardFront - t / 2, f)
    // Side walls of the yard.
    for (const s of [-1, 1]) b.soft(wall, t, yh, yardFront - yz0, s * (W / 2 - t / 2), 0, (yardFront + yz0) / 2, f, 0.08)
    door(c, doorX, yardFront, 0, gate - 0.1)
    frontProps(c, W, yardFront, doorX, 50)
    // Inside the yard: jars by the house and a mat in the shade.
    p.setTint(new THREE.Color(1.08, 0.78, 0.58))
    jar(p, f, W / 2 - 0.8, yz0 + 0.5, 1.1)
    jar(p, f, W / 2 - 1.45, yz0 + 0.45, 0.9)
    p.setTint(0.95)
    p.box('fabric', 2.2, 0.02, 1.4, -doorX * 0.6, 0, yz0 + 1.1, f)
    door(c, -doorX * 0.6, yz0, 0)
    windowAt(c, W * 0.28, 1.6, yz0)
    // Shade inside the yard.
    awning(c, -doorX * 0.6, yz0, 2.8, 1.7, 2.45)
    return
  }

  const H = kind === 'tall' ? STOREY : houseHeight(i)
  block(c, W, D, H, 0, 0)
  door(c, doorX, D / 2)
  // Windows on the front, away from the door.
  const slots = Math.max(1, Math.floor(W / 3.2))
  for (let k = 0; k < slots; k++) {
    const wx = -W / 2 + (k + 0.5) * (W / slots)
    if (Math.abs(wx - doorX) < 1.3) continue
    windowAt(c, wx, 1.75, D / 2)
  }
  dressWalls(c, W, D, H, 0, 0, 0, 20)

  if (rnd(11) > 0.45) awning(c, doorX, D / 2, 2.4, 1.4)
  frontProps(c, W, D / 2, doorX, 50)

  if (kind === 'tall') {
    // Upper storey over the back of the roof, to one side.
    const Wu = W * (0.55 + rnd(12) * 0.15)
    const Du = D * (0.55 + rnd(13) * 0.1)
    const ux = (rnd(14) > 0.5 ? 1 : -1) * (W - Wu) / 2
    const uz = -(D - Du) / 2
    block(c, Wu, Du, STOREY - 0.3, ux, uz, H)
    dressWalls(c, Wu, Du, STOREY - 0.3, ux, uz, H, 40)
    const n = Math.max(1, Math.floor(Wu / 2.6))
    for (let k = 0; k < n; k++) windowAt(c, ux - Wu / 2 + (k + 0.5) * (Wu / n), H + 1.2, uz + Du / 2, 0.7, 0.8)
    // A door onto the lower roof.
    door(c, ux + (Wu / 2 - 0.9) * (ux > 0 ? -1 : 1), uz + Du / 2, H, 0.95)
  }

  if (kind === 'roof') {
    const sw = Math.min(3.6, W * 0.45)
    const sd = Math.min(3, D * 0.45)
    const sx = (rnd(15) > 0.5 ? 1 : -1) * (W / 2 - sw / 2 - 0.5)
    roofShelter(c, sx, -D / 2 + sd / 2 + 0.5, sw, sd, H)
    // Ladder up the side wall, below the shelter.
    const side = sx > 0 ? 1 : -1
    ladder(c, f.child((side * W) / 2, 0, (side * Math.PI) / 2), side * D * 0.1, H + 0.3)
  }
}

export function buildHouses() {
  const b = new Builder()
  const p = new Builder()
  for (let i = 0; i < LAYOUT.houses.length; i++) house(b, p, i)
  return { houses: b.merged(), props: p.merged() }
}
