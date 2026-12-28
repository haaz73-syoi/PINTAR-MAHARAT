import * as THREE from 'three'
import DATA from './tapak-v2.json'
import type { LandmarkId } from './aset'
import type { Door } from './doors'
import { kini } from '../kota/kini'

/*
 * Places from the owner's RAWI-Madinah-V2 pack (21 Dec 2026), starting with Masjid Quba'. Each one
 * is the owner's model at its full size, turned by its yaw, with the pack's own physics: boxes that
 * may be turned (solid walls and pillars, floors, and ramps where the stairs are), and doors that
 * swing on their hinges while their solid shape follows the leaf. tools/aset-v2/proses.mjs turns the
 * pack's manifest into tapak-v2.json; the rules here follow the pack's tools/physics.mjs.
 *
 * The map is shortened (owner, 21 Dec 2026): each place keeps its direction from Masjid Nabawi but
 * stands nearer. Only the position on the ground changes; size, turn and floor heights are kept.
 */

/** The highest step the traveller walks up; anything higher is a wall (a platform's edge). */
export const STEP = 0.35
/** Height of the traveller (the pack's capsule). */
const BODY = 1.78

export interface V2Box {
  role: 0 | 1 | 2
  cx: number
  cy: number
  cz: number
  /** Half sizes. */
  hx: number
  hy: number
  hz: number
  c: number
  s: number
  /** A ramp: how far the top drops from its -z edge to its +z edge (its local frame). */
  rise: number
  tag: string
}

export interface V2Leaf {
  node: string
  clip: string
  hinge: [number, number, number]
  closedYaw: number
  openDelta: number
  center: [number, number, number]
  size: [number, number, number]
}

export interface V2Door {
  clip: string
  leaves: V2Leaf[]
  seconds: number
  /** The doorway (doors.ts): origin on the floor between the hinges, x along them. */
  frame: THREE.Matrix4
  width: number
  height: number
  door: Door | null
}

/** A hill's surface (Bukit Pemanah): heights on a grid of the place's own frame. */
export interface V2Grid {
  x0: number
  z0: number
  nx: number
  nz: number
  cell: number
  /** Height in cm per cell (row by row along z), -1 off the hill. */
  h: Int16Array
}

export interface V2Site {
  /** Unique (a mosque and its washrooms share the area `id`). */
  key: string
  /** The area: its name on the minimap and in the HUD. */
  id: LandmarkId
  asset: string
  x: number
  y: number
  z: number
  yaw: number
  c: number
  s: number
  /** The model's extent in its own frame: [minX, minZ, maxX, maxZ]. */
  foot: [number, number, number, number]
  model: string
  farModel: string | null
  /** Node names (prefixes) left out of the model. */
  hide: string[]
  solids: V2Box[]
  floors: V2Box[]
  /** One door per clip (a pair of leaves); doors.ts makes the game's door (E opens it) for each. */
  doors: V2Door[]
  markers: Record<string, [number, number, number]>
  /** The pack's sample way in (feet, own frame): from the spawn to the prayer hall. */
  walk: [number, number, number][]
  /** Chandeliers inside (world): the lamp pool hangs lights there. */
  lamps: THREE.Vector3[]
  /** Where the model's modern street lamps stood (own frame x, z): old-style lamp posts go there. */
  posts: [number, number][]
  /** The middle of the model in the world (distances for loading are measured to it). */
  cx: number
  cz: number
  /** Loaded with this place (the key of its mosque): the context buildings, hills and mountains. */
  parent: string | null
  /** Far scenery (Uhud, Jabal Sila): no physics, shown once fetched and never let go. */
  backdrop: boolean
  /** One model used at several places (the washrooms): each place draws its own copy. */
  shared: boolean
  grid: V2Grid | null
  /**
   * Jannatul Baqi': a calm place. Its outline (own frame, the pack's boundaryXZ) bounds the area;
   * no riding inside it.
   */
  quiet: boolean
  boundary: [number, number][] | null
  /**
   * Parts of a mesh taken out when the model loads (own frame, [minX, minY, minZ, maxX, maxY, maxZ]):
   * Baqi's two modern street lamps, built into its gate's mesh; old-style posts stand there instead.
   */
  cut: [number, number, number, number, number, number][]
}

