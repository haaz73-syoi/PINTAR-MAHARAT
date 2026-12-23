import * as THREE from 'three'
import { Builder, Frame, type Mat } from './kit'
import { HOUSES, HOUSE_DOOR, HOUSE_WALL, LAYOUT, UPPER_H, YARD, houseRandom, wallRuns, type HousePlan } from './layout'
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
  wall: Mat
  rnd: (salt: number) => number
}

/** One plastered block with a parapet, beam ends and a spout. Returns nothing; adds pieces. */
function block(c: Ctx, W: number, D: number, H: number, cx: number, cz: number, y0 = 0, beams = true, hollow = false) {
  const { b, f, wall } = c
  if (!hollow) b.soft(wall, W, H, D, cx, y0, cz, f, 0.14)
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

/** Height of a house doorway (the lintel sits on it). */
const DOOR_H = 2.12

/**
 * Hollow walls for a block on the ground with its door in the front wall: back, sides,
 * the front either side of the door and over it, the flat roof (open over a stair), and
 * inside a floor, a timber ceiling on palm-trunk beams and the walls between rooms.
 */
function shell(c: Ctx, plan: HousePlan, W: number, D: number, H: number, cx: number, cz: number) {
  const { b, f, wall } = c
  const T = HOUSE_WALL
  const z0 = cz - D / 2
  const z1 = cz + D / 2
  const half = HOUSE_DOOR / 2
  const dx = plan.doorX
  b.soft(wall, W, H, T, cx, 0, z0 + T / 2, f, 0.12)
  for (const s of [-1, 1]) b.soft(wall, T, H, D - 2 * T + 0.04, cx + s * (W / 2 - T / 2), 0, cz, f, 0.1)
  const left = dx - half + W / 2
  const right = W / 2 - dx - half
  b.soft(wall, left, H, T, cx - W / 2 + left / 2, 0, z1 - T / 2, f, 0.12)
  b.soft(wall, right, H, T, cx + W / 2 - right / 2, 0, z1 - T / 2, f, 0.12)
  b.box(wall, HOUSE_DOOR + 0.04, H - DOOR_H, T, dx, DOOR_H, z1 - T / 2, f)
  // The roof, and the stairwell left open in it.
  const st = plan.stair
  const hole = st ? { x0: st.x0, x1: st.x1, z0: st.zTop, z1: st.zHole } : null
  for (const r of rectMinus(cx - W / 2 + 0.02, cx + W / 2 - 0.02, z0 + 0.02, z1 - 0.02, hole)) {
    b.box(wall, r.x1 - r.x0, 0.3, r.z1 - r.z0, (r.x0 + r.x1) / 2, H - 0.3, (r.z0 + r.z1) / 2, f)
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
  const { b, f, wall } = c
  const u = plan.upper!
  const T = HOUSE_WALL
  const y = plan.H
  const h = UPPER_H
  const z0 = u.z - u.D / 2
  b.soft(wall, u.W, h, T, u.x, y, z0 + T / 2, f, 0.12)
  b.soft(wall, u.W, h, T, u.x, y, z0 + u.D - T / 2, f, 0.12)
  for (const s of [-1, 1]) b.soft(wall, T, h, u.D - 2 * T + 0.04, u.x + s * (u.W / 2 - T / 2), y, u.z, f, 0.1)
  b.box(wall, u.W - 0.04, 0.3, u.D - 0.04, u.x, y + h - 0.3, u.z, f)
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
}

/** Small square vents in a row under the parapet, on a wall facing +z of frame f. */
function vents(c: Ctx, f: Frame, x: number, y: number, n: number) {
  for (let k = 0; k < n; k++) c.b.add('dark', new THREE.PlaneGeometry(0.17, 0.17).translate(x + (k - (n - 1) / 2) * 0.55, y + 0.085, 0.02), f)
}

/** Windows and vents on the back and side walls of a block, so no wall is left bare. */
function dressWalls(c: Ctx, W: number, D: number, H: number, cx: number, cz: number, y0: number, salt: number, hollow = false) {
  const { f, rnd } = c
  const back = f.child(cx, cz - D / 2, Math.PI)
  const nb = Math.max(1, Math.floor(W / 4.5))
  for (let k = 0; k < nb; k++) {
    const wx = -W / 2 + (k + 0.5) * (W / nb) + (rnd(salt) - 0.5)
    windowAt(c, wx, y0 + H - 1.45, 0, 0.45, 0.5, back)
    if (hollow) innerWindow(c, back, wx, y0 + H - 1.45, 0.45, 0.5)
  }
  vents(c, back, (rnd(salt + 1) - 0.5) * W * 0.4, y0 + H - 0.55, 3)
  for (const sgn of [-1, 1]) {
    const side = f.child(cx + (sgn * W) / 2, cz, (sgn * Math.PI) / 2)
    const off = (rnd(salt + 2 + sgn) - 0.5) * D * 0.5
    if (D > 5) windowAt(c, off, y0 + 1.8, 0, 0.5, 0.55, side)
    if (D > 5 && hollow) innerWindow(c, side, off, y0 + 1.8, 0.5, 0.55)
    vents(c, side, -off * 0.6, y0 + H - 0.55, D > 8 ? 4 : 2)
  }
  vents(c, f.child(cx, cz + D / 2, 0), (rnd(salt + 5) - 0.5) * W * 0.5, y0 + H - 0.55, 3)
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
    outside(HOUSE_PROPS.boxes, f, x0 + (side * len) / 2, zFace + 0.3, len, 0.6, 0.45)
  }
  const jars = 1 + Math.floor(rnd(salt + 3) * 3)
  p.setTint(new THREE.Color(1.08, 0.78, 0.58))
  for (let k = 0; k < jars; k++) {
    const x = x0 + side * (room - 0.35 - k * 0.62)
    const s = 0.85 + rnd(salt + 4 + k) * 0.4
    jar(p, f, x, zFace + 0.35 + (k % 2) * 0.12, s)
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
  const c: Ctx = { b, p, inside, f, wall, rnd }
  const room: Room = { q: inside, f, y: 0, up: false, wall, rnd }
  const Dm = bz1 - bz0
  const cz = (bz0 + bz1) / 2

  shell(c, plan, W, Dm, H, 0, cz)
  block(c, W, Dm, H, 0, cz, 0, true, true)
  dressWalls(c, W, Dm, H, 0, cz, 0, 20, true)
  door(c, doorX, bz1)
  // Windows on the front, away from the door and the walls between rooms.
  const slots = Math.max(1, Math.floor(W / 3.2))
  const wy = kind === 'yard' ? 1.6 : 1.75
  for (let k = 0; k < slots; k++) {
    const wx = -W / 2 + (k + 0.5) * (W / slots)
    if (Math.abs(wx - doorX) < 1.3) continue
    if (plan.parts.some((q) => q.axis === 'z' && Math.abs(q.at - wx) < 0.6)) continue
    windowAt(c, wx, wy, bz1)
    const inner = f.child(0, bz1, 0)
    innerWindow(c, inner, wx, wy, 0.55, 0.6)
    if (plan.style === 'C') latticeOver(inside, f.child(0, bz1 - HOUSE_WALL - 0.07, 0), wx, wy, 0.55, 0.6)
  }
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
    b.soft(wall, left, yh, t, -W / 2 + left / 2, 0, yardFront - t / 2, f, 0.08)
    b.soft(wall, right, yh, t, W / 2 - right / 2, 0, yardFront - t / 2, f, 0.08)
    b.box(wall, gate + 0.6, 0.5, t + 0.04, gx, yh, yardFront - t / 2, f)
    for (const s of [-1, 1]) b.soft(wall, t, yh, yardFront - bz1, s * (W / 2 - t / 2), 0, (yardFront + bz1) / 2, f, 0.08)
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
    block(c, u.W, u.D, UPPER_H, u.x, u.z, H, true, true)
    dressWalls(c, u.W, u.D, UPPER_H, u.x, u.z, H, 40, true)
    const n = Math.max(1, Math.floor(u.W / 2.6))
    const front = f.child(0, u.z + u.D / 2, 0)
    for (let k = 0; k < n; k++) {
      const wx = u.x - u.W / 2 + (k + 0.5) * (u.W / n)
      // No window into the stairwell's corner; a wide lattice window for the bedroom.
      if (wx > Math.min(plan.stair!.x0, plan.stair!.x1) - 0.5 && wx < Math.max(plan.stair!.x0, plan.stair!.x1) + 0.5) continue
      windowAt(c, wx, H + 1.0, u.z + u.D / 2, 0.8, 0.95)
      innerWindow(c, front, wx, H + 1.0, 0.8, 0.95)
      latticeOver(inside, f.child(0, u.z + u.D / 2 - HOUSE_WALL - 0.07, 0), wx, H + 1.0, 0.8, 0.95)
    }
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

/** Interiors are grouped by squares of the city, so only the rooms near the player are drawn. */
export const ROOM_CELL = 40

export interface RoomChunk {
  minX: number
  minZ: number
  maxX: number
  maxZ: number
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
  const cells = new Map<string, { x: number; z: number; q: Builder }>()
  FURNITURE.length = 0
  FURNITURE_UP.length = 0
  HOUSE_PROPS.boxes.length = 0
  for (let i = 0; i < LAYOUT.houses.length; i++) {
    const [x, z] = LAYOUT.houses[i]
    const cx = Math.floor(x / ROOM_CELL)
    const cz = Math.floor(z / ROOM_CELL)
    const key = `${cx},${cz}`
    let cell = cells.get(key)
    if (!cell) {
      cell = { x: cx * ROOM_CELL, z: cz * ROOM_CELL, q: new Builder() }
      cells.set(key, cell)
    }
    const sKey = `${Math.floor(x / SHELL_CELL)},${Math.floor(z / SHELL_CELL)}`
    let shell = shells.get(sKey)
    if (!shell) {
      shell = { b: new Builder(), p: new Builder() }
      shells.set(sKey, shell)
    }
    house(shell.b, shell.p, cell.q, i)
  }
  const rooms: RoomChunk[] = [...cells.values()].map((c) => ({ minX: c.x, minZ: c.z, maxX: c.x + ROOM_CELL, maxZ: c.z + ROOM_CELL, parts: c.q.merged() }))
  const chunks: ShellChunk[] = [...shells.values()].map((s) => ({ houses: s.b.merged(), props: s.p.merged() }))
  return { chunks, rooms }
}
