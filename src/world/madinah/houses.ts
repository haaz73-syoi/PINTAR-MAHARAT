import * as THREE from 'three'
import { LEAN, mudPier, mudWall, skin, type Hole, type Side, type SkinDepth } from './adobe'
import { Builder, fringe, Frame, type Mat } from './kit'
import { HOUSES, HOUSE_DOOR, HOUSE_WALL, LAYOUT, UPPER_H, PIER, YARD, houseBox, houseRandom, wallRuns, type Box, type HousePlan } from './layout'
import { FURNITURE, FURNITURE_UP, HOUSE_PROPS, courtyard, furnishA, furnishB, furnishC, jar, latticeOver, outside, stair, upstairs, type Room } from './interiors'

export { FURNITURE, FURNITURE_UP, HOUSE_PROPS }

/*
 * The houses of Madinah, built from code: hand-plastered mud walls, flat roofs
 * edged by a parapet with raised corners, palm-trunk beam ends along the walls,
 * plank doors under a lintel, small high windows and palm-frond shades.
 * Four kinds are mixed (see houseKind): single, tall, yard and roof.
 * Every house can be entered: its door (doors.ts) opens on rooms furnished after the
 * owner's three interiors (interiors.ts): A compact, B family with a courtyard, C on two
 * storeys with a stair inside.
 */

interface Ctx {
  b: Builder
  /** Small things by the house (left out on the low quality setting). */
  p: Builder
  /** Furniture inside (always drawn: the rooms are part of the game). */
  inside: Builder
  f: Frame
  /** The walls inside; outside every house is mud (adobe.ts), in its own colour. */
  wall: Mat
  mud: THREE.Color
  tone: THREE.Color
  rnd: (salt: number) => number
}

/** The colours of the city's mud: straw, pale lime wash, ochre and brown earth. */
const EARTHS = ['#d2b58c', '#dccaa8', '#c8a578', '#d0b08a', '#bf9d74', '#d8c096'].map((c) => new THREE.Color(c))

type Holes = Record<Side, Hole[]>
const noHoles = (): Holes => ({ front: [], right: [], back: [], left: [] })

/** Pieces added inside `make` take the house's own mud colour. */
function inMud<T>(c: Ctx, make: () => T): T {
  c.b.setTint(c.mud)
  const out = make()
  c.b.setTint(c.tone)
  return out
}

/** The ends of the roof's palm-trunk beams, poking out along the front and back, and a rain spout. */
function roofEnds(c: Ctx, W: number, D: number, H: number, cx: number, cz: number, salt: number) {
  const { b, f, rnd } = c
  const top = H
  // (Open-ended logs with one end cap: the other end is inside the wall.)
  const n = Math.max(2, Math.floor((W - 1) / 1.25))
  for (let i = 0; i < n; i++) {
    const x = cx - W / 2 + 0.5 + (i + 0.5) * ((W - 1) / n)
    for (const side of [1, -1]) {
      // No two trunks are alike.
      const r = 0.085 + rnd(salt + i * 2 + side) * 0.035
      const out = 0.24 + rnd(salt + i * 3 + side) * 0.2
      const len = out + 0.35
      const log = new THREE.CylinderGeometry(r * 0.94, r, len, 7, 1, true)
      const cap = new THREE.CircleGeometry(r * 0.94, 7).rotateX(-Math.PI / 2).translate(0, len / 2, 0)
      for (const g of [log, cap]) {
        g.rotateX((side * Math.PI) / 2)
        g.translate(x + (rnd(salt + i * 5) - 0.5) * 0.1, top - 0.32 + (rnd(salt + i * 7) - 0.5) * 0.05, cz + side * (D / 2 + out - len / 2))
        b.add('bark', g, f)
      }
    }
  }
  // A wooden rain spout through the parapet: a hollowed half trunk.
  const sx = rnd(31) > 0.5 ? 1 : -1
  const at = cx + sx * (W / 2 - 0.9)
  b.box('wood', 0.18, 0.04, 1.05, at, top + 0.05, cz + D / 2 + 0.15, f)
  for (const s of [-1, 1]) b.box('wood', 0.04, 0.12, 1.05, at + s * 0.09, top + 0.05, cz + D / 2 + 0.15, f)
}