interface Raw {
  key: string
  asset: string
  id: string
  pos: number[]
  yaw: number
  far: boolean
  foot: number[]
  hide: string[]
  boxes: (number | string)[][]
  doors: { node: string; clip: string; seconds: number; hinge: number[]; closedYaw: number; openDelta: number; center: number[]; size: number[] }[]
  markers: Record<string, number[]>
  walk?: number[][]
  lamps: number[][]
  posts?: number[][]
  parent?: string
  backdrop?: boolean
  shared?: boolean
  grid?: { x0: number; z0: number; nx: number; nz: number; cell: number; h: string }
  quiet?: boolean
  boundary?: number[][]
  cut?: number[][]
}

/** The hill's heights, from the base64 little-endian Int16 the processor wrote. */
function unpackGrid(g: NonNullable<Raw['grid']>): V2Grid {
  const bin = atob(g.h)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return { x0: g.x0, z0: g.z0, nx: g.nx, nz: g.nz, cell: g.cell, h: new Int16Array(bytes.buffer) }
}

const BASE = '/models/madinah-v2/'

/** Smooth start and stop, as the pack's doorBox. */
const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t))
  return k * k * (3 - 2 * k)
}

/** A point of the place's own frame in the world (x, z). */
export function toWorld(site: V2Site, lx: number, lz: number): [number, number] {
  return [site.x + lx * site.c + lz * site.s, site.z - lx * site.s + lz * site.c]
}

function build(r: Raw): V2Site {
  const c = Math.cos(r.yaw)
  const s = Math.sin(r.yaw)
  const foot = r.foot as V2Site['foot']
  const mx = (foot[0] + foot[2]) / 2
  const mz = (foot[1] + foot[3]) / 2
  const site: V2Site = {
    key: r.key,
    id: r.id as LandmarkId,
    asset: r.asset,
    x: r.pos[0],
    y: r.pos[1],
    z: r.pos[2],
    yaw: r.yaw,
    c,
    s,
    foot: r.foot as V2Site['foot'],
    model: `${BASE}${r.asset}.glb`,
    // Made from the full model itself (tools/madinah/jauh.mjs), so nothing appears or changes before one's eyes.
    farModel: r.backdrop ? null : `${BASE}${r.asset}-jauh2.glb`,
    hide: r.hide,
    solids: [],
    floors: [],
    doors: [],
    markers: Object.fromEntries(Object.entries(r.markers).map(([k, v]) => [k, v as [number, number, number]])),
    walk: (r.walk ?? []).map(([x, y, z]) => [x, y, z]),
    lamps: [],
    posts: (r.posts ?? []).map(([x, z]) => [x, z]),
    cx: r.pos[0] + mx * c + mz * s,
    cz: r.pos[2] - mx * s + mz * c,
    parent: r.parent ?? null,
    backdrop: !!r.backdrop,
    shared: !!r.shared,
    grid: r.grid ? unpackGrid(r.grid) : null,
    quiet: !!r.quiet,
    boundary: r.boundary ? (r.boundary as [number, number][]) : null,
    cut: (r.cut ?? []) as V2Site['cut'],
  }
  for (const b of r.boxes) {
    const [role, cx, cy, cz, sx, sy, sz, yaw, rise, tag] = b as [0 | 1 | 2, number, number, number, number, number, number, number, number, string]
    const box: V2Box = { role, cx, cy, cz, hx: sx / 2, hy: sy / 2, hz: sz / 2, c: Math.cos(yaw), s: Math.sin(yaw), rise, tag }
    ;(role === 0 ? site.solids : site.floors).push(box)
  }
  for (const [x, y, z] of r.lamps) {
    const [wx, wz] = toWorld(site, x, z)
    site.lamps.push(new THREE.Vector3(wx, site.y + y - 0.4, wz))
  }
  // Doors: the leaves of one clip open together, so they are one door in the game.
  const byClip = new Map<string, V2Leaf[]>()
  for (const d of r.doors) {
    const leaf: V2Leaf = {
      node: d.node,
      clip: d.clip,
      hinge: d.hinge as V2Leaf['hinge'],
      closedYaw: d.closedYaw,
      openDelta: d.openDelta,
      center: d.center as V2Leaf['center'],
      size: d.size as V2Leaf['size'],
    }
    byClip.set(d.clip, [...(byClip.get(d.clip) ?? []), leaf])
  }
  for (const [clip, leaves] of byClip) {
    const seconds = r.doors.find((d) => d.clip === clip)!.seconds
    // The doorway: the middle of the hinges, its x axis along them; its width reaches both hinges.
    const ends = leaves.map((l) => toWorld(site, l.hinge[0], l.hinge[2]))
    const a = ends[0]
    // One leaf alone: its other edge is where the leaf reaches when closed.
    const b = ends[1] ?? (() => {
      const l = leaves[0]
      const tip = rotate(l.center[0] * 2, l.center[2] * 2, l.closedYaw)
      return toWorld(site, l.hinge[0] + tip[0], l.hinge[2] + tip[1])
    })()
    const mx = (a[0] + b[0]) / 2
    const mz = (a[1] + b[1]) / 2
    const width = Math.hypot(b[0] - a[0], b[1] - a[1])
    const rotY = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    const y = site.y + leaves[0].hinge[1]
    const frame = new THREE.Matrix4().makeRotationY(rotY).setPosition(mx, y, mz)
    site.doors.push({ clip, leaves, seconds, frame, width, height: leaves[0].size[1], door: null })
  }
  return site
}

