import DATA from './masjid-data.json'
import type { Box } from './layout'
import { kini } from '../kota/kini'

/*
 * Masjid Nabawi: the owner's Blender model (RAWI-Masjid-Nabawi-90x78.blend) and gate
 * (RAWI-Bab-Al-Salam.glb), made ready by tools/blender/masjid/masjid.py. That script also
 * measured, from the model itself, everything the game needs to walk in it: the solid
 * parts (walls, piers, rails, the maqsurah), the floor height and which places are roofed,
 * on a 25 cm grid, plus where each gate stands.
 */

export const MASJID_MODEL = '/models/masjid/masjid.glb'
export const GATE_MODEL = '/models/masjid/gerbang.glb'
export const GATE_FAR_MODEL = '/models/masjid/gerbang-jauh.glb'

/** Outer faces of the walls (with their pilasters), in the world. */
export const MASJID = { minX: -45.3, maxX: 45.3, minZ: -59.33, maxZ: 19.33, centreZ: -20 }

export function insideMasjid(x: number, z: number, margin = 0) {
  return x > MASJID.minX - margin && x < MASJID.maxX + margin && z > MASJID.minZ - margin && z < MASJID.maxZ + margin
}

function unRle(pairs: number[], n: number) {
  const out = new Uint8Array(n)
  let k = 0
  for (let i = 0; i < pairs.length; i += 2) {
    out.fill(pairs[i], k, k + pairs[i + 1])
    k += pairs[i + 1]
  }
  return out
}

const G = { cell: DATA.cell, x0: DATA.x0, z0: DATA.z0, nx: DATA.nx, nz: DATA.nz }
const FLOOR = unRle(DATA.floor, G.nx * G.nz)
const ROOF = unRle(DATA.roof, G.nx * G.nz)

function cell(x: number, z: number) {
  const i = Math.floor((x - G.x0) / G.cell)
  const j = Math.floor((z - G.z0) / G.cell)
  if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) return -1
  return j * G.nx + i
}

/** Height of the floor (m): paving, porticoes, carpets, steps. */
export function masjidFloor(x: number, z: number) {
  const k = cell(x, z)
  return k < 0 ? 0 : FLOOR[k] / 100
}

/** Under a roof (the hall, porticoes, gate passages, wuduk and toilets): the camera stays low. */
export function masjidRoofed(x: number, z: number) {
  if (kini.kota) return kini.kota.roofed(x, z)
  const k = cell(x, z)
  return k >= 0 && ROOF[k] === 1
}

/** The Prophet's chamber behind the maqsurah screen: seen, never entered. */
export const MAQSURAH = { minX: DATA.maqsurah[0], minZ: DATA.maqsurah[1], maxX: DATA.maqsurah[2], maxZ: DATA.maqsurah[3] }

/**
 * Solid parts as boxes (cells merged into rectangles), with the height of what stands there.
 * Inside the maqsurah the camera looks through the lattice instead of being pushed in front of it.
 */
export const MASJID_SOLIDS: Box[] = DATA.boxes.map(([minX, minZ, maxX, maxZ, height]) => {
  const cx = (minX + maxX) / 2
  const cz = (minZ + maxZ) / 2
  const seeThrough = cx > MAQSURAH.minX && cx < MAQSURAH.maxX && cz > MAQSURAH.minZ && cz < MAQSURAH.maxZ
  return seeThrough ? { minX, minZ, maxX, maxZ, height, seeThrough } : { minX, minZ, maxX, maxZ, height }
})

/** Each gate (named after the doors of Masjid Nabawi: world.gate.* in the language files). */
export type GateId = 'salam' | 'rahmah' | 'utara' | 'utara_barat' | 'utara_timur' | 'nisa'
export const GATES = DATA.gates as { id: GateId; x: number; z: number; rotY: number }[]
/**
 * Internal game IDs only. The plates show the gate's name, not a number, and these are not
 * the masjid's official door numbers (owner, 17 Dec 2026).
 */
export const GATE_CODE: Record<GateId, string> = {
  salam: 'GATE-01',
  rahmah: 'GATE-02',
  utara_barat: 'GATE-03',
  utara: 'GATE-04',
  utara_timur: 'GATE-05',
  nisa: 'GATE-06',
}

/**
 * The gate model (three.js axes): it faces +z (outside); the leaves hang on two hinges
 * 3.4 m inside, 1.76 m either side of the middle, and are 3.95 m tall. The model was saved
 * with them standing open (83 degrees inwards): that is how far they open in the game.
 */
export const GATE_LEAVES = { hingeX: 1.76, z: -3.4, y: 0.05, height: 3.95, open: 1.45 }

/** Lanterns: the hall's two middle bays, the mihrab, the maqsurah, the wuduk and the toilets. */
export const MASJID_LIGHTS = [2, 7, 10, 11, 12, 13].map((i) => DATA.lights[i]).filter(Boolean) as [number, number, number][]
