import * as THREE from 'three'
import { Builder, type Mat } from './kit'
import { HOUSES, HOUSE_DOOR, HOUSE_OF_LEARNING, HOUSE_WALL, MOSQUE, UPPER_DOOR, YARD, houseRandom, type Box } from './layout'
import { sideFrame } from './mosque'

/*
 * Every door in Madinah starts closed. Walk up to one and press E (or the Buka
 * button on a touch screen): its heavy leaves swing in. A door left open closes
 * by itself once the player has walked away. A closed door is solid.
 */

/** carved: mosque doors; gate: the same carving at gate size; pair: small carved double door of a two-storey house. */
export type DoorStyle = 'plank' | 'carved' | 'gate' | 'pair' | 'saloon' | 'cubicle'
export const DOOR_STYLES: DoorStyle[] = ['plank', 'carved', 'gate', 'pair', 'saloon', 'cubicle']

export interface Door {
  style: DoorStyle
  /** The doorway: origin on the floor in the middle of the opening, +z pointing out. */
  frame: THREE.Matrix4
  inverse: THREE.Matrix4
  /** Width of the opening; height and bottom of the leaves; depth of the leaves in the frame. */
  width: number
  height: number
  y0: number
  zLeaf: number
  leaves: 1 | 2
  /** One leaf: hinged on the left (1, it reaches to +x) or the right (-1). */
  hinge: 1 | -1
  /** How far the leaves turn, and how many seconds that takes (heavy doors are slow). */
  maxAngle: number
  seconds: number
  /** Closes by itself when the player is this far away. */
  autoClose: number
  /** Floor it stands on: 0 the ground, 1 upstairs in a two-storey house. */
  level: 0 | 1
  /** Solid while mostly closed. */
  box: Box
  centre: THREE.Vector3
  /** 0 closed … 1 open, and where it is heading. */
  t: number
  target: 0 | 1
}

function makeDoor(
  frame: THREE.Matrix4,
  style: DoorStyle,
  width: number,
  height: number,
  opts: Partial<Pick<Door, 'y0' | 'zLeaf' | 'leaves' | 'hinge' | 'maxAngle' | 'seconds' | 'autoClose' | 'level'>> = {},
): Door {
  const d: Door = {
    style,
    frame,
    inverse: frame.clone().invert(),
    width,
    height,
    y0: opts.y0 ?? 0,
    zLeaf: opts.zLeaf ?? 0,
    leaves: opts.leaves ?? 2,
    hinge: opts.hinge ?? 1,
    maxAngle: opts.maxAngle ?? 1.45,
    seconds: opts.seconds ?? 1.3,
    autoClose: opts.autoClose ?? 8,
    level: opts.level ?? 0,
    box: { minX: 0, maxX: 0, minZ: 0, maxZ: 0, height: 0 },
    centre: new THREE.Vector3(),
    t: 0,
    target: 0,
  }
  const corners = [
    new THREE.Vector3(-width / 2, 0, d.zLeaf - 0.2),
    new THREE.Vector3(width / 2, 0, d.zLeaf + 0.2),
  ].map((v) => v.applyMatrix4(frame))
  const floor = new THREE.Vector3().setFromMatrixPosition(frame).y
  d.box = {
    minX: Math.min(corners[0].x, corners[1].x),
    maxX: Math.max(corners[0].x, corners[1].x),
    minZ: Math.min(corners[0].z, corners[1].z),
    maxZ: Math.max(corners[0].z, corners[1].z),
    height: floor + d.y0 + height,
  }
  if (floor) d.box.base = floor
  d.centre.set(0, 0, d.zLeaf).applyMatrix4(frame)
  return d
}

const at = (x: number, z: number, rotY: number, y = 0) => new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z)

