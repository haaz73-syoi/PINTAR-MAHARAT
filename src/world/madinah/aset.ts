import DATA from './aset-data.json'
import type { Box } from './layout'
import { v2SiteAt } from './tapakV2'

/*
 * The owner's models of the other places of Madinah (RAWI-Aset-Madinah, 21 Dec 2026): Quba',
 * Qiblatain, the three masjids of al-Musalla, Sayyid al-Syuhada' with the Archers' Hill, al-Fath
 * with the Khandaq context, Bir Ali, and Uhud and Jabal Sila far away. tools/blender/aset-madinah/aset.py
 * scaled and turned them into place, and measured from each model where one can walk (the floor
 * height, on a 0.5 m grid) and what is solid (merged into boxes).
 *
 * Owner's decision: each place keeps its direction from Masjid Nabawi, but the distances are
 * shortened so that everything fits in one 800 x 800 m map. Modern buildings, as they stand today.
 */

export type LandmarkId =
  | 'quba'
  | 'qiblatain'
  | 'ghamamah'
  | 'abubakar'
  | 'ali'
  | 'syuhada'
  | 'pemanah'
  | 'fath'
  | 'khandaq'
  | 'salman'
  | 'birali'
  | 'uhud'
  | 'sila'

export interface Landmark {
  id: LandmarkId
  /** bangunan: a building on its own plaza; bukit: a hill one may climb; latar: far scenery. */
  kind: 'bangunan' | 'bukit' | 'latar'
  /** Where the model's origin stands (the turn and scale are baked into the model). */
  pos: [number, number, number]
  /** Its extent: [minX, minZ, maxX, maxZ, top]. */
  box: [number, number, number, number, number]
  model: string
  /** A much lighter model for far away (places with one). */
  farModel: string | null
  /** Solid parts, merged from the measured grid. */
  solids: Box[]
  floor: Int16Array | null
  grid: { x0: number; z0: number; nx: number; nz: number } | null
}

interface RawItem {
  id: LandmarkId
  kind: Landmark['kind']
  pos: number[]
  box: number[]
  far?: boolean
  grid?: { x0: number; z0: number; nx: number; nz: number; floor: number[] }
  boxes?: number[][]
}

const CELL = DATA.cell
const BASE = '/models/aset-madinah/'
/** No model under this cell: plain ground. */
const NONE = -1

function unRle(pairs: number[], n: number) {
  const out = new Int16Array(n)
  let k = 0
  for (let i = 0; i < pairs.length; i += 2) {
    out.fill(pairs[i], k, k + pairs[i + 1])
    k += pairs[i + 1]
  }
  return out
}

export const LANDMARKS: Landmark[] = (DATA.items as RawItem[]).map((it) => ({
  id: it.id,
  kind: it.kind,
  pos: it.pos as [number, number, number],
  box: it.box as Landmark['box'],
  model: `${BASE}${it.id}.glb`,
  farModel: it.far ? `${BASE}${it.id}-jauh.glb` : null,
  solids: (it.boxes ?? []).map(([minX, minZ, maxX, maxZ, height]) => ({ minX, minZ, maxX, maxZ, height })),
  floor: it.grid ? unRle(it.grid.floor, it.grid.nx * it.grid.nz) : null,
  grid: it.grid ? { x0: it.grid.x0, z0: it.grid.z0, nx: it.grid.nx, nz: it.grid.nz } : null,
}))

/** Places one can walk to (everything but the far scenery). */
export const SITES = LANDMARKS.filter((l) => l.kind !== 'latar')

export const CACTUS_MODEL = `${BASE}kaktus.glb`
export const CACTUS = DATA.kaktus as { r: number; h: number }

function within(l: Landmark, x: number, z: number, margin: number) {
  return x > l.box[0] - margin && x < l.box[2] + margin && z > l.box[1] - margin && z < l.box[3] + margin
}

/** The floor of a landmark under this point (plaza, steps, hill), or null on plain ground. */
export function landmarkFloor(x: number, z: number): number | null {
  for (const l of SITES) {
    if (!within(l, x, z, 0)) continue
    const g = l.grid!
    const i = Math.floor((x - g.x0) / CELL)
    const j = Math.floor((z - g.z0) / CELL)
    if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue
    const v = l.floor![j * g.nx + i]
    if (v !== NONE) return v / 100
  }
  return null
}

/** Solid parts of the landmarks near a point (only those whose place the point is in or beside). */
export function* landmarkSolids(x: number, z: number, margin: number) {
  for (const l of SITES) if (within(l, x, z, margin)) yield* l.solids
}

/** The landmark whose ground the point is on (for the area name), or null. */
export function landmarkAt(x: number, z: number): LandmarkId | null {
  for (const l of SITES) if (within(l, x, z, 4)) return l.id
  return v2SiteAt(x, z, 4)?.id ?? null
}