/** The inner faces of four walls standing on y0 (the outside is one skin of mud: adobe.ts), open at a doorway. */
function lining(c: Ctx, W: number, D: number, H: number, cx: number, cz: number, y0: number, doorX: number | null) {
  const { b, f, wall } = c
  const T = HOUSE_WALL
  const w = W / 2 - T
  const d = D / 2 - T
  const face = (len: number, h: number, y: number, x: number, z: number, turn: number) => {
    b.add(wall, new THREE.PlaneGeometry(len, h).rotateY(turn).translate(x, y + h / 2, z), f)
    // The heart of the wall: never seen, but it stops the sun from creeping in at the corners.
    const core = new THREE.PlaneGeometry(len + (len > 1.5 ? 0.3 : 0), h).rotateY(turn)
    b.add('mud', core.translate(x - Math.sin(turn) * 0.2, y + h / 2, z - Math.cos(turn) * 0.2), f)
  }
  face(w * 2, H, y0, cx, cz - d, 0)
  face(d * 2, H, y0, cx - w, cz, Math.PI / 2)
  face(d * 2, H, y0, cx + w, cz, -Math.PI / 2)
  if (doorX === null) {
    face(w * 2, H, y0, cx, cz + d, Math.PI)
    return
  }
  const a = doorX - HOUSE_DOOR / 2
  const e = doorX + HOUSE_DOOR / 2
  face(a - cx + w, H, y0, (a + cx - w) / 2, cz + d, Math.PI)
  face(cx + w - e, H, y0, (e + cx + w) / 2, cz + d, Math.PI)
  face(HOUSE_DOOR, H - DOOR_H, y0 + DOOR_H, doorX, cz + d, Math.PI)
}

/** Height of the small windows' sills over the floor: the same all round, as one builder would set them. */
const WINDOW_Y = 1.75
/** Height of a house doorway (the lintel sits on it). */
const DOOR_H = 2.12

/**
 * Hollow walls for a block on the ground with its door in the front wall: back, sides,
 * the front either side of the door and over it, the flat roof (open over a stair), and
 * inside a floor, a timber ceiling on palm-trunk beams and the walls between rooms.
 */
function shell(c: Ctx, plan: HousePlan, W: number, D: number, H: number, cx: number, cz: number) {
  const { b, f } = c
  const T = HOUSE_WALL
  const z0 = cz - D / 2
  const z1 = cz + D / 2
  lining(c, W, D, H, cx, cz, 0, plan.doorX)
  // The roof, and the stairwell left open in it.
  const st = plan.stair
  const hole = st ? { x0: st.x0, x1: st.x1, z0: st.zTop, z1: st.zHole } : null
  for (const r of rectMinus(cx - W / 2 + 0.25, cx + W / 2 - 0.25, z0 + 0.25, z1 - 0.25, hole)) {
    inMud(c, () => b.box('mud', r.x1 - r.x0, 0.3, r.z1 - r.z0, (r.x0 + r.x1) / 2, H - 0.3, (r.z0 + r.z1) / 2, f))
  }
  // Inside: a packed-earth floor, a timber ceiling on beams.
  const iw = W - 2 * T
  const id = D - 2 * T
  const { inside } = c
  inside.setTint(new THREE.Color(0.72, 0.62, 0.5))
  inside.box('clay', iw, 0.03, id, cx, 0, cz, f)
  inside.setTint(1)
  for (const r of rectMinus(cx - iw / 2, cx + iw / 2, cz - id / 2, cz + id / 2, hole)) {
    const ceil = new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0).rotateX(Math.PI / 2)
    ceil.translate((r.x0 + r.x1) / 2, H - 0.31, (r.z0 + r.z1) / 2)
    inside.add('ceiling', ceil, f)
  }
  const n = Math.max(2, Math.floor((W - 1) / 1.25))
  for (let i = 0; i < n; i++) {
    const x = cx - W / 2 + 0.5 + (i + 0.5) * ((W - 1) / n)
    if (Math.abs(x - cx) > iw / 2 - 0.12) continue
    if (hole && x > hole.x0 - 0.15 && x < hole.x1 + 0.15) continue
    inside.cylinder('bark', 0.1, 0.11, id, 5, (g) => g.rotateX(Math.PI / 2).translate(x, H - 0.42, cz), f)
  }
  if (hole) {
    // A trimmer beam along the open edge of the stairwell.
    const ex = st!.side > 0 ? hole.x0 - 0.08 : hole.x1 + 0.08
    inside.box('bark', 0.16, 0.2, hole.z1 - hole.z0 + 0.3, ex, H - 0.5, (hole.z0 + hole.z1) / 2, f)
  }
  // Walls between rooms, up to the ceiling, with lintels over the openings.
  const top = H - 0.3
  for (const q of plan.parts) {
    const along = q.axis === 'x'
    const piece = (a: number, e: number, y0: number, h: number, mat: 'plaster' | 'bark', grow = 0) => {
      const len = e - a + grow
      const mid = (a + e) / 2
      if (along) (mat === 'bark' ? inside : b).box(mat, len, h, q.t + grow * 0.3, mid, y0, q.at, f)
      else (mat === 'bark' ? inside : b).box(mat, q.t + grow * 0.3, h, len, q.at, y0, mid, f)
    }
    for (const [a, e] of wallRuns(q.a, q.b, q.gaps)) {
      if (along) b.soft('plaster', e - a, top, q.t, (a + e) / 2, 0, q.at, f, 0.05)
      else b.soft('plaster', q.t, top, e - a, q.at, 0, (a + e) / 2, f, 0.05)
    }
    for (const [gc, gw] of q.gaps) {
      piece(gc - gw / 2 - 0.02, gc + gw / 2 + 0.02, DOOR_H, top - DOOR_H, 'plaster')
      piece(gc - gw / 2, gc + gw / 2, DOOR_H - 0.02, 0.16, 'bark', 0.4)
    }
  }
}