/** Turn (x, z) by an angle about +y, as the pack's rotate(). */
function rotate(x: number, z: number, a: number): [number, number] {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [x * c + z * s, -x * s + z * c]
}

export const V2_SITES: V2Site[] = (DATA.sites as unknown as Raw[]).map(build)

/**
 * Would a door's leaves at progress t sweep into the traveller (feet at x, y, z)? A closing door
 * stops there (the pack: no closing while someone stands in the swing).
 */
export function v2DoorBlocked(site: V2Site, d: V2Door, t: number, x: number, y: number, z: number, r: number) {
  return d.leaves.some((leaf) => leafTouches(site, leaf, t, x, y, z, r))
}

/* ---------- the place's frame ---------- */

const L = { x: 0, z: 0 }

function local(site: V2Site, x: number, z: number) {
  const dx = x - site.x
  const dz = z - site.z
  L.x = dx * site.c - dz * site.s
  L.z = dx * site.s + dz * site.c
  return L
}

function inFoot(site: V2Site, lx: number, lz: number, margin: number) {
  const f = site.foot
  return lx > f[0] - margin && lx < f[2] + margin && lz > f[1] - margin && lz < f[3] + margin
}

/** The places one can walk on (not the far mountains). */
const WALKED = V2_SITES.filter((s) => !s.backdrop)