function buildDoors(): Door[] {
  const out: Door[] = []
  const { minX, maxX, minZ, maxZ, wall } = MOSQUE
  const area = { minX, maxX, minZ, maxZ }

  // The two gates in the outer wall: carved double doors set in the inner face.
  const gate = (side: 'n' | 'w', pos: number, width: number, spring: number, depth: number) => {
    const { frame, local } = sideFrame(area, side, wall / 2)
    const m = frame.m.clone().multiply(at(local(pos), 0, 0))
    out.push(makeDoor(m, 'gate', width, spring + 0.3, { zLeaf: -depth / 2 + 0.01, seconds: 2.2, maxAngle: 1.4, autoClose: 14 }))
  }
  gate('n', MOSQUE.mainGate.x, MOSQUE.mainGate.width, 6, 2.4)
  gate('w', MOSQUE.gateZ, MOSQUE.gateWidth, 4, 2.2)

  // The prayer hall's three doors.
  {
    const T = MOSQUE.hallWall
    const { frame, local } = sideFrame(MOSQUE.hall, 'n', T / 2)
    for (const x of MOSQUE.hallDoors) {
      const m = frame.m.clone().multiply(at(local(x), 0, 0))
      out.push(makeDoor(m, 'carved', MOSQUE.hallDoorWidth, 3.4, { zLeaf: -T / 2 + 0.01, seconds: 1.6 }))
    }
  }

  // Wuduk: swinging half doors. Toilets: a carved double door, then three cubicles.
  {
    const a = MOSQUE.wuduk
    const { frame, local } = sideFrame(a, 'n', 0.15)
    const m = frame.m.clone().multiply(at(local((a.minX + a.maxX) / 2 + 1.2), 0, 0))
    out.push(makeDoor(m, 'saloon', 2.2, 1.3, { y0: 0.45, zLeaf: -0.1, seconds: 0.55, maxAngle: 1.3, autoClose: 5 }))
  }
  {
    const a = MOSQUE.tandas
    const { frame, local } = sideFrame(a, 'e', 0.15)
    const m = frame.m.clone().multiply(at(local(a.minZ + 1.8), 0, 0))
    out.push(makeDoor(m, 'carved', 1.8, 2.5, { zLeaf: -0.1, autoClose: 6 }))
    const x0 = a.minX + 0.3
    const cw = (a.maxX - 0.3 - x0) / 3
    const zFront = a.maxZ - 0.3 - 2.1
    for (let k = 0; k < 3; k++) {
      // +z faces out of the cubicle (north), so the door swings in, towards the toilet.
      out.push(makeDoor(at(x0 + (k + 0.5) * cw, zFront, Math.PI), 'cubicle', cw - 0.2, 2.1, { y0: 0.15, leaves: 1, hinge: -1, seconds: 0.9, maxAngle: 1.5, autoClose: 2.6 }))
    }
  }

  // Rumah Ilmu: a plank double door in the east wall.
  {
    const h = HOUSE_OF_LEARNING
    const m = at(h.maxX - h.wall / 2, h.doorZ, Math.PI / 2)
    out.push(makeDoor(m, 'plank', h.doorWidth, 2.8, { seconds: 1.5 }))
  }

  // Every house door (a carved double door on the two-storey houses), the gate of every
  // walled yard, and upstairs the door from the stair landing into the bedroom.
  for (const p of HOUSES) {
    const house = at(p.x, p.z, p.rot)
    const hinge = houseRandom(p.i, 61) > 0.5 ? 1 : -1
    const front = house.clone().multiply(at(p.doorX, p.bz1, 0))
    if (p.style === 'C') {
      out.push(makeDoor(front, 'pair', HOUSE_DOOR, 2.08, { y0: 0.02, zLeaf: -HOUSE_WALL / 2, seconds: 1.5, maxAngle: 1.4 }))
    } else {
      out.push(makeDoor(front, 'plank', HOUSE_DOOR, 2.08, { y0: 0.02, zLeaf: -HOUSE_WALL / 2, leaves: 1, hinge }))
    }
    if (p.gateX !== null) {
      out.push(
        makeDoor(house.clone().multiply(at(p.gateX, p.D / 2, 0)), 'plank', YARD.gate - 0.1, 2.08, {
          y0: 0.02,
          zLeaf: -YARD.t / 2,
          leaves: 1,
          hinge: -hinge as 1 | -1,
        }),
      )
    }
    if (p.upper && p.stair) {
      // +z points to the stair, so the door swings into the bedroom.
      const m = house.clone().multiply(at(p.upper.wallX, p.upper.doorZ, (p.stair.side * Math.PI) / 2, p.H))
      out.push(makeDoor(m, 'plank', UPPER_DOOR, 2.02, { y0: 0.03, leaves: 1, hinge, level: 1, autoClose: 5 }))
    }
  }
  return out
}