/** A rectangle less a hole: up to four rectangles. */
function rectMinus(x0: number, x1: number, z0: number, z1: number, h: { x0: number; x1: number; z0: number; z1: number } | null) {
  if (!h) return [{ x0, x1, z0, z1 }]
  const out = [
    { x0, x1, z0, z1: h.z0 },
    { x0, x1, z0: h.z1, z1 },
    { x0, x1: h.x0, z0: h.z0, z1: h.z1 },
    { x0: h.x1, x1, z0: h.z0, z1: h.z1 },
  ]
  return out.filter((r) => r.x1 - r.x0 > 0.01 && r.z1 - r.z0 > 0.01)
}

/** The upper storey's own walls when it can be walked into (C houses): hollow, windows inside. */
function upperShell(c: Ctx, plan: HousePlan) {
  const { b, f } = c
  const u = plan.upper!
  const y = plan.H
  const h = UPPER_H
  lining(c, u.W, u.D, h, u.x, u.z, y, null)
  inMud(c, () => b.box('mud', u.W - 0.5, 0.3, u.D - 0.5, u.x, y + h - 0.3, u.z, f))
}

/** A window seen from inside: a bright opening with a wooden sill, on the inner face of a wall. */
function innerWindow(c: Ctx, f: Frame, x: number, y: number, w: number, h: number) {
  const { inside } = c
  const g = new THREE.PlaneGeometry(w, h).rotateY(Math.PI)
  g.translate(x, y + h / 2, -HOUSE_WALL - 0.01)
  inside.setTint(new THREE.Color(2.3, 2.15, 1.85))
  inside.add('plaster', g, f)
  inside.setTint(1)
  inside.box('wood', w + 0.3, 0.08, 0.16, x, y - 0.08, -HOUSE_WALL - 0.06, f)
  for (let i = 1; i <= 2; i++) inside.box('wood', 0.045, h, 0.045, x - w / 2 + (i * w) / 3, y, -HOUSE_WALL - 0.03, f)
}

/** Doorway: a palm-trunk lintel and side posts on a wall facing +z at depth zFace (the leaves swing: doors.ts). */
function door(c: Ctx, x: number, zFace: number, y0 = 0, wide = 1.15) {
  const { b, f } = c
  b.box('bark', wide + 0.7, 0.2, 0.4, x, y0 + 2.12, zFace, f)
  for (const s of [-1, 1]) b.box('wood', 0.1, 2.12, 0.28, x + s * (wide / 2 + 0.05), y0, zFace - 0.04, f)
  // A stone step.
  b.box('sandstone', wide + 0.5, 0.16, 0.5, x, y0, zFace + 0.25, f)
}

