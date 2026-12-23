import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { bodyDepth } from '../src/world/madinah/badan'
import { BAB1_SOLIDS, PLACES } from '../src/world/madinah/bab1/places'
import { collide, EXTRA_SOLIDS } from '../src/world/madinah/collide'
import { DOORS } from '../src/world/madinah/doors'
import { buildHouses } from '../src/world/madinah/houses'
import { groundHeight, HOUSE_ROOMS, SPAWN } from '../src/world/madinah/layout'
import { CIRCLES } from '../src/world/madinah/collide'
import { forbidden, POSTS, SPECS } from '../src/world/madinah/mounts'
import '../src/world/madinah/tambat'
import { V2_SITES, toWorld } from '../src/world/madinah/tapakV2'

/* Solid things must not shut anyone out: with the doors open, every place is still reached on foot, and the posts on horseback. */

buildHouses()
EXTRA_SOLIDS.push(...BAB1_SOLIDS)
CIRCLES.list = []
for (const d of DOORS) d.t = 1
const p = new THREE.Vector3()

/** Everywhere reached from the spawn over a grid of small steps. */
function flood(x0: number, x1: number, z0: number, z1: number, cell: number, from: [number, number], free: (x: number, z: number) => boolean) {
  const nx = Math.ceil((x1 - x0) / cell)
  const nz = Math.ceil((z1 - z0) / cell)
  const seen = new Uint8Array(nx * nz)
  const at = (x: number, z: number) => Math.round((z - z0) / cell) * nx + Math.round((x - x0) / cell)
  const todo = [at(...from)]
  seen[todo[0]] = 1
  while (todo.length) {
    const k = todo.pop()!
    const i = k % nx
    const j = (k - i) / nx
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = i + a
      const v = j + b
      if (u < 0 || v < 0 || u >= nx || v >= nz || seen[v * nx + u]) continue
      seen[v * nx + u] = free(x0 + u * cell, z0 + v * cell) ? 1 : 2
      if (seen[v * nx + u] === 1) todo.push(v * nx + u)
    }
  }
  return (x: number, z: number, near: number) => {
    const r = Math.ceil(near / cell)
    const c = at(x, z)
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) * cell <= near && seen[c + a * nx + b] === 1) return true
    return false
  }
}
const stands = (x: number, z: number) => {
  p.set(x, groundHeight(x, z), z)
  collide(p, 0, 0.3)
  return Math.hypot(p.x - x, p.z - z) < 0.03
}

describe('every place is still reached', () => {
  it('on foot in the town: every house, person, thing to use and post', () => {
    const got = flood(-175, 190, -175, 205, 0.25, [SPAWN.x, SPAWN.z], stands)
    const shut = HOUSE_ROOMS.map((r, i) => [i, got(r.x, r.z, 1.6)] as const).filter((r) => !r[1]).map((r) => r[0])
    expect(shut).toEqual([])
    expect(PLACES.filter((q) => !got(q.x, q.z, q.reach - 0.1)).map((q) => q.id)).toEqual([])
    expect(POSTS.filter((q) => Math.abs(q.x) < 170 && Math.abs(q.z) < 170 && !got(q.x, q.z, 1.2))).toEqual([])
    expect(got(0, 0, 2), 'Masjid Nabawi').toBe(true)
  }, 30000)
  it('on foot: into the prayer hall of each other mosque', () => {
    const shut: string[] = []
    for (const s of V2_SITES) {
      if (s.backdrop || s.grid || s.walk.length < 2) continue
      const w = s.walk.map(([x, , z]) => toWorld(s, x, z))
      const xs = w.map((q) => q[0])
      const zs = w.map((q) => q[1])
      const got = flood(Math.min(...xs) - 12, Math.max(...xs) + 12, Math.min(...zs) - 12, Math.max(...zs) + 12, 0.25, w[0], stands)
      const end = w[w.length - 1]
      if (!got(end[0], end[1], 0.8)) shut.push(s.key)
    }
    expect(shut).toEqual([])
  }, 30000)
  it('on a horse and a camel: the streets lead to every post in the town', () => {
    for (const kind of ['kuda', 'unta'] as const) {
      const r = SPECS[kind].radius
      const got = flood(-175, 190, -175, 205, 0.5, [SPAWN.x, SPAWN.z - 6], (x, z) => bodyDepth([{ at: 0, r }], x, z, 0) < 0.03 && !forbidden(x, z))
      const far = POSTS.filter((q) => Math.abs(q.x) < 170 && Math.abs(q.z) < 170 && !got(q.x, q.z, 4.2))
      expect(far.map((q) => `${kind} ${q.x.toFixed(0)},${q.z.toFixed(0)}`)).toEqual([])
    }
  }, 30000)
})