export const DOORS = buildDoors()

/* ---------- leaves: one shape per style, built at a reference size and scaled ---------- */

/** Reference leaf size per style (each instance is scaled from it). */
export const LEAF_REF: Record<DoorStyle, [number, number]> = {
  plank: [1.15, 2.08],
  carved: [1.5, 3.4],
  gate: [4.97, 6.3],
  pair: [0.545, 2.08],
  saloon: [1.1, 1.3],
  cubicle: [1.4, 2.1],
}

/** One leaf, hinged at x = 0 and reaching to +x, standing on y = 0, centred on z = 0. */
export function leafParts(style: DoorStyle) {
  const [w, h] = LEAF_REF[style]
  const b = new Builder()
  const c = w / 2
  if (style === 'plank') {
    b.box('planks', w, h, 0.08, c, 0, 0)
    // Three cross battens inside, iron straps and a ring pull outside.
    for (const y of [0.25, h / 2, h - 0.35]) {
      b.box('wood', w - 0.12, 0.12, 0.05, c, y, -0.06)
      b.box('dark', w * 0.7, 0.05, 0.02, w * 0.35 + 0.02, y + 0.03, 0.05)
    }
    const ring = new THREE.TorusGeometry(0.06, 0.012, 5, 10)
    ring.translate(w - 0.2, 1.05, 0.06)
    b.add('dark', ring)
  } else if (style === 'carved' || style === 'gate' || style === 'pair') {
    b.box('wood', w, h, 0.1, c, 0, 0)
    for (const side of [1, -1]) {
      const z = side * 0.07
      // Raised panels low and high, a lattice light between.
      b.box('wood', w * 0.7, h * 0.32, 0.05, c, 0.4, z)
      b.box('wood', w * 0.7, h * 0.08, 0.05, c, h * 0.82, z)
      const p = new THREE.PlaneGeometry(w * 0.62, h * 0.32)
      if (side < 0) p.rotateY(Math.PI)
      p.translate(c, h * 0.6, z + side * 0.006)
      b.add('lattice', p)
      b.box('brass', 0.06, 0.3, 0.06, w - 0.18, h * 0.42, side * 0.09)
    }
    // A great gate: rows of brass studs across both faces.
    if (style === 'gate') {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) b.box('brass', 0.08, 0.08, 0.2, w * (0.2 + i * 0.2), 0.5 + j * (h * 0.11), 0)
    }
    // Brass studs along the meeting edge.
    for (let k = 0; k < 6; k++) b.box('brass', 0.05, 0.05, 0.14, w - 0.08, 0.3 + (k * (h - 0.6)) / 5, 0)
  } else if (style === 'saloon') {
    // A frame with louvres, the top edge curved down to the middle.
    b.box('wood', 0.08, h, 0.06, 0.04, 0, 0)
    b.box('wood', 0.08, h * 0.82, 0.06, w - 0.04, 0, 0)
    b.box('wood', w, 0.1, 0.06, c, 0, 0)
    for (let k = 0; k < 7; k++) {
      const y = 0.16 + k * 0.13
      const g = new THREE.BoxGeometry(w - 0.12, 0.09, 0.02)
      g.rotateX(0.5)
      g.translate(c, y, 0)
      b.add('wood', g)
    }
    for (let k = 0; k < 8; k++) {
      const x = 0.06 + ((w - 0.12) * k) / 7
      const top = h - (h * 0.18 * k) / 7
      b.box('wood', (w - 0.12) / 7 + 0.01, 0.08, 0.06, x + (w - 0.12) / 14, top - 0.08, 0)
    }
  } else {
    b.box('wood', w, h, 0.06, c, 0, 0)
    for (const side of [1, -1]) {
      const st = new THREE.CircleGeometry(0.22, 8)
      if (side < 0) st.rotateY(Math.PI)
      st.translate(c, h * 0.7, side * 0.035)
      b.add('gold', st)
      b.box('brass', 0.04, 0.16, 0.05, w - 0.25, 0.85, side * 0.05)
    }
  }
  return b.merged()
}