/** Timber of a small high window: sill, lintel, bars set back in the opening, sometimes open shutters. */
function windowAt(c: Ctx, f: Frame, h: Hole, inset: number, shutters: boolean) {
  const { b } = c
  const { x, y, w } = h
  const z = -inset
  b.box('wood', w + 0.3, 0.09, 0.3, x, y - 0.085, z - 0.03, f)
  b.box('wood', w + 0.4, 0.13, 0.26, x, y + h.h, z - 0.05, f)
  const bars = w > 0.7 ? 3 : 2
  for (let i = 1; i <= bars; i++) {
    // Round enough from the street: three sides, and nothing at the back or the ends.
    const g = new THREE.CylinderGeometry(0.026, 0.026, h.h, 4, 1, true, -Math.PI / 2, Math.PI)
    b.add('wood', g.translate(x - w / 2 + (i * w) / (bars + 1), y + h.h / 2, z - 0.08), f)
  }
  b.add('wood', new THREE.PlaneGeometry(w, 0.045).translate(x, y + h.h * 0.5, z - 0.05), f)
  if (shutters) for (const s of [-1, 1]) b.box('wood', w / 2, h.h, 0.035, x + s * (w * 0.75 + 0.02), y, z + 0.035, f)
}

/** The frame of one face of a block: x along the face, seen from outside; z out of it. */
function faceFrame(f: Frame, side: Side, W: number, D: number, cx: number, cz: number) {
  if (side === 'front') return f.child(cx, cz + D / 2, 0)
  if (side === 'back') return f.child(cx, cz - D / 2, Math.PI)
  return side === 'right' ? f.child(cx + W / 2, cz, Math.PI / 2) : f.child(cx - W / 2, cz, -Math.PI / 2)
}

/** Timber and inner glow of every window of a block. */
function windows(c: Ctx, holes: Holes, depth: SkinDepth, W: number, D: number, cx: number, cz: number, salt: number) {
  let k = 0
  for (const side of ['front', 'right', 'back', 'left'] as Side[]) {
    const face = faceFrame(c.f, side, W, D, cx, cz)
    for (const h of holes[side]) {
      if (h.open) continue
      windowAt(c, face, h, depth(side, h.x, h.y + h.h / 2), c.rnd(salt + k++) > 0.55)
      innerWindow(c, face, h.x, h.y, h.w, h.h)
    }
  }
}

