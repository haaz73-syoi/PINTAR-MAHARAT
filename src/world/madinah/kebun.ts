import type { Box } from './layout'
import LAYOUT_JSON from './layout.json'

/*
 * The date garden: a low mud wall with two open gateways, a stone well that feeds a basin, and
 * earth channels carrying its water between the rows of palms (the rows are drawn by
 * tools/peta/madinah_peta.py). Metres: x to the east, z to the south.
 */
export const GARDEN = { x0: 103.5, x1: 178.5, z0: -76, z1: 76 }
export const WALL = { height: 1.2, thick: 0.42 }
const WELL = LAYOUT_JSON.well as [number, number]

const box = (x: number, z: number, w: number, d: number, height: number): Box => ({
  minX: x - w / 2,
  maxX: x + w / 2,
  minZ: z - d / 2,
  maxZ: z + d / 2,
  height,
})

/** The gateways, where the street comes in from the town and leaves for Jannatul Baqi'. */
export const GATES = {
  west: { x: GARDEN.x0, z0: 7.5, z1: 18.5 },
  east: { x: GARDEN.x1, z0: -2, z1: 11 },
}

export type Line = [number, number][]
export const WALL_LINES: Line[] = [
  // From the west gateway round the north to the east gateway, and back round the south.
  [
    [GARDEN.x0, GATES.west.z0],
    [GARDEN.x0, GARDEN.z0],
    [GARDEN.x1, GARDEN.z0],
    [GARDEN.x1, GATES.east.z0],
  ],
  [
    [GARDEN.x1, GATES.east.z1],
    [GARDEN.x1, GARDEN.z1],
    [GARDEN.x0, GARDEN.z1],
    [GARDEN.x0, GATES.west.z1],
  ],
]

/** The stone basin beside the well, where the drawn water lands before it runs into the channels. */
export const BASIN = { x: WELL[0] + 4.2, z: WELL[1], w: 2.6, d: 3.4, wall: 0.28, h: 0.62, water: 0.46 }

/** A channel from a to b, the way its water runs. */
export interface Channel {
  a: [number, number]
  b: [number, number]
}
const SOUTH = 14.5
const NORTH = -16.5
const COLUMNS = [120, 136, 152, 168]
export const CHANNEL = { half: 0.3, bank: 0.78, water: 0.085, bankH: 0.15 }
export const CHANNELS: Channel[] = [
  { a: [BASIN.x, BASIN.z + BASIN.d / 2], b: [BASIN.x, SOUTH] },
  { a: [BASIN.x, BASIN.z - BASIN.d / 2], b: [BASIN.x, NORTH] },
  ...[SOUTH, NORTH].flatMap((z): Channel[] => [
    { a: [BASIN.x, z], b: [COLUMNS[0], z] },
    { a: [BASIN.x, z], b: [COLUMNS[3], z] },
  ]),
  ...COLUMNS.flatMap((x): Channel[] => [
    { a: [x, SOUTH], b: [x, 69] },
    { a: [x, NORTH], b: [x, -69] },
  ]),
]

/** Palm trunks laid over the north channel, where the street crosses it. */
export const BRIDGE = { x: BASIN.x, z: -9.4, w: 2.5, d: 7.6, top: 0.24 }

/** Vegetable beds between the rows, close to the two main channels. */
export const BEDS = [112, 128, 160].flatMap((x) => [
  { x, z: 22.2, w: 3.4, d: 10 },
  { x, z: -24.2, w: 3.4, d: 10 },
]).concat([{ x: 144, z: 22.2, w: 3.4, d: 10 }, { x: 144, z: -24.2, w: 3.4, d: 10 }])

/** Where the dates dry: mats in the sun and a palm-leaf shade, between the street and the well. */
export const DRYING = { x: 131.4, z: 1.6, shade: { x: 129.4, z: 1.6, w: 3.4, d: 5.2, h: 2.5 } }
export const MATS = [
  { x: 129.4, z: 0.2, w: 2.2, d: 1.7, tone: 0 },
  { x: 129.4, z: 2.9, w: 2.2, d: 1.7, tone: 1 },
  { x: 133.2, z: -0.4, w: 2.4, d: 1.7, tone: 2 },
  { x: 133.4, z: 2.0, w: 2.4, d: 1.7, tone: 0 },
]
export const BASKETS: [number, number, number][] = [
  [127.4, 1.5, 1],
  [127.35, 2.35, 0.85],
  [131.2, 1.55, 0.9],
  [131.3, -1.2, 1],
]

/** The ladder's palm: the one by the drying place. */
export const LADDER_PALM = (LAYOUT_JSON.palms as [number, number][]).reduce((best, p) =>
  Math.hypot(p[0] - 123, p[1] - 6) < Math.hypot(best[0] - 123, best[1] - 6) ? p : best,
)
/** The ladder's foot, east of the trunk, towards the drying place. */
export const LADDER = { x: LADDER_PALM[0] + 1.15, z: LADDER_PALM[1], top: 3.5 }

const along = ([ax, az]: [number, number], [bx, bz]: [number, number]): Box =>
  box((ax + bx) / 2, (az + bz) / 2, Math.abs(bx - ax) + WALL.thick, Math.abs(bz - az) + WALL.thick, WALL.height)

export const GARDEN_SOLIDS: Box[] = [
  ...WALL_LINES.flatMap((l) => l.slice(1).map((p, i) => along(l[i], p))),
  ...[GATES.west, GATES.east].flatMap((g) => [g.z0, g.z1].map((z) => box(g.x, z, 0.95, 0.95, 1.9))),
  box(BASIN.x, BASIN.z, BASIN.w, BASIN.d, BASIN.h),
  ...MATS.map((m) => box(m.x, m.z, m.w, m.d, 0.3)),
  ...BASKETS.map(([x, z, s]) => box(x, z, 0.6 * s, 0.6 * s, 0.5)),
  box(LADDER.x, LADDER.z, 0.4, 0.6, 2),
]

/** Height underfoot in the garden: channel banks and the little bridge; null elsewhere. */
export function gardenFloor(x: number, z: number): number | null {
  if (x < GARDEN.x0 || x > GARDEN.x1 || z < GARDEN.z0 || z > GARDEN.z1) return null
  if (Math.abs(x - BRIDGE.x) < BRIDGE.w / 2 && Math.abs(z - BRIDGE.z) < BRIDGE.d / 2) return BRIDGE.top
  for (const { a, b } of CHANNELS) {
    const off = a[0] === b[0] ? Math.abs(x - a[0]) : Math.abs(z - a[1])
    if (off > CHANNEL.bank) continue
    const [p, q, v] = a[0] === b[0] ? [a[1], b[1], z] : [a[0], b[0], x]
    if (v < Math.min(p, q) || v > Math.max(p, q)) continue
    return CHANNEL.bankH * Math.min(1, (CHANNEL.bank - off) / 0.3)
  }
  return null
}
