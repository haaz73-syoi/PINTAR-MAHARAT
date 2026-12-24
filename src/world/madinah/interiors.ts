import * as THREE from 'three'
import { fringe, type Builder, type Frame, type Mat } from './kit'
import { HOUSE_DOOR, HOUSE_WALL, ROOM_GAP, UPPER_DOOR, UPPER_H, YARD, wallRuns, type Box, type HousePlan } from './layout'

/*
 * Inside the houses, after the owner's three concept sheets (docs/rujukan/rumah):
 * A, compact: a majlis of terracotta cushions on a mud bench (L-shaped, broken at the
 *   openings), a rug with a brass tray and a coffee pot, a lattice screen by the door,
 *   a wall lantern and a niche with a jar; behind, a bedroom and a store-kitchen.
 * B, family: a paved courtyard with an olive tree in a pot and a portico on posts; inside,
 *   a majlis of olive cushions on carved wooden benches with a red rug, a bedroom with
 *   two beds and a kitchen with a hearth and a pot.
 * C, two storeys: below, a majlis of indigo cushions with yellow pillows, a round low
 *   table and coffee pot, a hearth niche with shelves of pots, a stair with a wooden rail
 *   along the side wall from the door; above, a landing, a door into a bedroom with a
 *   large bed, a blue rug, a window bench, a carved shelf of folded cloth and a lamp.
 * Furniture the player bumps into is recorded per floor (FURNITURE below, FURNITURE_UP above).
 */

export const FURNITURE: Box[] = []
export const FURNITURE_UP: Box[] = []

/** Textiles: main colour and stripe colour. */
const TEXTILE = {
  terracotta: [new THREE.Color(0.78, 0.33, 0.17), new THREE.Color(0.95, 0.82, 0.6)],
  red: [new THREE.Color(0.62, 0.16, 0.13), new THREE.Color(0.95, 0.78, 0.48)],
  olive: [new THREE.Color(0.5, 0.56, 0.3), new THREE.Color(0.92, 0.84, 0.6)],
  indigo: [new THREE.Color(0.22, 0.3, 0.62), new THREE.Color(0.9, 0.8, 0.52)],
  cream: [new THREE.Color(0.95, 0.9, 0.78), new THREE.Color(0.72, 0.42, 0.28)],
  blue: [new THREE.Color(0.2, 0.3, 0.58), new THREE.Color(0.9, 0.82, 0.62)],
} as const
type Textile = keyof typeof TEXTILE
const YELLOW = new THREE.Color(0.95, 0.74, 0.28)
const CLAY = new THREE.Color(1.05, 0.76, 0.56)
const STRAW = new THREE.Color(0.95, 0.8, 0.5)

/** What a room builder needs: the furniture builder, the house frame and floor height. */
export interface Room {
  q: Builder
  f: Frame
  y: number
  up: boolean
  wall: Mat
  rnd: (salt: number) => number
}

/** Things outside the houses' doors (benches, jars, sacks), which the low setting leaves out: solid only when shown. */
export const HOUSE_PROPS: { boxes: Box[]; shown: boolean } = { boxes: [], shown: true }

/** A solid box on the ground outside, in a house's frame. */
export function outside(list: Box[], f: Frame, x: number, z: number, w: number, d: number, height: number) {
  const a = new THREE.Vector3(x - w / 2, 0, z - d / 2).applyMatrix4(f.m)
  const b = new THREE.Vector3(x + w / 2, 0, z + d / 2).applyMatrix4(f.m)
  list.push({ minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z), height })
}

/** Record a solid box (local to frame g, standing on the room's floor). */
function solid(r: Room, g: Frame, x: number, z: number, w: number, d: number, h: number) {
  const a = new THREE.Vector3(x - w / 2, 0, z - d / 2).applyMatrix4(g.m)
  const b = new THREE.Vector3(x + w / 2, 0, z + d / 2).applyMatrix4(g.m)
  const box: Box = { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z), height: r.y + h }
  if (r.up) {
    box.base = r.y
    FURNITURE_UP.push(box)
  } else FURNITURE.push(box)
}

/* ---------- pieces ---------- */

/**
 * A bench along a wall: in frame g the bench runs along x, its back against the wall at
 * z = -dep/2, facing +z. Base of mud plaster (or carved wood), a seat cushion, back cushions.
 */
function bench(r: Room, g: Frame, len: number, cloth: Textile, carved = false, pillows = false) {
  if (len < 0.9) return
  const { q, y } = r
  const dep = 0.66
  const [main, stripe] = TEXTILE[cloth]
  if (carved) {
    q.setTint(0.9)
    q.box('wood', len, 0.34, dep - 0.04, 0, y, 0, g)
    // Carved panels along the front.
    const n = Math.max(1, Math.round(len / 0.7))
    for (let k = 0; k < n; k++) q.box('wood', len / n - 0.12, 0.2, 0.03, -len / 2 + (k + 0.5) * (len / n), y + 0.07, dep / 2 - 0.01, g)
  } else {
    q.setTint(0.92)
    q.soft(r.wall, len, 0.34, dep, 0, y, 0, g, 0.06)
  }
  q.setTint(main)
  q.soft('cloth', len - 0.04, 0.13, dep - 0.08, 0, y + 0.34, 0.02, g, 0.05)
  q.setTint(stripe)
  q.box('cloth', len - 0.06, 0.03, 0.05, 0, y + 0.4, dep / 2 - 0.08, g)
  const n = Math.max(1, Math.floor(len / 0.78))
  for (let k = 0; k < n; k++) {
    const x = -len / 2 + (k + 0.5) * (len / n)
    q.setTint(main)
    q.soft('cloth', len / n - 0.06, 0.46, 0.18, x, y + 0.45, -dep / 2 + 0.11, g, 0.07)
    q.setTint(stripe)
    q.box('cloth', len / n - 0.08, 0.05, 0.19, x, y + 0.75, -dep / 2 + 0.11, g)
    q.box('cloth', len / n - 0.08, 0.025, 0.19, x, y + 0.66, -dep / 2 + 0.11, g)
    if (pillows && k % 2 === 0) {
      q.setTint(YELLOW)
      q.soft('cloth', 0.36, 0.3, 0.14, x + 0.15, y + 0.47, -dep / 2 + 0.3, g, 0.06)
    }
  }
  q.setTint(1)
  solid(r, g, 0, 0, len, dep, 0.5)
}

