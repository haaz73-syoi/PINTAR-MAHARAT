import * as THREE from 'three'
import type { KotaData } from './kota'

/*
 * What is solid in a city, and what one stands on: the pack's own boxes (turned boxes, in metres).
 * The town is cut into squares and only the boxes near a point are looked at.
 */

/** The highest step a person takes without jumping, and how tall a body is. */
const STEP = 0.35
const BODY = 1.78
const CELL = 6

export interface Solid {
  cx: number
  cy: number
  cz: number
  hx: number
  hy: number
  hz: number
  c: number
  s: number
  tag: string
  /** Round things (posts added by the game). */
  round?: number
  /** The camera looks past it: trunks, posts, thin pillars, low things. */
  thin: boolean
}
interface Floor extends Solid {
  rise: number
}

/** Left out: the pack's outer walls and hills (the game has a country beyond the town, and hills to climb). */
const DROPPED = new Set(['limit', 'hill', 'stone'])
const SEE_PAST = new Set(['tree', 'post', 'bollard', 'jar', 'rail', 'edge', 'bank', 'hay', 'trough', 'shelf', 'counter', 'desk', 'bed', 'supply', 'oil', 'water', 'well', 'Hijr'])

/** A book case as tall as a boy stops the camera like a wall, or it would look out from among the books. */
const TALL = 1.35

const key = (i: number, j: number) => (i + 128) * 512 + j + 128

export class Fizik {
  private solids = new Map<number, Solid[]>()
  private floors: Floor[] = []

