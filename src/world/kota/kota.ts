/*
 * The six cities of the owner's pack (RAWI-Kota). Their shapes, places, solid boxes and markers come
 * from the pack's own builder (tools/kota/bina.py writes <id>.json and the model); this file says what
 * is in those files and fetches a city's data only when somebody travels there.
 */
export const KOTA_IDS = ['kufah', 'makkah', 'basrah', 'damsyik', 'fustat', 'baghdad'] as const
export type KotaId = (typeof KOTA_IDS)[number]
/** Every place one can travel to. */
export type PlaceId = 'madinah' | KotaId
export const PLACE_IDS: PlaceId[] = ['madinah', ...KOTA_IDS]
/** "kufah.02": the second place of Kufah (world.kota.* in the language files). */
export type KotaZone = `${KotaId}.${string}`

export type V3 = [number, number, number]
/** role (0 solid, 1 floor), centre, size, turn, rise, tag. */
export type RawBox = [0 | 1, number, number, number, number, number, number, number, number, string]

export interface KotaPlace {
  /** "02-Masjid-Jamek-Kufah"; its first two digits number the place. */
  id: string
  kind: string
  label: string
  basis: string
  at: [number, number]
  foot: [number, number, number, number]
  /** World points: visit, books, entrance, prayer, rest, stable, supply. */
  markers: Record<string, V3>
  /** x, y, z, watts, radius (the pack's own hints). */
  lights: [number, number, number, number, number][]
  quiet?: { center: V3; size: V3 }
}

export interface KotaData {
  id: KotaId
  half: [number, number]
  spawn: [number, number]
  places: KotaPlace[]
  boxes: RawBox[]
  /** x, z, scale, olive. */
  trees: [number, number, number, 0 | 1][]
  /** x, z, turn, scale, sail. */
  boats: [number, number, number, number, 0 | 1][]
  /** centre x, z, width (x), depth (z). */
  roads: [number, number, number, number][]
  /** x, z, width, depth, height, turn. */
  houses: [number, number, number, number, number, number][]
  hills: { at: [number, number]; turn: number; l: number; w: number; h: number; zone: string }[]
  /** x, y, z, size, squash, … */
  rocks: [number, number, number, number, number, number][]
  waters: [number, number, number, number, number][]
  /** x, y, z, 1 lantern / 2 chandelier. */
  lamps: [number, number, number, number][]
  rooms: { zone: string; at: [number, number]; turn: number; w: number; d: number; h: number; open: 0 | 1 }[]
  mosques: { zone: string; at: [number, number]; w: number; d: number; hall: number; lane: number; h: number; style: number }[]
  seats: { at: V3; ring: V3[]; zone: string }[]
  stalls: { at: V3; turn: number; kind: number; zone: string }[]
  awnings: { at: [number, number]; turn: number; w: number; d: number; h: number; tent?: 1 }[]
  /** What the pack drew but left without a box: x, z, width, depth, height, turn (tools/kota/pejal.py). */
  pejal?: number[][]
}

const FILES: Record<KotaId, () => Promise<{ default: unknown }>> = {
  kufah: () => import('./data/kufah.json'),
  makkah: () => import('./data/makkah.json'),
  basrah: () => import('./data/basrah.json'),
  damsyik: () => import('./data/damsyik.json'),
  fustat: () => import('./data/fustat.json'),
  baghdad: () => import('./data/baghdad.json'),
}

export const kotaModel = (id: KotaId) => `/models/kota/${id}.glb`

export async function fetchKota(id: KotaId) {
  const [data, pejal] = await Promise.all([FILES[id](), import('./data/pejal.json')])
  return { ...(data.default as KotaData), pejal: (pejal.default as Partial<Record<KotaId, number[][]>>)[id] }
}

/** The places that are mosques: one walks calmly there. */
const MOSQUES = new Set<string>(['kufah.02', 'makkah.02', 'basrah.04', 'basrah.05', 'damsyik.04', 'fustat.04'])
export const isMosque = (zone: string) => MOSQUES.has(zone)

/** "02" of "02-Masjid-Jamek-Kufah". */
export const numberOf = (zone: string) => zone.slice(0, 2)