/** A rug with a border, centred at (x, z) in frame g. */
function rug(r: Room, g: Frame, x: number, z: number, w: number, d: number, cloth: Textile) {
  if (w < 0.8 || d < 0.8) return
  const { q, y } = r
  const [main, edge] = TEXTILE[cloth]
  // Red rugs take the woven pattern of the fabric texture (itself red); others are plain.
  const patterned = cloth === 'red' || cloth === 'terracotta'
  q.setTint(cloth === 'red' ? 1 : cloth === 'terracotta' ? new THREE.Color(1.15, 0.8, 0.62) : main)
  q.box(patterned ? 'fabric' : 'cloth', w, 0.015, d, x, y + 0.03, z, g)
  q.setTint(edge)
  for (const s of [-1, 1]) {
    q.box('cloth', w, 0.018, 0.12, x, y + 0.031, z + (s * (d - 0.12)) / 2, g)
    q.box('cloth', 0.12, 0.018, d - 0.24, x + (s * (w - 0.12)) / 2, y + 0.031, z, g)
  }
  q.setTint(1)
}

/** A brass coffee pot (dallah) standing at (x, y0, z). */
function dallah(q: Builder, g: Frame, x: number, y0: number, z: number, s = 1) {
  const pts = [
    [0.08, 0],
    [0.1, 0.03],
    [0.1, 0.08],
    [0.06, 0.13],
    [0.045, 0.18],
    [0.07, 0.21],
    [0.05, 0.25],
    [0.012, 0.3],
  ].map(([a, b]) => new THREE.Vector2(a * s, b * s))
  const body = new THREE.LatheGeometry(pts, 10)
  body.translate(x, y0, z)
  q.add('brass', body, g)
  const spout = new THREE.CylinderGeometry(0.012 * s, 0.022 * s, 0.17 * s, 6)
  spout.rotateZ(-0.9)
  spout.translate(x + 0.1 * s, y0 + 0.13 * s, z)
  q.add('brass', spout, g)
  const handle = new THREE.TorusGeometry(0.06 * s, 0.009 * s, 4, 8, Math.PI)
  handle.rotateZ(Math.PI / 2)
  handle.translate(x - 0.08 * s, y0 + 0.13 * s, z)
  q.add('brass', handle, g)
}

/** Low table: a brass tray (or a round wooden top) on a stand, with cups and a coffee pot. */
function trayTable(r: Room, g: Frame, x: number, z: number, wooden = false) {
  const { q, y } = r
  if (wooden) {
    q.cylinder('wood', 0.5, 0.5, 0.06, 14, (c) => c.translate(x, y + 0.33, z), g)
    q.cylinder('wood', 0.16, 0.24, 0.3, 8, (c) => c.translate(x, y + 0.15, z), g)
  } else {
    q.cylinder('brass', 0.46, 0.44, 0.035, 16, (c) => c.translate(x, y + 0.3, z), g)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4
      q.box('wood', 0.05, 0.29, 0.05, x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, g)
    }
  }
  const top = y + (wooden ? 0.36 : 0.32)
  dallah(q, g, x + 0.12, top, z - 0.05)
  for (let k = 0; k < 3; k++) {
    const a = 2.2 + k * 0.7
    q.cylinder('brass', 0.03, 0.022, 0.05, 6, (c) => c.translate(x + Math.cos(a) * 0.26, top + 0.025, z + Math.sin(a) * 0.26), g)
  }
  solid(r, g, x, z, 0.9, 0.9, 0.42)
}

/** The outline of a water jar thrown on a wheel: foot, shoulder, neck and a rolled lip. */
const JAR = new THREE.SplineCurve(
  [
    [0.13, 0],
    [0.19, 0.06],
    [0.275, 0.22],
    [0.298, 0.38],
    [0.26, 0.54],
    [0.17, 0.665],
    [0.108, 0.725],
    [0.105, 0.765],
    [0.142, 0.81],
    [0.148, 0.83],
    [0.118, 0.832],
    [0.085, 0.76],
  ].map(([a, b]) => new THREE.Vector2(a, b)),
)

/** A clay jar; `fine` for those seen from near, out in the lanes. */
export function jar(p: Builder, f: Frame, x: number, z: number, s: number, y = 0, fine = false) {
  const g = new THREE.LatheGeometry(JAR.getPoints(fine ? 11 : 7), fine ? 15 : 9)
  g.scale(s, s, s)
  g.translate(x, y, z)
  p.add('clay', g, f)
}