/** Palm-frond shade on two posts over a door. */
function awning(c: Ctx, x: number, zFace: number, width: number, depth: number, y = 2.55) {
  const { b, f } = c
  const g = new THREE.BoxGeometry(width, 0.1, depth)
  g.rotateX(0.16)
  g.translate(x, y, zFace + depth / 2)
  b.add('thatch', g, f)
  const drop = Math.tan(0.16) * (depth / 2)
  const x0 = x - width / 2
  const x1 = x + width / 2
  fringe(b, f, c.rnd, x0, zFace + depth - 0.02, x1, zFace + depth - 0.02, y - drop, y - drop, 0, 1, 200)
  fringe(b, f, c.rnd, x0 + 0.02, zFace, x0 + 0.02, zFace + depth, y + drop, y - drop, -1, 0, 240)
  fringe(b, f, c.rnd, x1 - 0.02, zFace, x1 - 0.02, zFace + depth, y + drop, y - drop, 1, 0, 280)
  for (const s of [-1, 1]) {
    b.cylinder('bark', 0.07, 0.08, y - 0.05, 6, (p) => p.translate(x + s * (width / 2 - 0.15), (y - 0.05) / 2, zFace + depth - 0.12), f)
    outside(FURNITURE, f, x + s * (width / 2 - 0.15), zFace + depth - 0.12, 0.16, 0.16, y)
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
  outside(FURNITURE, f, x, 0.06 + foot * 0.6, 0.56, foot * 0.8 + 0.1, 2)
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
  const y = top + h + 0.05
  const X = w / 2 + 0.23
  const Z = d / 2 + 0.23
  fringe(b, f, c.rnd, cx - X, cz + Z, cx + X, cz + Z, y, y, 0, 1, 320)
  fringe(b, f, c.rnd, cx - X, cz - Z, cx + X, cz - Z, y, y, 0, -1, 400)
  fringe(b, f, c.rnd, cx - X, cz - Z, cx - X, cz + Z, y, y, -1, 0, 480)
  fringe(b, f, c.rnd, cx + X, cz - Z, cx + X, cz + Z, y, y, 1, 0, 560)
}

/** Small square vents in a row under the parapet. */
function vents(c: Ctx, f: Frame, side: Side, depth: SkinDepth, x: number, y: number, n: number) {
  for (let k = 0; k < n; k++) {
    const u = x + (k - (n - 1) / 2) * 0.55
    c.b.add('dark', new THREE.PlaneGeometry(0.15, 0.17).translate(u, y + 0.085, 0.014 - depth(side, u, y + 0.085)), f)
  }
}

/** Where the windows of the back and side walls go, so no wall is left bare. */
function wallHoles(c: Ctx, holes: Holes, W: number, D: number, y0: number, salt: number) {
  const { rnd } = c
  const nb = Math.max(1, Math.floor(W / 4.5))
  for (let k = 0; k < nb; k++) {
    const wx = -W / 2 + (k + 0.5) * (W / nb) + (rnd(salt) - 0.5)
    holes.back.push({ x: wx, y: y0 + WINDOW_Y, w: 0.45, h: 0.6 })
  }
  if (D <= 5) return
  for (const sgn of [-1, 1]) {
    const off = (rnd(salt + 2 + sgn) - 0.5) * D * 0.5
    holes[sgn > 0 ? 'right' : 'left'].push({ x: off, y: y0 + WINDOW_Y, w: 0.5, h: 0.6 })
  }
}

function wallVents(c: Ctx, depth: SkinDepth, W: number, D: number, H: number, cx: number, cz: number, y0: number, salt: number) {
  const { rnd } = c
  const y = y0 + H - 0.62
  vents(c, faceFrame(c.f, 'back', W, D, cx, cz), 'back', depth, (rnd(salt + 1) - 0.5) * W * 0.4, y, 3)
  for (const sgn of [-1, 1]) {
    const side: Side = sgn > 0 ? 'right' : 'left'
    const off = (rnd(salt + 2 + sgn) - 0.5) * D * 0.5
    vents(c, faceFrame(c.f, side, W, D, cx, cz), side, depth, -off * 0.6, y, D > 8 ? 4 : 2)
  }
}

/** A full sack slumped on the ground, its neck gathered and tied. */
function sack(p: Builder, f: Frame, x: number, z: number, rot: number) {
  const profile: [number, number][] = [
    [0.02, 0],
    [0.27, 0.01],
    [0.34, 0.09],
    [0.36, 0.2],
    [0.33, 0.34],
    [0.25, 0.46],
    [0.13, 0.54],
    [0.065, 0.575],
    [0.075, 0.61],
    [0.12, 0.66],
    [0.1, 0.67],
    [0.01, 0.63],
  ]
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 16)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i))
    const y = pos.getY(i)
    // Folds that run up into the tie, and a belly that sags to one side.
    const fold = 1 + 0.05 * Math.sin(a * 9 + rot) * Math.min(1, y / 0.4) + 0.05 * Math.sin(a * 2 + rot * 3) * (1 - y)
    pos.setXYZ(i, pos.getX(i) * fold + y * 0.05, y, pos.getZ(i) * fold * 0.88)
  }
  g.computeVertexNormals()
  g.rotateY(rot)
  g.translate(x, 0, z)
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
    p.setTint(c.mud)
    p.soft('mud', len, 0.45, 0.6, x0 + (side * len) / 2, 0, zFace + 0.3, f, 0.08)
    outside(HOUSE_PROPS.boxes, f, x0 + (side * len) / 2, zFace + 0.3, len, 0.6, 0.45)
  }
  const jars = 1 + Math.floor(rnd(salt + 3) * 3)
  p.setTint(new THREE.Color(1.08, 0.78, 0.58))
  for (let k = 0; k < jars; k++) {
    const x = x0 + side * (room - 0.35 - k * 0.62)
    const s = 0.85 + rnd(salt + 4 + k) * 0.4
    jar(p, f, x, zFace + 0.35 + (k % 2) * 0.12, s, 0, true)
    outside(HOUSE_PROPS.boxes, f, x, zFace + 0.35 + (k % 2) * 0.12, 0.5 * s, 0.5 * s, 0.82 * s)
  }
  if (rnd(salt + 8) > 0.5) {
    p.setTint(new THREE.Color(0.92, 0.82, 0.68))
    sack(p, f, x0 + side * (room - 0.35 - jars * 0.62), zFace + 0.4, rnd(salt + 9) * 3)
    outside(HOUSE_PROPS.boxes, f, x0 + side * (room - 0.35 - jars * 0.62), zFace + 0.4, 0.56, 0.5, 0.6)
  }
  if (rnd(salt + 10) > 0.6) {
    // A rolled mat leaning on the wall.
    outside(HOUSE_PROPS.boxes, f, doorX - side * 1.1, zFace + 0.2, 0.26, 0.4, 1.5)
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

function house(b: Builder, p: Builder, inside: Builder, i: number) {
  const plan = HOUSES[i]
  const { W, D, H, kind, doorX, bz0, bz1 } = plan
  const f = new Frame(plan.x, plan.z, plan.rot)
  const rnd = (salt: number) => houseRandom(i, salt)
  const wall: Mat = rnd(5) < 0.55 ? 'clay' : 'plaster'
  // Each house slightly different in tone.
  const tone = 0.88 + rnd(6) * 0.16
  const toneColor = new THREE.Color(tone, tone * (0.97 + rnd(7) * 0.04), tone * (0.93 + rnd(8) * 0.06))
  b.setTint(toneColor)
  const earth = EARTHS[Math.floor(rnd(9) * EARTHS.length) % EARTHS.length]
  const mud = earth.clone().multiplyScalar(0.94 + rnd(6) * 0.14)
  const c: Ctx = { b, p, inside, f, wall, mud, tone: toneColor, rnd }
  const room: Room = { q: inside, f, y: 0, up: false, wall, rnd }
  const Dm = bz1 - bz0
  const cz = (bz0 + bz1) / 2

  shell(c, plan, W, Dm, H, 0, cz)
  // Where the openings go, then the skin of mud round them, then their timber.
  const holes = noHoles()
  holes.front.push({ x: doorX, y: 0, w: HOUSE_DOOR, h: DOOR_H, deep: HOUSE_WALL, open: true })
  // Windows on the front, away from the door and the walls between rooms.
  const slots = Math.max(1, Math.floor(W / 3.2))
  const wy = WINDOW_Y
  for (let k = 0; k < slots; k++) {
    const wx = -W / 2 + (k + 0.5) * (W / slots)
    if (Math.abs(wx - doorX) < 1.3) continue
    if (plan.parts.some((q) => q.axis === 'z' && Math.abs(q.at - wx) < 0.6)) continue
    holes.front.push({ x: wx, y: wy, w: 0.55, h: 0.6 })
    if (plan.style === 'C') latticeOver(inside, f.child(0, bz1 - HOUSE_WALL - 0.07, 0), wx, wy, 0.55, 0.6)
  }
  wallHoles(c, holes, W, Dm, 0, 20)
  const depth = inMud(c, () => skin(b, f, { W, D: Dm, x: 0, z: cz, y0: 0, roof: H, parapet: 0.5, corner: 0.32, holes }))
  windows(c, holes, depth, W, Dm, 0, cz, 60)
  wallVents(c, depth, W, Dm, H, 0, cz, 0, 20)
  vents(c, f.child(0, bz1, 0), 'front', depth, (rnd(25) - 0.5) * W * 0.5, H - 0.62, 3)
  roofEnds(c, W, Dm, H, 0, cz, 70)
  door(c, doorX, bz1)
  if (plan.style === 'A') furnishA(room, plan)
  else if (plan.style === 'B') furnishB(room, plan)
  else furnishC(room, plan)

  if (plan.gateX !== null) {
    // A walled courtyard in front, entered by a gate: paving, a portico, an olive tree.
    const gx = plan.gateX
    const yardFront = D / 2
    const { t, h: yh, gate } = YARD
    const left = W / 2 + gx - gate / 2
    const right = W / 2 - gx - gate / 2
    inMud(c, () => {
      // The walls meet inside a round pier at each corner, so no joint shows.
      const e = 0.08
      mudWall(b, f, left - e, yh, t, -W / 2 + (left + e) / 2, 0, yardFront - t / 2)
      mudWall(b, f, right - e, yh, t, W / 2 - (right + e) / 2, 0, yardFront - t / 2)
      // Over the gate, resting on both walls.
      mudWall(b, f, gate + 0.9, 0.62, t, gx, yh - 0.1, yardFront - t / 2)
      b.box('mud', gate + 0.2, 0.05, t - 0.06, gx, yh - 0.11, yardFront - t / 2, f)
      for (const s of [-1, 1]) mudWall(b, f, t, yh, yardFront - e - bz1 + 0.3, s * (W / 2 - t / 2), 0, (yardFront - e + bz1 - 0.3) / 2)
      for (const s of [-1, 1]) mudPier(b, f, s * (W / 2 - t / 2), yardFront - t / 2, PIER, yh + 0.03)
    })
    door(c, gx, yardFront, 0, gate - 0.1)
    frontProps(c, W, yardFront, gx, 50)
    courtyard(room, b, plan)
    b.setTint(toneColor)
    return
  }

  if (rnd(11) > 0.45) awning(c, doorX, D / 2, 2.4, 1.4)
  frontProps(c, W, D / 2, doorX, 50)

  if (plan.upper) {
    // Upper storey over the back, on the stair's side: hollow, a bedroom inside.
    const u = plan.upper
    upperShell(c, plan)
    const up = noHoles()
    const n = Math.max(1, Math.floor(u.W / 2.6))
    for (let k = 0; k < n; k++) {
      const wx = -u.W / 2 + (k + 0.5) * (u.W / n)
      const hx = u.x + wx
      // No window into the stairwell's corner; a wide lattice window for the bedroom.
      if (hx > Math.min(plan.stair!.x0, plan.stair!.x1) - 0.5 && hx < Math.max(plan.stair!.x0, plan.stair!.x1) + 0.5) continue
      up.front.push({ x: wx, y: H + 1.0, w: 0.8, h: 0.95 })
      latticeOver(inside, f.child(0, u.z + u.D / 2 - HOUSE_WALL - 0.07, 0), hx, H + 1.0, 0.8, 0.95)
    }
    wallHoles(c, up, u.W, u.D, H, 40)
    // It grows out of the wall below (a hair outside it, so the two never fight for the same place).
    const upDepth = inMud(c, () => skin(b, f, { W: u.W, D: u.D, x: u.x, z: u.z, y0: H, roof: H + UPPER_H, parapet: 0.45, corner: 0.32, inset: H * LEAN - 0.012, holes: up }))
    windows(c, up, upDepth, u.W, u.D, u.x, u.z, 80)
    wallVents(c, upDepth, u.W, u.D, UPPER_H, u.x, u.z, H, 40)
    roofEnds(c, u.W, u.D, H + UPPER_H, u.x, u.z, 90)
    stair(room, b, plan)
    b.setTint(toneColor)
    upstairs({ q: inside, f, y: H, up: true, wall, rnd }, b, plan)
    b.setTint(toneColor)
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

/** The inside of one house, and how near the player must be for it to be drawn (doors.ts opens it from farther). */
export interface RoomChunk {
  box: Box
  near: number
  parts: Map<Mat, THREE.BufferGeometry>
}

/**
 * House shells and their door-side props are grouped by larger squares: a square out of view,
 * or out of the sun's shadow box round the player, is skipped (one city-wide mesh never is).
 */
export const SHELL_CELL = 60

export interface ShellChunk {
  houses: Map<Mat, THREE.BufferGeometry>
  props: Map<Mat, THREE.BufferGeometry>
}

export function buildHouses() {
  const shells = new Map<string, { b: Builder; p: Builder }>()
  const rooms: RoomChunk[] = []
  FURNITURE.length = 0
  FURNITURE_UP.length = 0
  HOUSE_PROPS.boxes.length = 0
  for (let i = 0; i < LAYOUT.houses.length; i++) {
    const [x, z] = LAYOUT.houses[i]
    const plan = HOUSES[i]
    const inside = new Builder()
    const sKey = `${Math.floor(x / SHELL_CELL)},${Math.floor(z / SHELL_CELL)}`
    let shell = shells.get(sKey)
    if (!shell) {
      shell = { b: new Builder(), p: new Builder() }
      shells.set(sKey, shell)
    }
    house(shell.b, shell.p, inside, i)
    // Into a walled yard one can look from a camel's back; into the others only through the door.
    rooms.push({ box: houseBox(plan, -plan.W / 2, plan.W / 2, -plan.D / 2, plan.D / 2, plan.H), near: plan.gateX === null ? 7 : 24, parts: inside.merged() })
  }
  const chunks: ShellChunk[] = [...shells.values()].map((s) => ({ houses: s.b.merged(), props: s.p.merged() }))
  return { chunks, rooms }
}
