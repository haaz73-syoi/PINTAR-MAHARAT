import type { City } from '../kota/masuk'
import type { Perabot } from './orang'

/*
 * Where the journey's own things stand in each place.
 */

/** The travellers' board: by the caravans, where one arrives; in the cities at the travellers' stop. */
export interface Board {
  x: number
  z: number
  turn: number
}
const MADINAH_BOARD: Board = { x: -6.4, z: 177.4, turn: 2.05 }
export const boardOf = (city: City | null): Board => (city ? { x: city.gate.x, z: city.gate.z + 1.7, turn: 0 } : MADINAH_BOARD)

/** A reading stand with the history of a place. */
export interface Rehal {
  id: string
  perabot: Perabot
}
export const rehal = (_city: City | null): Rehal[] => []