/** A woven basket. */
function basket(q: Builder, g: Frame, x: number, y: number, z: number, s = 1) {
  q.setTint(STRAW)
  q.cylinder('thatch', 0.24 * s, 0.18 * s, 0.26 * s, 10, (c) => c.translate(x, y + 0.13 * s, z), g)
  q.setTint(1)
}

/** Lantern: a brass cage with glowing glass; hanging on a chain from `top`, or on a wall bracket. */
function lantern(q: Builder, g: Frame, x: number, y: number, z: number, top?: number) {
  if (top !== undefined) q.box('dark', 0.025, top - y - 0.5, 0.025, x, y + 0.5, z, g)
  const cap = new THREE.ConeGeometry(0.17, 0.16, 6)
  cap.translate(x, y + 0.46, z)
  q.add('brass', cap, g)
  q.cylinder('glow', 0.12, 0.11, 0.26, 6, (c) => c.translate(x, y + 0.24, z), g)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    q.box('brass', 0.02, 0.3, 0.02, x + Math.cos(a) * 0.14, y + 0.08, z + Math.sin(a) * 0.14, g)
  }
  q.cylinder('brass', 0.15, 0.12, 0.06, 6, (c) => c.translate(x, y + 0.06, z), g)
}

/** A rounded niche in a wall face (frame g: the wall face at z = 0, facing +z), with a jar or a lamp in it. */
function niche(q: Builder, g: Frame, x: number, y: number, w: number, h: number, withLamp: boolean) {
  const shape = new THREE.Shape()
  shape.moveTo(x - w / 2, y)
  shape.lineTo(x - w / 2, y + h - w / 2)
  shape.absarc(x, y + h - w / 2, w / 2, Math.PI, 0, true)
  shape.lineTo(x + w / 2, y)
  shape.closePath()
  const back = new THREE.ShapeGeometry(shape, 6)
  back.translate(0, 0, 0.012)
  q.setTint(0.42)
  q.add('plaster', back, g)
  q.setTint(0.95)
  q.box('plaster', w + 0.16, 0.06, 0.14, x, y - 0.06, 0.07, g)
  if (withLamp) {
    q.setTint(1)
    q.cylinder('brass', 0.06, 0.09, 0.05, 8, (c) => c.translate(x, y + 0.03, 0.08), g)
    q.box('glow', 0.05, 0.08, 0.05, x, y + 0.06, 0.08, g)
  } else {
    q.setTint(CLAY)
    jar(q, g, x, 0.1, 0.42, y)
  }
  q.setTint(1)
}

/** A raised bed with a mattress, a blanket (with stripes) and pillows. In frame g it runs along x, head at -x. */
function bed(r: Room, g: Frame, len: number, wid: number, blanket: Textile, throwOver = false) {
  const { q, y } = r
  q.setTint(0.9)
  q.box('wood', len, 0.3, wid, 0, y, 0, g)
  q.setTint(TEXTILE.cream[0])
  q.soft('cloth', len - 0.06, 0.14, wid - 0.06, 0, y + 0.3, 0, g, 0.05)
  const [main, stripe] = TEXTILE[blanket]
  const bl = len * (throwOver ? 0.45 : 0.62)
  q.setTint(throwOver ? main.clone().multiplyScalar(1.3) : main)
  q.soft(throwOver ? 'fabric' : 'cloth', bl, 0.05, wid + 0.02, len / 2 - bl / 2 - 0.02, y + 0.42, 0, g, 0.02)
  q.setTint(stripe)
  for (const k of throwOver ? [0.15, 0.5, 0.85] : [0.2, 0.42]) q.box('cloth', 0.06, 0.052, wid + 0.03, len / 2 - 0.02 - bl * k, y + 0.42, 0, g)
  q.setTint(new THREE.Color(0.98, 0.95, 0.88))
  const pillows = wid > 1.3 ? [-wid / 4, wid / 4] : [0]
  for (const pz of pillows) q.soft('cloth', 0.36, 0.14, Math.min(0.6, wid / pillows.length - 0.1), -len / 2 + 0.25, y + 0.44, pz, g, 0.06)
  q.setTint(0.9)
  q.box('wood', 0.08, 0.75, wid, -len / 2 + 0.04, y, 0, g)
  q.setTint(1)
  solid(r, g, 0, 0, len, wid, 0.6)
}