/** Inside a polygon of the place's frame (even-odd rule)? */
function inPoly(pts: [number, number][], x: number, z: number) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i]
    const [xj, zj] = pts[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

/** Baqi' is no rectangle: its walls' outline, and the plaza before its west gate (x < 0). */
function inOutline(site: V2Site, lx: number, lz: number) {
  if (!site.boundary) return true
  if (lx < 0.5) return true
  return inPoly(site.boundary, lx, lz)
}

/** The V2 place the point stands on (or within `margin` of), or null. */
export function v2SiteAt(x: number, z: number, margin = 0): V2Site | null {
  for (const site of WALKED) {
    const p = local(site, x, z)
    if (inFoot(site, p.x, p.z, margin) && inOutline(site, p.x, p.z)) return site
  }
  return null
}

/** Inside the walls of a calm place (Jannatul Baqi'): no riding there. */
export function v2Quiet(x: number, z: number) {
  if (kini.kota) return kini.kota.quiet(x, z)
  for (const site of WALKED) {
    if (!site.quiet || !site.boundary) continue
    const p = local(site, x, z)
    if (inFoot(site, p.x, p.z, 0) && inPoly(site.boundary, p.x, p.z)) return true
  }
  return false
}

/**
 * Inside a mosque of the V2 pack: on its raised floor (halls, arcades and inner courtyard), not on
 * the yard or the stairs outside. No running there (owner, 22 Dec 2026), as in Masjid Nabawi.
 */
export function v2Mosque(x: number, z: number) {
  if (kini.kota) return false
  for (const site of WALKED) {
    // The washrooms, the hill and the cemetery are no mosques.
    if (site.shared || site.grid || site.quiet) continue
    const p = local(site, x, z)
    if (!inFoot(site, p.x, p.z, 0)) continue
    // In the pack's frames a mosque's own floor is at about 0; Masjid Ali's forecourt lies lower.
    for (const b of site.floors) {
      if (b.tag === 'floor' && b.cy + b.hy > -0.2 && floorTop(b, p.x, p.z) !== null) return true
    }
  }
  return false
}

/** Height of a floor or ramp's top at a point of the place's frame, or null off it. */
function floorTop(b: V2Box, lx: number, lz: number): number | null {
  const dx = lx - b.cx
  const dz = lz - b.cz
  const u = dx * b.c - dz * b.s
  const v = dx * b.s + dz * b.c
  if (Math.abs(u) > b.hx + 0.002 || Math.abs(v) > b.hz + 0.002) return null
  return b.cy + b.hy - (b.rise * v) / (b.hz * 2)
}

/**
 * The floor under a point of a V2 place (world height), or null where there is none (plain ground).
 * With the feet's height: the highest floor the traveller can stand on from there (no higher than a
 * step); without: the highest floor (the camera, animals, markers).
 */
export function v2Ground(x: number, z: number, feet?: number): number | null {
  const site = v2SiteAt(x, z)
  if (!site) return null
  const p = local(site, x, z)
  // A hill: its surface wherever it is (walked up and down like the sand).
  if (site.grid) {
    const h = gridHeight(site.grid, p.x, p.z)
    return h === null ? null : site.y + h
  }
  const reach = feet === undefined ? Infinity : feet - site.y + STEP
  let best = -Infinity
  for (const b of site.floors) {
    const top = floorTop(b, p.x, p.z)
    if (top !== null && top <= reach && top > best) best = top
  }
  return best === -Infinity ? null : site.y + best
}

/** On a hill of a V2 place (Bukit Pemanah). */
export function v2Hill(x: number, z: number) {
  return !!v2SiteAt(x, z)?.grid && v2Ground(x, z) !== null
}

/** A hill's height at a point of its frame (smoothed between the cells), or null off the hill. */
function gridHeight(g: V2Grid, lx: number, lz: number): number | null {
  const fx = (lx - g.x0) / g.cell - 0.5
  const fz = (lz - g.z0) / g.cell - 0.5
  const i = Math.floor(fx)
  const j = Math.floor(fz)
  const at = (a: number, b: number) => {
    const q = Math.min(g.nx - 1, Math.max(0, a))
    const r = Math.min(g.nz - 1, Math.max(0, b))
    return g.h[r * g.nx + q]
  }
  if (at(Math.round(fx), Math.round(fz)) < 0) return null
  const u = fx - i
  const v = fz - j
  let sum = 0
  let w = 0
  for (const [a, b, k] of [
    [i, j, (1 - u) * (1 - v)],
    [i + 1, j, u * (1 - v)],
    [i, j + 1, (1 - u) * v],
    [i + 1, j + 1, u * v],
  ]) {
    const h = at(a, b)
    // The hill's rim: cells off it count as the ground (0).
    sum += Math.max(h, 0) * k
    w += k
  }
  return sum / w / 100
}

/** A raised floor of a building (stairs, terraces, halls) under the point: no animal goes there. */
export function v2Raised(x: number, z: number) {
  if (kini.kota) return false
  const site = v2SiteAt(x, z)
  return !!site && !site.grid && (v2Ground(x, z) ?? 0) > 0.4
}

/** Would stepping here mean climbing more than a step (a platform's edge, a ramp's side)? */
export function v2Ledge(x: number, z: number, feet: number): boolean {
  if (kini.kota) return false
  const site = v2SiteAt(x, z)
  if (!site) return false
  const p = local(site, x, z)
  const ly = feet - site.y
  for (const b of site.floors) {
    const top = floorTop(b, p.x, p.z)
    if (top !== null && top > ly + STEP && top < ly + BODY) return true
  }
  return false
}

/* ---------- solids ---------- */

/** Push a circle (centre lx, lz in the place's frame) out of a turned box; returns the new centre. */
function pushOut(b: { cx: number; cz: number; hx: number; hz: number; c: number; s: number }, lx: number, lz: number, r: number, out: { x: number; z: number }) {
  const dx = lx - b.cx
  const dz = lz - b.cz
  const u = dx * b.c - dz * b.s
  const v = dx * b.s + dz * b.c
  if (Math.abs(u) > b.hx + r || Math.abs(v) > b.hz + r) return false
  const cu = Math.max(-b.hx, Math.min(u, b.hx))
  const cv = Math.max(-b.hz, Math.min(v, b.hz))
  let du = u - cu
  let dv = v - cv
  const d = Math.hypot(du, dv)
  if (d >= r) return false
  let nu: number
  let nv: number
  if (d > 1e-5) {
    nu = cu + (du / d) * r
    nv = cv + (dv / d) * r
  } else {
    // Centre inside: leave by the nearest side.
    du = b.hx - Math.abs(u)
    dv = b.hz - Math.abs(v)
    if (du < dv) {
      nu = Math.sign(u || 1) * (b.hx + r)
      nv = v
    } else {
      nu = u
      nv = Math.sign(v || 1) * (b.hz + r)
    }
  }
  // Back from the box's frame to the place's.
  out.x = b.cx + nu * b.c + nv * b.s
  out.z = b.cz - nu * b.s + nv * b.c
  return true
}

/** The solid shape of a door leaf at progress t (0 closed, 1 open), as the pack's doorBox. */
function leafBox(leaf: V2Leaf, t: number) {
  const yaw = leaf.closedYaw + leaf.openDelta * smooth(t)
  const [ox, oz] = rotate(leaf.center[0], leaf.center[2], yaw)
  return {
    cx: leaf.hinge[0] + ox,
    cy: leaf.hinge[1] + leaf.center[1],
    cz: leaf.hinge[2] + oz,
    hx: leaf.size[0] / 2,
    hy: leaf.size[1] / 2,
    hz: leaf.size[2] / 2,
    c: Math.cos(yaw),
    s: Math.sin(yaw),
  }
}

const vertical = (ly: number, cy: number, hy: number) => ly + BODY > cy - hy && ly + 0.03 < cy + hy

const tmpOut = { x: 0, z: 0 }

/** Does a leaf at progress t touch a circle standing at (x, y, z)? */
function leafTouches(site: V2Site, leaf: V2Leaf, t: number, x: number, y: number, z: number, r: number) {
  const p = local(site, x, z)
  const b = leafBox(leaf, t)
  return vertical(y - site.y, b.cy, b.hy) && pushOut(b, p.x, p.z, r, tmpOut)
}

/** Push a circle (feet at p.y) out of the walls, pillars and door leaves of the V2 places. */
export function v2Collide(p: THREE.Vector3, radius: number) {
  for (const site of WALKED) {
    const q = local(site, p.x, p.z)
    if (!inFoot(site, q.x, q.z, radius + 1)) continue
    let lx = q.x
    let lz = q.z
    const ly = p.y - site.y
    for (const b of site.solids) {
      if (!vertical(ly, b.cy, b.hy)) continue
      if (pushOut(b, lx, lz, radius, tmpOut)) {
        lx = tmpOut.x
        lz = tmpOut.z
      }
    }
    for (const d of site.doors) {
      for (const leaf of d.leaves) {
        const b = leafBox(leaf, d.door?.t ?? 0)
        if (vertical(ly, b.cy, b.hy) && pushOut(b, lx, lz, radius, tmpOut)) {
          lx = tmpOut.x
          lz = tmpOut.z
        }
      }
    }
    const [wx, wz] = toWorld(site, lx, lz)
    p.x = wx
    p.z = wz
  }
}

/* ---------- the camera ---------- */

const ro = new THREE.Vector3()
const rd = new THREE.Vector3()

/** Distance along a ray (world) to the first tall solid of a V2 place, or Infinity. */
export function v2RayHit(origin: THREE.Vector3, dir: THREE.Vector3, max: number) {
  if (kini.kota) return kini.kota.ray(origin, dir, max)
  let best = Infinity
  for (const site of WALKED) {
    const q = local(site, origin.x, origin.z)
    if (!inFoot(site, q.x, q.z, max)) continue
    const oy = origin.y - site.y
    const dlx = dir.x * site.c - dir.z * site.s
    const dlz = dir.x * site.s + dir.z * site.c
    const hit = (b: { cx: number; cy: number; cz: number; hx: number; hy: number; hz: number; c: number; s: number }) => {
      // Into the box's frame.
      const dx = q.x - b.cx
      const dz = q.z - b.cz
      ro.set(dx * b.c - dz * b.s, oy - b.cy, dx * b.s + dz * b.c)
      rd.set(dlx * b.c - dlz * b.s, dir.y, dlx * b.s + dlz * b.c)
      const t = slab(ro, rd, b.hx, b.hy, b.hz)
      if (t < best) best = t
    }
    for (const b of site.solids) if (b.hy * 2 >= 1.2) hit(b)
    // Door leaves where they are now: a shut door stops the camera like the wall round it.
    for (const d of site.doors) for (const leaf of d.leaves) hit(leafBox(leaf, d.door?.t ?? 0))
  }
  return best
}

function slab(o: THREE.Vector3, d: THREE.Vector3, hx: number, hy: number, hz: number) {
  let t0 = 0
  let t1 = Infinity
  for (const [oo, dd, h] of [
    [o.x, d.x, hx],
    [o.y, d.y, hy],
    [o.z, d.z, hz],
  ]) {
    if (Math.abs(dd) < 1e-9) {
      if (oo < -h || oo > h) return Infinity
      continue
    }
    let a = (-h - oo) / dd
    let b = (h - oo) / dd
    if (a > b) [a, b] = [b, a]
    t0 = Math.max(t0, a)
    t1 = Math.min(t1, b)
    if (t0 > t1) return Infinity
  }
  // Starting inside a box (rare): ignore it, as the game does for its own boxes.
  return t0 > 0 ? t0 : Infinity
}

/** Where a marker of a place stands in the world (its feet). */
export function v2Marker(site: V2Site, name: string): [number, number, number] | null {
  const m = site.markers[name]
  if (!m) return null
  const [x, z] = toWorld(site, m[0], m[2])
  return [x, site.y + m[1], z]
}

/** The places' extents in the world (for keeping lamps, cacti and paths off them). */
export function v2WorldBox(site: V2Site): [number, number, number, number] {
  const f = site.foot
  const pts = [
    toWorld(site, f[0], f[1]),
    toWorld(site, f[2], f[1]),
    toWorld(site, f[2], f[3]),
    toWorld(site, f[0], f[3]),
  ]
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]
}
