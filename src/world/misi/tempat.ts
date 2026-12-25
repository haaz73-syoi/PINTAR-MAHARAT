import type { City } from '../kota/masuk'
import { groundHeight } from '../madinah/layout'
import { forbidden, POSTS } from '../madinah/mounts'
import { standsFree } from '../madinah/ramai'
import { toRoads } from '../madinah/tambat'
import { penduduk, type Perabot } from './orang'
import { SEJARAH } from './sejarah'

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
/**
 * Where each stand is wished for, and where its readers come from [x, z, x, z]: beside the place it tells
 * of, always outside rooms, mosques and places of worship. The nearest free ground is taken, so a change
 * to a map cannot put one into a wall.
 */
const MAHU: Record<string, [number, number, number, number]> = {
  // Madinah: the Prophet's Mosque, from the road that goes round it
  H01: [-13, 29, -9, 40],
  H02: [12, 27, 10, 37],
  H03: [30, 26, 30, 36],
  H04: [51, -1, 58, -6],
  H05: [-51, -4, -59, -2],
  // the mosques of the town
  H06: [70, 246.5, 65, 240],
  H07: [-317.5, -238, -323, -246],
  H08: [-240.5, 95, -246, 90],
  H09: [-290.5, 68.5, -284, 64],
  H10: [-300.5, -48, -306, -54],
  // Uhud: along the public way
  H11: [68, -362, 60, -366],
  H12: [7, -250, -4, -250],
  H13: [96, -362.5, 92, -370],
  // the Trench
  H14: [-201, -92, -194, -92],
  H15: [-243, -211, -248, -216],
  H16: [-243, -160, -238, -160],
  H17: [-296, 231.5, -303, 226],
  H18: [195.5, 29, 194, 19],
  // work and daily life
  H19: [-8, 127.5, -1, 130],
  H20: [98, 24, 95, 16],
  H21: [9.5, 182.5, 3, 181],
  H22: [-24.5, 178, -20, 183],
  H23: [-61.5, -29, -61, -22],
  H24: [72.5, 224.5, 77, 220],
  // Kufah
  H25: [7, -37.5, 0, -39],
  H26: [-45.5, -30, -50, -33],
  H27: [8.5, 50.5, 1, 52],
  H28: [81, 30, 76, 27],
  // Makkah: outside the sanctuary, and beside Safa and Marwah rather than between them
  H29: [-39, 15, -44, 12],
  H30: [-3, 31.5, -3, 38],
  H31: [30, 5, 35, 5],
  H32: [63, 33, 60, 27],
  H33: [63, -36, 60, -30],
  H34: [-49, 27.5, -54, 31],
  // Basrah
  H35: [6, 9, 2, 13],
  H36: [30.5, -71, 24, -72],
  H37: [69, -28.5, 74, -25],
  H38: [55, 37, 50, 34],
  // Damsyik
  H39: [9, 27, 3, 31],
  H40: [61.5, 16, 55, 14],
  H41: [-29, 8, -24, 11],
  H42: [-58, 43, -54, 38],
  H43: [48.5, -37, 43, -33],
  // Fustat
  H44: [-57, 6, -52, 4],
  H45: [55.5, -51, 49, -53],
  H46: [-35, 46, -31, 43],
  // Baghdad
  H47: [-1, -36, -6, -32],
  H48: [64, 48, 60, 44],
}

/** Clear ground round a stand, and where its reader's feet are. */
const LUAS = 0.7
const PEMBACA = 0.95

function letakRehal(city: City | null): Rehal[] {
  const dekat = [...penduduk(city), boardOf(city), ...(city ? [{ x: city.here.spawn.x, z: city.here.spawn.z }] : POSTS)]
  const jalan = (x: number, z: number) => (city ? city.here.toRoad(x, z) : toRoads(x, z))
  const lapang = (x: number, z: number, r: number) => !forbidden(x, z) && standsFree(x, z, r) && (!city || (!city.here.roofed(x, z) && !city.here.mosque(x, z) && city.land.toWater(x, z) > 1.6))
  const out: Rehal[] = []
  for (const { id } of SEJARAH.filter((s) => s.kota === (city?.id ?? 'madinah'))) {
    const [mx, mz, dx, dz] = MAHU[id]
    cari: for (let r = 0; r < 18; r += 0.7)
      for (let k = 0; k < (r ? 20 : 1); k++) {
        const x = mx + Math.cos(k * 0.31416) * r
        const z = mz + Math.sin(k * 0.31416) * r
        const turn = Math.atan2(dx - x, dz - z)
        const [bx, bz] = [x + Math.sin(turn) * PEMBACA, z + Math.cos(turn) * PEMBACA]
        if (jalan(x, z) < 0.6 || !lapang(x, z, LUAS) || !lapang(bx, bz, 0.45)) continue
        // Level ground, or nearly: neither the stand nor its reader on a slope.
        if (Math.abs(groundHeight(x, z) - groundHeight(bx, bz)) > 0.14) continue
        if ([...dekat, ...out.map((q) => q.perabot)].some((q) => Math.hypot(q.x - x, q.z - z) < 2.9)) continue
        out.push({ id, perabot: { m: 'tempat_baca', x, y: 0, z, turn, s: 1 } })
        break cari
      }
  }
  return out
}

const tersimpan = new WeakMap<City, Rehal[]>()
let diMadinah: Rehal[] | null = null
/** The stands of a place. The same answer every time. */
export function rehal(city: City | null): Rehal[] {
  if (!city) return (diMadinah ??= letakRehal(null))
  let list = tersimpan.get(city)
  if (!list) tersimpan.set(city, (list = letakRehal(city)))
  return list
}