/** Shelves on a wall (frame g: wall face at z = 0), with pots, jars and folded cloth. */
function shelves(r: Room, g: Frame, x: number, w: number, levels: number[], load: 'pots' | 'cloth', carved = false) {
  const { q, y } = r
  for (const [li, ly] of levels.entries()) {
    q.setTint(0.95)
    q.box('wood', w, 0.05, 0.3, x, y + ly, 0.15, g)
    if (carved) {
      for (let k = 0; k < Math.floor(w / 0.25); k++) q.box('wood', 0.12, 0.08, 0.03, x - w / 2 + 0.15 + k * 0.25, y + ly - 0.1, 0.29, g)
    }
    const n = Math.max(2, Math.floor(w / 0.32))
    for (let k = 0; k < n; k++) {
      const px = x - w / 2 + (k + 0.5) * (w / n)
      if (load === 'pots') {
        q.setTint(k % 3 === 2 ? new THREE.Color(0.35, 0.28, 0.24) : CLAY)
        jar(q, g, px, 0.15, 0.3 + r.rnd(200 + k + li * 9) * 0.12, y + ly + 0.05)
      } else {
        const cols = [TEXTILE.cream[0], TEXTILE.indigo[0], TEXTILE.terracotta[0], TEXTILE.olive[0], YELLOW]
        let hh = y + ly + 0.05
        for (let s = 0; s < 2 + Math.floor(r.rnd(210 + k) * 2); s++) {
          q.setTint(cols[(k + s * 2) % cols.length])
          q.box('cloth', w / n - 0.05, 0.07, 0.26, px, hh, 0.15, g)
          hh += 0.07
        }
      }
    }
  }
  solid(r, g, x, 0.15, w, 0.3, Math.max(...levels) + 0.3)
  // Brackets under the lowest shelf.
  q.setTint(0.9)
  for (const s of [-1, 1]) q.box('wood', 0.05, 0.18, 0.22, x + s * (w / 2 - 0.12), y + levels[0] - 0.18, 0.11, g)
  q.setTint(1)
}

/** A hearth against a wall (frame g: wall face at z = 0): a plaster block with a fire opening and a pot on top. */
function hearth(r: Room, g: Frame, x: number, w = 1.2) {
  const { q, y } = r
  const d = 0.62
  q.setTint(0.95)
  q.soft('plaster', w, 0.62, d, x, y, d / 2, g, 0.05)
  q.setTint(1)
  q.add('dark', new THREE.PlaneGeometry(0.46, 0.28).translate(x, y + 0.24, d + 0.005), g)
  q.box('glow', 0.32, 0.05, 0.1, x, y + 0.12, d - 0.06, g)
  // Soot on the wall above.
  const soot = new THREE.PlaneGeometry(w * 0.8, 0.9)
  soot.translate(x, y + 1.1, 0.01)
  q.setTint(0.35)
  q.add('plaster', soot, g)
  q.setTint(new THREE.Color(0.32, 0.27, 0.24))
  jar(q, g, x, d / 2, 0.48, y + 0.62)
  q.setTint(1)
  solid(r, g, x, d / 2, w, d, 0.8)
}

/** A lattice screen standing on the floor, in frame g along x from its middle. */
function screen(r: Room, g: Frame, len: number, h = 1.8) {
  const { q, y } = r
  const p = new THREE.PlaneGeometry(len - 0.1, h - 0.25)
  p.translate(0, y + 0.15 + (h - 0.25) / 2, 0)
  q.add('lattice', p, g)
  q.setTint(0.85)
  for (const s of [-1, 1]) q.box('wood', 0.07, h, 0.08, (s * (len - 0.07)) / 2, y, 0, g)
  q.box('wood', len, 0.08, 0.08, 0, y + h - 0.08, 0, g)
  q.box('wood', len, 0.12, 0.08, 0, y + 0.05, 0, g)
  q.setTint(1)
  solid(r, g, 0, 0, len, 0.12, 1.8)
}

/** A lattice over a window opening seen from inside (frame g: wall face at z = 0). */
export function latticeOver(q: Builder, g: Frame, x: number, y: number, w: number, h: number) {
  const p = new THREE.PlaneGeometry(w, h)
  p.translate(x, y + h / 2, 0.03)
  q.add('lattice', p, g)
}

/* ---------- rooms ---------- */

/** Interior extents of the main block. */
function inner(p: HousePlan) {
  const T = HOUSE_WALL
  return { x0: -p.W / 2 + T, x1: p.W / 2 - T, zb: p.bz0 + T, zf: p.bz1 - T }
}

/** Frame for a bench or piece against a wall: 'b' back wall (faces +z), 'l' wall at x0 (faces +x), 'r' wall at x1, 'f' front wall. */
function against(f: Frame, side: 'b' | 'l' | 'r' | 'f', along: number, wallAt: number, off: number) {
  if (side === 'b') return f.child(along, wallAt + off, 0)
  if (side === 'f') return f.child(along, wallAt - off, Math.PI)
  if (side === 'l') return f.child(wallAt + off, along, Math.PI / 2)
  return f.child(wallAt - off, along, -Math.PI / 2)
}

/** Benches along a run of wall, broken at openings: from a to b (frame coordinates along the wall). */
function benchRun(r: Room, side: 'b' | 'l' | 'r' | 'f', wallAt: number, a: number, b: number, gaps: [number, number][], cloth: Textile, carved = false, pillows = false) {
  for (const [s, e] of wallRuns(a, b, gaps.map(([c, w]) => [c, w + 0.3] as [number, number]))) {
    const mid = (s + e) / 2
    // Along a side wall the frame's x runs the other way: the bench is symmetric, so only the centre matters.
    bench(r, against(r.f, side, mid, wallAt, 0.33), e - s, cloth, carved, pillows)
  }
}

