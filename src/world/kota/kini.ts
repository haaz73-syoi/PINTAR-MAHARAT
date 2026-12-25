import type * as THREE from 'three'
import type { KotaId, KotaZone } from './kota'

/*
 * Where the traveller is. `kota` null means Madinah, the game's first map (src/world/madinah).
 *
 * The traveller, the animals, the townspeople, the camera, dust and footsteps are the same code in
 * every city. They ask about the place (how high is the floor, what is solid, is this a mosque)
 * through layout.ts, collide.ts, mounts.ts …; each of those first looks here, and only then at Madinah.
 * Types only are imported, so nothing goes round in circles.
 */
/** What there is to hear in a place (madinah/bunyi.ts). */
export interface Surroundings {
  /** Where people buy and sell: middle and half sizes. */
  markets: { x: number; z: number; hx: number; hz: number }[]
  /** Behind the counters, where the sellers call from. */
  counters: [number, number][]
  /** The nearest running water: how far, and where. */
  water: (x: number, z: number) => [distance: number, x: number, z: number]
  /** Doves live about the mosques. */
  doves: [number, number][]
  hearths: [number, number][]
  /** The hearths someone minds: they burn by day as well. */
  minded: [number, number][]
  /** Leaves and birds: 0 bare … 1 a garden. */
  grove: (x: number, z: number) => number
  /** Where goats are heard from, far off. */
  goats: { x: number; z: number } | null
}

export interface Here {
  id: KotaId
  spawn: { x: number; z: number; heading: number }
  /** Height of the floor the feet can reach from where they are (the highest one, without `feet`). */
  ground: (x: number, z: number, feet?: number) => number
  sand: (x: number, z: number) => boolean
  slope: (x: number, z: number) => boolean
  /** A mosque: nobody runs in it. */
  mosque: (x: number, z: number) => boolean
  /** A calm place: no animals, and the town falls silent. */
  quiet: (x: number, z: number) => boolean
  /** Under a roof: the camera stays low and close. */
  roofed: (x: number, z: number) => boolean
  /** In a small room, where one walks slowly. */
  room: (x: number, z: number) => boolean
  /** Rooms, mosques, jetties: no animal goes there. */
  indoors: (x: number, z: number) => boolean
  /** Which of the city's places this is, for the banner. */
  zone: (x: number, z: number) => KotaZone | null
  /** Push a circle (feet at p.y) out of everything that never moves. */
  collide: (p: THREE.Vector3, radius: number) => void
  /** Keep a point within the country and out of the river. */
  keep: (p: { x: number; z: number }) => void
  /** How far the camera may stand off along a ray. */
  ray: (origin: THREE.Vector3, dir: THREE.Vector3, max: number) => number
  built: (x: number, z: number, r: number) => boolean
  /** Metres from the nearest road's edge (below zero on it). */
  toRoad: (x: number, z: number) => number
  /** Floors, rooms and water, where no stones or grass are strewn. */
  swept: (x: number, z: number) => boolean
  /** How green the ground is (0 sand … 1 meadow). */
  green: (x: number, z: number) => number
  sounds: Surroundings
}

export const kini: { kota: Here | null } = { kota: null }