  constructor(data: KotaData) {
    for (const [role, cx, cy, cz, sx, sy, sz, yaw, rise, tag] of data.boxes) {
      if (DROPPED.has(tag)) continue
      const b = { cx, cy, cz, hx: sx / 2, hy: sy / 2, hz: sz / 2, c: Math.cos(yaw), s: Math.sin(yaw), tag, thin: (SEE_PAST.has(tag) && !(tag === 'shelf' && sy > TALL)) || (sx < 1.1 && sz < 1.1) || sy < 1.2 }
      // The pack's one great floor under everything: here the land itself (medan.ts) is the ground.
      if (role === 1 && Math.max(sx, sz) > 100) continue
      if (role === 1) this.floors.push({ ...b, rise })
      else this.add(b)
    }
    for (const [x, z, w, d, h, yaw = 0] of data.pejal ?? [])
      this.add({ cx: x, cy: h / 2, cz: z, hx: w / 2, hy: h / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), tag: 'isi', thin: true })
  }

  add(b: Solid) {
    const reach = Math.hypot(b.hx, b.hz) + 1.2
    // Long walls are listed only in the squares they really touch.
    for (let i = Math.floor((b.cx - reach) / CELL); i <= Math.floor((b.cx + reach) / CELL); i++)
      for (let j = Math.floor((b.cz - reach) / CELL); j <= Math.floor((b.cz + reach) / CELL); j++) {
        const dx = (i + 0.5) * CELL - b.cx
        const dz = (j + 0.5) * CELL - b.cz
        const u = Math.abs(dx * b.c - dz * b.s)
        const v = Math.abs(dx * b.s + dz * b.c)
        if (u > b.hx + CELL * 0.75 + 1.2 || v > b.hz + CELL * 0.75 + 1.2) continue
        const k = key(i, j)
        const list = this.solids.get(k)
        if (list) list.push(b)
        else this.solids.set(k, [b])
      }
  }

  addRound(x: number, z: number, r: number, height: number) {
    this.add({ cx: x, cy: height / 2, cz: z, hx: r, hy: height / 2, hz: r, c: 1, s: 0, tag: 'post', round: r, thin: true })
  }

  /** The highest floor the feet can reach here (without `feet`, the highest), or null. */
  floor(x: number, z: number, feet?: number) {
    let best: number | null = null
    for (const b of this.floors) {
      const dx = x - b.cx
      const dz = z - b.cz
      const u = dx * b.c - dz * b.s
      const v = dx * b.s + dz * b.c
      if (Math.abs(u) > b.hx || Math.abs(v) > b.hz) continue
      const top = b.cy + b.hy - (b.rise * v) / (2 * b.hz)
      if (feet !== undefined && top > feet + STEP) continue
      if (best === null || top > best) best = top
    }
    return best
  }

  onFloor(x: number, z: number, tag: string) {
    return this.floors.some((b) => {
      if (b.tag !== tag) return false
      const dx = x - b.cx
      const dz = z - b.cz
      return Math.abs(dx * b.c - dz * b.s) <= b.hx && Math.abs(dx * b.s + dz * b.c) <= b.hz
    })
  }

  private near(x: number, z: number) {
    return this.solids.get(key(Math.floor(x / CELL), Math.floor(z / CELL)))
  }

  /** Push a circle (feet at p.y) out of whatever it touches. */
  collide(p: THREE.Vector3, r: number) {
    const list = this.near(p.x, p.z)
    if (!list) return
    for (const b of list) {
      if (p.y + BODY <= b.cy - b.hy || p.y + 0.03 >= b.cy + b.hy) continue
      const dx = p.x - b.cx
      const dz = p.z - b.cz
      if (b.round) {
        const d = Math.hypot(dx, dz)
        const min = r + b.round
        if (d >= min) continue
        p.x = d < 1e-6 ? b.cx + min : b.cx + (dx / d) * min
        p.z = d < 1e-6 ? b.cz : b.cz + (dz / d) * min
        continue
      }
      const u = dx * b.c - dz * b.s
      const v = dx * b.s + dz * b.c
      if (Math.abs(u) > b.hx + r || Math.abs(v) > b.hz + r) continue
      const cu = Math.max(-b.hx, Math.min(u, b.hx))
      const cv = Math.max(-b.hz, Math.min(v, b.hz))
      const d = Math.hypot(u - cu, v - cv)
      if (d >= r) continue
      let nu = u
      let nv = v
      if (d > 1e-5) {
        nu = cu + ((u - cu) / d) * r
        nv = cv + ((v - cv) / d) * r
      } else if (b.hx - Math.abs(u) < b.hz - Math.abs(v)) nu = Math.sign(u || 1) * (b.hx + r)
      else nv = Math.sign(v || 1) * (b.hz + r)
      p.x = b.cx + nu * b.c + nv * b.s
      p.z = b.cz - nu * b.s + nv * b.c
    }
  }

  /** Does anything stand within r of this point on the ground? */
  built(x: number, z: number, r: number) {
    const list = this.near(x, z)
    if (!list) return false
    return list.some((b) => {
      if (b.cy - b.hy > 1.6) return false
      const dx = x - b.cx
      const dz = z - b.cz
      return Math.abs(dx * b.c - dz * b.s) < b.hx + r && Math.abs(dx * b.s + dz * b.c) < b.hz + r
    })
  }

  private seen = new Set<Solid>()
  /** Distance along a ray to the first wall, or Infinity (starting inside something is ignored). */
  ray(o: THREE.Vector3, d: THREE.Vector3, max: number) {
    let best = Infinity
    this.seen.clear()
    const x1 = o.x + d.x * max
    const z1 = o.z + d.z * max
    for (let i = Math.floor(Math.min(o.x, x1) / CELL); i <= Math.floor(Math.max(o.x, x1) / CELL); i++)
      for (let j = Math.floor(Math.min(o.z, z1) / CELL); j <= Math.floor(Math.max(o.z, z1) / CELL); j++)
        for (const b of this.solids.get(key(i, j)) ?? []) {
          if (b.thin || this.seen.has(b)) continue
          this.seen.add(b)
          const dx = o.x - b.cx
          const dz = o.z - b.cz
          const t = slab(dx * b.c - dz * b.s, o.y - b.cy, dx * b.s + dz * b.c, d.x * b.c - d.z * b.s, d.y, d.x * b.s + d.z * b.c, b)
          if (t < best) best = t
        }
    return best
  }
}

function slab(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, b: Solid) {
  let t0 = 0
  let t1 = Infinity
  const axis = (o: number, d: number, h: number) => {
    if (Math.abs(d) < 1e-9) return Math.abs(o) <= h
    const a = (-h - o) / d
    const c = (h - o) / d
    t0 = Math.max(t0, Math.min(a, c))
    t1 = Math.min(t1, Math.max(a, c))
    return t0 <= t1
  }
  if (!axis(ox, dx, b.hx) || !axis(oy, dy, b.hy) || !axis(oz, dz, b.hz)) return Infinity
  return t0 > 0 ? t0 : Infinity
}