export function furnishA(r: Room, p: HousePlan) {
  const { f, q } = r
  const { x0, x1, zb, zf } = inner(p)
  const split = p.parts[0]
  const xc = p.parts[1].at
  const sz = split.at + split.t / 2
  // Majlis: L-shaped bench along the back (broken at the two openings) and the left wall.
  benchRun(r, 'b', sz, x0, x1, split.gaps, 'terracotta')
  const lz0 = sz + 0.68
  const lz1 = zf - 1.05
  benchRun(r, 'l', x0, lz0, lz1, [], 'terracotta')
  const rx0 = x0 + 0.7
  const mz = (sz + 0.68 + zf) / 2
  const mx = (rx0 + x1) / 2
  rug(r, f, mx, mz, Math.min(x1 - rx0 - 0.6, 3.8), Math.min(zf - sz - 1.6, 3), 'red')
  trayTable(r, f, mx, mz)
  // Lattice screen beside the door, on the side towards the room's middle.
  const s = p.doorX < (x0 + x1) / 2 ? 1 : -1
  const sx = p.doorX + s * (HOUSE_DOOR / 2 + 0.4)
  if (sx > x0 + 0.9 && sx < x1 - 0.6 && zf - sz > 3.2) screen(r, f.child(sx, zf - 0.7, Math.PI / 2), 1.1)
  // A lantern on the right wall; a niche with a jar in the front wall, away from the door.
  lantern(q, against(f, 'r', mz, x1, 0.2), 0, 1.75, 0)
  q.box('dark', 0.04, 0.3, 0.04, x1 - 0.06, 2.15, mz, f)
  const nx = s > 0 ? (x0 + 0.7 + p.doorX - HOUSE_DOOR / 2) / 2 : (x1 + p.doorX + HOUSE_DOOR / 2) / 2
  if (Math.abs(nx - p.doorX) > 1.1) niche(q, f.child(nx, zf, Math.PI), 0, 1.1, 0.5, 0.75, false)

  // Bedroom behind, on the left: bed against the back wall, a small rug, a chest.
  const bw = xc - x0
  const bd = split.at - split.t / 2 - zb
  if (bw >= 2.4) bed(r, f.child((x0 + xc) / 2 + 0.05, zb + 0.6, 0), Math.min(2.05, bw - 0.3), 1.05, 'red')
  else bed(r, f.child(x0 + 0.6, zb + 1.1, -Math.PI / 2), 2.0, 1.0, 'red')
  rug(r, f, (x0 + xc) / 2, zb + 1.15 + (bd - 1.15) / 2, Math.min(bw - 0.6, 1.8), Math.max(0, bd - 1.5), 'terracotta')
  q.setTint(0.95)
  q.box('planks', 0.8, 0.5, 0.5, xc - 0.55, 0, zb + 0.3, f)
  q.box('dark', 0.84, 0.05, 0.53, xc - 0.55, 0.38, zb + 0.3, f)
  solid(r, f, xc - 0.55, zb + 0.3, 0.8, 0.5, 0.55)
  niche(q, f.child((x0 + xc) / 2, zb, 0), 0, 1.35, 0.4, 0.6, true)

  // Store and kitchen on the right: shelves of pots, jars, a basket and a sack.
  const kw = x1 - xc
  shelves(r, f.child((xc + x1) / 2, zb, 0), 0, Math.min(kw - 0.5, 2.2), [0.95, 1.5], 'pots')
  q.setTint(CLAY)
  jar(q, f, x1 - 0.4, zb + 0.45, 1.05)
  jar(q, f, x1 - 0.42, zb + 1.1, 0.85)
  solid(r, f, x1 - 0.4, zb + 0.75, 0.6, 1.2, 0.9)
  basket(q, f, xc + 0.45, 0, zb + 0.45, 1.2)
  solid(r, f, xc + 0.45, zb + 0.45, 0.5, 0.5, 0.35)
  if (bd > 2.4) {
    basket(q, f, xc + 0.4, 0, zb + 1.0, 0.9)
    solid(r, f, xc + 0.4, zb + 1.0, 0.4, 0.4, 0.3)
  }
  q.setTint(1)
}

export function furnishB(r: Room, p: HousePlan) {
  const { f, q } = r
  const { x0, x1, zb, zf } = inner(p)
  const [pa, pb] = p.parts
  const xa = pa.at + pa.t / 2
  const xb = pb.at - pb.t / 2
  // Majlis in the middle: carved benches with olive cushions along the back and one side.
  benchRun(r, 'b', zb, xa, xb, [], 'olive', true)
  const sideLeft = p.doorX > (xa + xb) / 2
  const g0 = zb + 0.68
  const g1 = zf - 0.95 - ROOM_GAP / 2 - 0.2
  benchRun(r, sideLeft ? 'l' : 'r', sideLeft ? xa : xb, g0, g1, [], 'olive', true)
  const mx = (xa + xb) / 2 + (sideLeft ? 0.35 : -0.35)
  const mz = (zb + 0.68 + zf) / 2
  rug(r, f, mx, mz, Math.min(xb - xa - 1.2, 3.4), Math.min(zf - zb - 1.7, 3.2), 'red')
  trayTable(r, f, mx, mz)
  lantern(q, f, mx, p.H - 1.25, mz, p.H - 0.3)
  // Bedroom on the wider side, kitchen on the other.
  const leftW = pa.at - pa.t / 2 - x0
  const rightW = x1 - (pb.at + pb.t / 2)
  const bedLeft = leftW >= rightW
  const bx0 = bedLeft ? x0 : pb.at + pb.t / 2
  const bx1 = bedLeft ? pa.at - pa.t / 2 : x1
  const kx0 = bedLeft ? pb.at + pb.t / 2 : x0
  const kx1 = bedLeft ? x1 : pa.at - pa.t / 2
  const bw = bx1 - bx0
  const beds = bw >= 2.5 ? 2 : 1
  for (let k = 0; k < beds; k++) {
    const x = beds === 2 ? bx0 + 0.6 + k * (bw - 1.2) : (bx0 + bx1) / 2
    bed(r, f.child(x, zb + 1.08, -Math.PI / 2), 2.0, 0.98, k === 0 ? 'olive' : 'cream')
  }
  rug(r, f, (bx0 + bx1) / 2, zf - 1.4, Math.min(bw - 0.5, 1.6), 1.2, 'terracotta')
  niche(q, f.child((bx0 + bx1) / 2, zb, 0), 0, 1.35, 0.4, 0.6, true)
  const kc = (kx0 + kx1) / 2
  hearth(r, f.child(kc, zb, 0), 0, Math.min(1.2, kx1 - kx0 - 0.4))
  // Shelves of pots on the outer side wall of the kitchen.
  const outer = bedLeft ? 'r' : 'l'
  const ow = bedLeft ? x1 : x0
  shelves(r, against(f, outer, (zb + zf) / 2 + 0.3, ow, 0), 0, Math.min(zf - zb - 2, 1.8), [1.0, 1.55], 'pots')
  // A big jar in the outer front corner, clear of the opening into the majlis.
  const jx = bedLeft ? kx1 - 0.42 : kx0 + 0.42
  q.setTint(CLAY)
  jar(q, f, jx, zf - 0.45, 1)
  solid(r, f, jx, zf - 0.45, 0.6, 0.6, 0.85)
  basket(q, f, (jx + kc) / 2, 0, zb + 1.0, 1.1)
  q.setTint(1)
}