/** The same leaf mirrored, for a leaf hinged on the right. */
export function mirrorX(g: THREE.BufferGeometry) {
  const m = g.clone()
  m.scale(-1, 1, 1)
  // Mirroring turns every triangle inside out: swap two corners back.
  for (const name of Object.keys(m.attributes)) {
    const a = m.getAttribute(name) as THREE.BufferAttribute
    const n = a.itemSize
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < n; k++) {
        const t = a.array[(i + 1) * n + k]
        ;(a.array as Float32Array)[(i + 1) * n + k] = a.array[(i + 2) * n + k]
        ;(a.array as Float32Array)[(i + 2) * n + k] = t
      }
    }
  }
  return m
}

const tmp = new THREE.Matrix4()
const rot = new THREE.Matrix4()
const scl = new THREE.Matrix4()

/** A leaf's world matrix: k is the leaf (0 left, 1 right), angle in radians. */
export function leafMatrix(d: Door, k: number, angle: number, out: THREE.Matrix4) {
  const [rw, rh] = LEAF_REF[d.style]
  const plusX = d.leaves === 2 ? k === 0 : d.hinge === 1
  const leafW = d.leaves === 2 ? d.width / 2 - 0.03 : d.width - 0.02
  const hx = plusX ? -d.width / 2 + 0.01 : d.width / 2 - 0.01
  // Turning towards local -z (into the room): positive for a leaf reaching to +x.
  rot.makeRotationY(plusX ? angle : -angle)
  scl.makeScale(leafW / rw, d.height / rh, 1)
  tmp.makeTranslation(hx, d.y0, d.zLeaf)
  return out.copy(d.frame).multiply(tmp).multiply(rot).multiply(scl)
}

/** Which leaves use the mirrored shape. */
export function leafMirrored(d: Door, k: number) {
  return d.leaves === 2 ? k === 1 : d.hinge === -1
}

export const LEAF_MATS: Record<DoorStyle, Mat[]> = {
  plank: ['planks', 'wood', 'dark'],
  carved: ['wood', 'lattice', 'brass'],
  gate: ['wood', 'lattice', 'brass'],
  pair: ['wood', 'lattice', 'brass'],
  saloon: ['wood'],
  cubicle: ['wood', 'gold', 'brass'],
}

/** Smooth start and stop. */
export const ease = (t: number) => t * t * (3 - 2 * t)

/** Closed doors (and doors still mostly closed) the player cannot walk through. */
export function blockingDoors() {
  return DOORS.filter((d) => ease(d.t) < 0.55)
}

/** Distance from a point on the ground to a doorway (0 when standing in it). */
const local = new THREE.Vector3()
export function doorDistance(d: Door, x: number, z: number) {
  local.set(x, 0, z).applyMatrix4(d.inverse)
  return Math.hypot(Math.max(0, Math.abs(local.x) - d.width / 2), local.z - d.zLeaf)
}
