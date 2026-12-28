import DATA from './pasar-data.json'
import type { Box } from './layout'

/*
 * The market lane: the owner's Blender model (RAWI-Pasar-Madinah-V2.blend), made ready by
 * tools/blender/pasar/pasar.py. Its data (floor, solid parts, name boards) is in the model's
 * own frame; here it is placed in the pasar zone, turned so the lane runs along the road
 * (north-south): coming up from the caravans, the date seller is the first shop on the left.
 */

/** The same model with what each piece is made of written into it (tools/pasar/bahan.mjs). */
export const PASAR_MODEL = '/models/pasar/pasar-v2.glb'
export const PASAR = { x: 0, z: 95, rotY: Math.PI / 2 }

export type ShopId = 'kurma' | 'minyak' | 'kain' | 'manuskrip' | 'daging' | 'sayur' | 'tembikar'
/** Where each shop's name board faces the lane (model frame): its middle, turn and size. */
export const SHOP_SIGNS = DATA.signs as { id: ShopId; x: number; y: number; z: number; rotY: number; w: number; h: number }[]

const cos = Math.cos(PASAR.rotY)
const sin = Math.sin(PASAR.rotY)

/** World point -> model frame. */
function toLocal(x: number, z: number): [number, number] {
  const dx = x - PASAR.x
  const dz = z - PASAR.z
  return [dx * cos - dz * sin, dx * sin + dz * cos]
}

/** Model frame -> world point. */
function toWorld(lx: number, lz: number): [number, number] {
  return [PASAR.x + lx * cos + lz * sin, PASAR.z - lx * sin + lz * cos]
}

const G = { cell: DATA.cell, x0: DATA.x0, z0: DATA.z0, nx: DATA.nx, nz: DATA.nz }
const FLOOR = (() => {
  const out = new Uint8Array(G.nx * G.nz)
  let k = 0
  for (let i = 0; i < DATA.floor.length; i += 2) {
    out.fill(DATA.floor[i], k, k + DATA.floor[i + 1])
    k += DATA.floor[i + 1]
  }
  return out
})()

function cell(x: number, z: number) {
  const [lx, lz] = toLocal(x, z)
  const i = Math.floor((lx - G.x0) / G.cell)
  const j = Math.floor((lz - G.z0) / G.cell)
  if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) return -1
  return j * G.nx + i
}

export function insidePasar(x: number, z: number) {
  return cell(x, z) >= 0
}

/** Height of the paving (m) under a world point in the lane. */
export function pasarFloor(x: number, z: number) {
  const k = cell(x, z)
  return k < 0 ? 0 : FLOOR[k] / 100
}

/** The two lamps hanging before each shop (world): their light is baked into the model; the people near them are lit by lampsAt(). */
export const SHOP_LAMP_SPOTS: [number, number, number][] = SHOP_SIGNS.flatMap((s) =>
  [-1.73, 1.73].map((dx): [number, number, number] => {
    const [x, z] = toWorld(s.x + dx, Math.sign(s.z) * 4.28)
    return [x, 2.12, z]
  }),
)

const LAMP_REACH = 6.5
/** The shop lamps' light on somebody at x, y, z: its direction, as long as it is strong (the bake's own measure, tools/pasar/bahan.mjs). */
export function lampsAt(x: number, y: number, z: number, out: Float32Array | number[], at = 0) {
  let a = 0
  let b = 0
  let c = 0
  for (const l of SHOP_LAMP_SPOTS) {
    const dx = l[0] - x
    const dy = l[1] - y
    const dz = l[2] - z
    const d2 = dx * dx + dy * dy + dz * dz
    if (d2 > LAMP_REACH * LAMP_REACH) continue
    const k = (1 - d2 / (LAMP_REACH * LAMP_REACH)) ** 2 / ((d2 + 0.12) * Math.sqrt(d2 + 0.01))
    a += dx * k
    b += dy * k
    c += dz * k
  }
  out[at] = a
  out[at + 1] = b
  out[at + 2] = c
}

/** Shop fronts, counters, posts, benches, jars and palms, as world boxes. */
export const PASAR_SOLIDS: Box[] = DATA.boxes.map(([x0, z0, x1, z1, height]) => {
  const [ax, az] = toWorld(x0, z0)
  const [bx, bz] = toWorld(x1, z1)
  return { minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz), height }
})