/** The courtyard of a B house: paving, a portico on posts along the house front, an olive tree in a pot. */
export function courtyard(r: Room, b: Builder, p: HousePlan) {
  const { f, q } = r
  const T = YARD.t
  const W = p.W
  const yz0 = p.bz1
  const yz1 = p.D / 2 - T
  b.setTint(new THREE.Color(1.0, 0.95, 0.88))
  b.box('sandstone', W - 2 * T, 0.03, yz1 - yz0, 0, 0, (yz0 + yz1) / 2, f)
  // Portico: posts on stone bases, a beam and a timber roof covered with fronds.
  const depth = Math.min(2, (yz1 - yz0) * 0.42)
  const pz = yz0 + depth - 0.15
  const span = W - 2 * T - 0.4
  const n = Math.max(2, Math.round(span / 2.3))
  b.setTint(1)
  for (let k = 0; k <= n; k++) {
    const x = -span / 2 + (k * span) / n
    if (Math.abs(x - p.doorX) < 0.95) continue
    b.box('sandstone', 0.36, 0.28, 0.36, x, 0, pz, f)
    b.cylinder('wood', 0.09, 0.11, 2.3, 8, (c) => c.translate(x, 0.28 + 1.15, pz), f)
    b.box('wood', 0.3, 0.1, 0.3, x, 2.56, pz, f)
    solid(r, f, x, pz, 0.36, 0.36, 2.6)
  }
  b.box('wood', span + 0.3, 0.18, 0.2, 0, 2.66, pz, f)
  b.box('planks', W - 2 * T, 0.08, depth + 0.1, 0, 2.84, yz0 + depth / 2, f)
  b.box('thatch', W - 2 * T, 0.1, depth + 0.25, 0, 2.92, yz0 + depth / 2 + 0.05, f)
  const eave = yz0 + depth + 0.16
  fringe(b, f, r.rnd, -W / 2 + T, eave, W / 2 - T, eave, 2.95, 2.95, 0, 1, 640)
  // Under the portico, a short bench with olive cushions, away from the door.
  const side = p.doorX > 0 ? -1 : 1
  const blen = Math.min(2.2, Math.abs(p.doorX - side * (W / 2 - T)) - 1.3)
  if (blen > 1) bench(r, f.child(side * (W / 2 - T) - side * (blen / 2 + 0.2), yz0 + 0.33, 0), blen, 'olive', true)
  // The olive tree, in the open part of the yard, clear of the line from gate to door.
  const gx = p.gateX ?? 0
  const lane = (gx + p.doorX) / 2
  const room = W / 2 - T - 1
  let ox = lane > 0 ? lane - 2.2 : lane + 2.2
  ox = Math.max(-room, Math.min(room, ox))
  const oz = (pz + 0.6 + yz1) / 2
  // In the house builder, not the rooms': it rises over the yard wall and is seen from the lane.
  if (yz1 - pz > 2.2) olive({ ...r, q: b }, ox, oz)
  // Jars along the yard wall.
  q.setTint(CLAY)
  jar(q, f, -side * (W / 2 - T - 0.45), yz1 - 0.45, 1.1)
  jar(q, f, -side * (W / 2 - T - 1.05), yz1 - 0.4, 0.85)
  q.setTint(1)
  solid(r, f, -side * (W / 2 - T - 0.75), yz1 - 0.45, 1.2, 0.7, 0.9)
}

