import { describe, expect, it } from 'vitest'
import { BASIN, BEDS, BRIDGE, CHANNEL, CHANNELS, GARDEN, GATES, GARDEN_SOLIDS, MATS, gardenFloor } from '../src/world/madinah/kebun'
import { LAYOUT, SOLIDS } from '../src/world/madinah/layout'

const palms = LAYOUT.palms.filter(([x, z]) => x > GARDEN.x0 && x < GARDEN.x1 && z > GARDEN.z0 && z < GARDEN.z1)
/** How far a point is outside a rectangle. */
const off = (x: number, z: number, r: { x: number; z: number; w: number; d: number }) =>
  Math.hypot(Math.max(Math.abs(x - r.x) - r.w / 2, 0), Math.max(Math.abs(z - r.z) - r.d / 2, 0))
/** Every half metre along a road. */
const walk = (pts: [number, number][]) =>
  pts.slice(1).flatMap(([bx, bz], i) => {
    const [ax, az] = pts[i]
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2)
    return Array.from({ length: n + 1 }, (_, k): [number, number] => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n])
  })
const roads = [LAYOUT.roadEast, ...LAYOUT.roadsOut.map(([p]) => p)].flatMap(walk).filter(([x, z]) => x > GARDEN.x0 - 6 && x < GARDEN.x1 + 6 && z > GARDEN.z0 - 6 && z < GARDEN.z1 + 6)

describe('kebun kurma', () => {
  it('is planted thickly, the older palms where they were', () => {
    expect(palms.length).toBeGreaterThanOrEqual(80)
  })
  it('keeps palms out of the water, the beds, the bridge, the basin and the mats', () => {
    for (const [x, z] of palms) {
      for (const { a, b } of CHANNELS)
        expect(off(x, z, { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: Math.abs(a[0] - b[0]), d: Math.abs(a[1] - b[1]) }), `${x},${z}`).toBeGreaterThan(CHANNEL.bank + 0.35)
      for (const r of [...BEDS, ...MATS, BRIDGE, BASIN]) expect(off(x, z, r), `${x},${z}`).toBeGreaterThan(0.4)
    }
  })
  it('leaves the road through both gateways free for a rider', () => {
    expect(roads.length).toBeGreaterThan(100)
    for (const [x, z] of roads)
      for (const s of GARDEN_SOLIDS)
        expect(off(x, z, { x: (s.minX + s.maxX) / 2, z: (s.minZ + s.maxZ) / 2, w: s.maxX - s.minX, d: s.maxZ - s.minZ }), `${x},${z}`).toBeGreaterThan(1.6)
  })
  it('is closed everywhere but at the gateways, and its wall meets no other building', () => {
    for (let z = GARDEN.z0; z <= GARDEN.z1; z += 0.5)
      for (const g of [GATES.west, GATES.east]) {
        const shut = GARDEN_SOLIDS.some((s) => g.x > s.minX && g.x < s.maxX && z >= s.minZ && z <= s.maxZ)
        if (z < g.z0 - 0.5 || z > g.z1 + 0.5) expect(shut).toBe(true)
        else if (z > g.z0 + 1 && z < g.z1 - 1) expect(shut).toBe(false)
      }
    const walls = new Set(GARDEN_SOLIDS)
    for (const s of SOLIDS.filter((b) => !walls.has(b)))
      for (const w of GARDEN_SOLIDS.slice(0, 6)) expect(s.minX < w.maxX && s.maxX > w.minX && s.minZ < w.maxZ && s.maxZ > w.minZ, JSON.stringify([s, w])).toBe(false)
  })
  it('lets the feet down onto the banks and the bridge', () => {
    expect(gardenFloor(BRIDGE.x, BRIDGE.z)).toBe(BRIDGE.top)
    expect(gardenFloor(120, 40)).toBeCloseTo(CHANNEL.bankH)
    expect(gardenFloor(130, 40)).toBeNull()
  })
})