/** An olive tree in a big clay pot. */
function olive(r: Room, x: number, z: number) {
  const { q, f } = r
  q.setTint(CLAY)
  jar(q, f, x, z, 1.55)
  q.setTint(1)
  q.cylinder('bark', 0.07, 0.11, 1.3, 6, (c) => c.rotateZ(0.12).translate(x + 0.05, 1.1, z), f)
  q.cylinder('bark', 0.05, 0.07, 0.8, 6, (c) => c.rotateZ(-0.5).translate(x + 0.25, 1.75, z + 0.05), f)
  const leaf = new THREE.Color(0.46, 0.54, 0.34)
  const blobs: [number, number, number, number][] = [
    [0.0, 2.15, 0.0, 0.62],
    [0.45, 2.05, 0.15, 0.48],
    [-0.38, 1.95, -0.1, 0.45],
    [0.15, 2.5, -0.2, 0.42],
    [-0.1, 2.0, 0.42, 0.4],
  ]
  for (const [bx, by, bz, s] of blobs) {
    const g = new THREE.IcosahedronGeometry(s, 1)
    g.scale(1, 0.75, 1)
    g.translate(x + bx, by, z + bz)
    q.setTint(leaf.clone().multiplyScalar(0.85 + r.rnd(300 + Math.round(by * 10)) * 0.3))
    q.add('thatch', g, f)
  }
  q.setTint(1)
  solid(r, f, x, z, 1, 1, 2.6)
}

/** The stair of a C house: a solid plastered flight with wooden treads, a landing, a wooden rail. */
export function stair(r: Room, b: Builder, p: HousePlan) {
  const s = p.stair!
  const { f, q } = r
  const H = p.H
  const w = s.x1 - s.x0
  const cx = (s.x0 + s.x1) / 2
  const run = s.zBot - s.zTop
  const n = Math.round(H / 0.2)
  const rise = H / n
  const tread = run / n
  // Pale limewashed steps, as in the sketch, so the flight stands out from the mud walls.
  b.setTint(new THREE.Color(1.08, 1.03, 0.94))
  b.box('beige', w, H, s.zTop - s.zBack, cx, 0, (s.zBack + s.zTop) / 2, f)
  for (let k = 0; k < n; k++) {
    const z = s.zBot - (k + 0.5) * tread
    b.box('beige', w, (k + 1) * rise, tread, cx, 0, z, f)
    // A worn edge on each step.
    b.box('sandstone', w, 0.03, 0.05, cx, (k + 1) * rise - 0.015, z + tread / 2 - 0.02, f)
  }
  b.setTint(1)
  // Rail on the open side: posts, slender balusters and a sloping handrail.
  const rx = s.side > 0 ? s.x0 + 0.04 : s.x1 - 0.04
  const hr = 0.92
  const slope = Math.atan2(H, run)
  q.setTint(0.85)
  const stepY = (z: number) => (z <= s.zTop ? H : (H * (s.zBot - z)) / run)
  for (let z = s.zBot - 0.15; z > s.zTop - 0.01; z -= 0.42) {
    const y0 = Math.ceil(((s.zBot - z) / tread) - 1e-6) * rise
    const top = stepY(z) + hr
    const end = z > s.zBot - 0.2 || z < s.zTop + 0.45
    q.box('wood', end ? 0.09 : 0.04, top - y0, end ? 0.09 : 0.04, rx, y0, z, f)
  }
  const len = Math.hypot(run, H)
  const g = new THREE.BoxGeometry(0.07, 0.07, len)
  g.rotateX(slope)
  g.translate(rx, H / 2 + hr, (s.zTop + s.zBot) / 2)
  q.add('wood', g, f)
  // Along the landing too, up to the back wall.
  q.box('wood', 0.07, 0.07, s.zTop - s.zBack, rx, H + hr - 0.035, (s.zBack + s.zTop) / 2, f)
  q.box('wood', 0.09, hr, 0.09, rx, H, s.zBack + 0.06, f)
  q.setTint(1)
}

export function furnishC(r: Room, p: HousePlan) {
  const { f, q } = r
  const { x0, x1, zb, zf } = inner(p)
  const s = p.stair!
  const far = s.side > 0 ? 'l' : 'r'
  const farX = s.side > 0 ? x0 : x1
  const railX = s.side > 0 ? s.x0 : s.x1
  // Hearth niche with shelves of pots on the back wall, beside the stair.
  const hw = 1.2
  const hx = railX - s.side * (hw / 2 + 0.25)
  hearth(r, f.child(hx, zb, 0), 0, hw)
  shelves(r, f.child(hx, zb, 0), 0, hw + 0.2, [1.55, 2.05], 'pots')
  // Majlis: indigo cushions and yellow pillows along the back and the far side wall.
  const ba = s.side > 0 ? x0 : hx + hw / 2 + 0.25
  const bb = s.side > 0 ? hx - hw / 2 - 0.25 : x1
  benchRun(r, 'b', zb, ba, bb, [], 'indigo', false, true)
  benchRun(r, far, farX, zb + 0.68, zf - 1.1, [], 'indigo', false, true)
  const mx = (farX + s.side * 0.7 + railX - s.side * 0.4) / 2
  const mz = (zb + 0.68 + zf) / 2
  rug(r, f, mx, mz, Math.min(Math.abs(railX - farX) - 1.8, 3.4), Math.min(zf - zb - 1.8, 3.2), 'terracotta')
  trayTable(r, f, mx, mz, true)
  lantern(q, f, mx, p.H - 1.3, mz, p.H - 0.3)
  // A jar and a basket by the front wall, clear of the stair's foot and the door.
  const fx = railX - s.side * 1.7
  if (Math.abs(fx - p.doorX) > HOUSE_DOOR / 2 + 0.9) {
    q.setTint(CLAY)
    jar(q, f, fx, zf - 0.42, 0.95)
    basket(q, f, fx - s.side * 0.6, 0, zf - 0.4, 1)
    solid(r, f, fx - s.side * 0.3, zf - 0.42, 1.1, 0.6, 0.8)
  }
  q.setTint(1)
}

/** Upstairs in a C house: floor, ceiling, the wall and door between landing and bedroom, and the bedroom. */
export function upstairs(r: Room, b: Builder, p: HousePlan) {
  const u = p.upper!
  const s = p.stair!
  const { f, q } = r
  const T = HOUSE_WALL
  const H = p.H
  const ux0 = u.x - u.W / 2 + T
  const ux1 = u.x + u.W / 2 - T
  const uz0 = u.z - u.D / 2 + T
  const uz1 = u.z + u.D / 2 - T
  // Floor boards over everything but the stairwell.
  const wallT = 0.16
  const bx0 = s.side > 0 ? ux0 : u.wallX + wallT / 2
  const bx1 = s.side > 0 ? u.wallX - wallT / 2 : ux1
  q.setTint(new THREE.Color(0.8, 0.7, 0.58))
  q.box('planks', bx1 - bx0, 0.03, uz1 - uz0, (bx0 + bx1) / 2, H, (uz0 + uz1) / 2, f)
  q.box('planks', s.x1 - s.x0, 0.03, s.zTop - uz0, (s.x0 + s.x1) / 2, H, (uz0 + s.zTop) / 2, f)
  if (uz1 > s.zHole) q.box('planks', s.x1 - s.x0, 0.03, uz1 - s.zHole, (s.x0 + s.x1) / 2, H, (s.zHole + uz1) / 2, f)
  q.setTint(1)
  // Ceiling on beams.
  const top = H + UPPER_H - 0.3
  const ceil = new THREE.PlaneGeometry(ux1 - ux0, uz1 - uz0).rotateX(Math.PI / 2)
  ceil.translate((ux0 + ux1) / 2, top, (uz0 + uz1) / 2)
  q.add('ceiling', ceil, f)
  for (let x = ux0 + 0.45; x < ux1 - 0.2; x += 1.2) q.cylinder('bark', 0.09, 0.1, uz1 - uz0, 5, (g) => g.rotateX(Math.PI / 2).translate(x, top - 0.1, (uz0 + uz1) / 2), f)
  // The wall between landing and bedroom, with a doorway (its door swings: doors.ts).
  const dz = u.doorZ
  const dh = 2.1
  for (const [a, c] of wallRuns(uz0, uz1, [[dz, UPPER_DOOR + 0.1]])) b.soft('plaster', wallT, top - H, c - a, u.wallX, H, (a + c) / 2, f, 0.04)
  b.box('plaster', wallT, top - H - dh, UPPER_DOOR + 0.14, u.wallX, H + dh, dz, f)
  q.box('bark', wallT + 0.1, 0.14, UPPER_DOOR + 0.5, u.wallX, H + dh, dz, f)
  for (const sz of [-1, 1]) q.box('wood', wallT + 0.06, dh, 0.08, u.wallX, H, dz + sz * (UPPER_DOOR / 2 + 0.04), f)
  // A lamp over the landing.
  lantern(q, f, (s.x0 + s.x1) / 2, top - 0.85, (uz0 + s.zTop) / 2, top)

  // Bedroom: a large bed against the back wall, a side table with a lamp, a blue rug,
  // a carved shelf of folded cloth on the outer wall, a bench under the front window.
  const bw = bx1 - bx0
  const bedW = Math.min(1.6, bw - 1.4)
  const outerX = s.side > 0 ? ux0 : ux1
  const bedX = (bx0 + bx1) / 2 - s.side * 0.25
  bed(r, f.child(bedX, uz0 + 1.05, -Math.PI / 2), 2.05, bedW, 'terracotta', true)
  const tx = bedX + s.side * (bedW / 2 + 0.35)
  if (Math.abs(tx - (s.side > 0 ? bx1 : bx0)) > 0.25) {
    q.cylinder('wood', 0.24, 0.24, 0.04, 12, (g) => g.translate(tx, H + 0.55, uz0 + 0.35), f)
    q.cylinder('wood', 0.05, 0.08, 0.53, 6, (g) => g.translate(tx, H + 0.27, uz0 + 0.35), f)
    q.cylinder('brass', 0.07, 0.1, 0.06, 8, (g) => g.translate(tx, H + 0.6, uz0 + 0.35), f)
    q.box('glow', 0.05, 0.09, 0.05, tx, H + 0.63, uz0 + 0.35, f)
  }
  rug(r, f, (bx0 + bx1) / 2, (uz0 + 2.2 + uz1) / 2, Math.min(bw - 0.8, 2.6), Math.max(0, uz1 - uz0 - 2.9), 'blue')
  shelves(r, against(f, s.side > 0 ? 'l' : 'r', (uz0 + uz1) / 2 + 0.6, outerX, 0), 0, Math.min(1.3, uz1 - uz0 - 2.4), [1.3, 1.75], 'cloth', true)
  const blen = Math.min(2.2, bw - 1)
  bench(r, f.child((bx0 + bx1) / 2, uz1 - 0.33, Math.PI), blen, 'cream')
}

export { TEXTILE }
