import type { PlaceId } from '../../world/kota/kota'

/*
 * The seven cities on the owner's map (RAWI-Peta-Tujuh-Kota.html, 28 Dec 2026): where each lies, which
 * little mosque stands for it, and where its name goes. One flat projection for all: 22.5 to 57 degrees
 * east, 36.35 to 19.2 north, on a sheet of 1672 x 941. The diamond is the true place; the mosque and the
 * name stand beside it so that they can be read. The mosques are pictures of a landmark, not of its time.
 */
export const LEBAR = 1672
export const TINGGI = 941
const [BARAT, TIMUR, UTARA, SELATAN] = [22.5, 57, 36.35, 19.2]
/** Longitude and latitude to a point on the sheet. */
export const unjur = (lon: number, lat: number): [number, number] => [((lon - BARAT) / (TIMUR - BARAT)) * LEBAR, ((UTARA - lat) / (UTARA - SELATAN)) * TINGGI]

export type Wilayah = 'hijaz' | 'iraq' | 'syam' | 'mesir'
export interface Bandar {
  id: PlaceId
  lon: number
  lat: number
  wilayah: Wilayah
  /** The little mosque: the middle of its foot, its size, and its square on the sheet of eight (2 x 4). */
  x: number
  y: number
  w: number
  h: number
  petak: number
  /** The middle of its name. */
  nx: number
  ny: number
}

/** In the order of the journey. Ids are the game's own, never the numbers of the drawing. */
export const BANDAR: readonly Bandar[] = [
  { id: 'madinah', lon: 39.61417, lat: 24.46861, wilayah: 'hijaz', x: 866, y: 641, w: 239, h: 161, petak: 0, nx: 865, ny: 679 },
  { id: 'kufah', lon: 44.44017, lat: 32.05114, wilayah: 'iraq', x: 956, y: 244, w: 176, h: 126, petak: 5, nx: 956, ny: 274 },
  { id: 'makkah', lon: 39.82563, lat: 21.42664, wilayah: 'hijaz', x: 894, y: 844, w: 215, h: 137, petak: 1, nx: 894, ny: 868 },
  { id: 'basrah', lon: 47.7804, lat: 30.50852, wilayah: 'iraq', x: 1293, y: 335, w: 192, h: 126, petak: 6, nx: 1292, ny: 363 },
  { id: 'damsyik', lon: 36.29128, lat: 33.5102, wilayah: 'syam', x: 719, y: 169, w: 200, h: 137, petak: 2, nx: 717, ny: 199 },
  { id: 'fustat', lon: 31.2375, lat: 30.005, wilayah: 'mesir', x: 422, y: 365, w: 190, h: 132, petak: 3, nx: 424, ny: 393 },
  { id: 'baghdad', lon: 44.40088, lat: 33.34058, wilayah: 'iraq', x: 1136, y: 153, w: 178, h: 121, petak: 4, nx: 1151, ny: 183 },
]

/** Names of seas and lands, in the reader's language: where, how large, how turned, how widely spaced. */
export const NAMA_ALAM = [
  { id: 'mediterranean', x: 381, y: 196, besar: 18.2, putar: 0, jarak: 1.8, laut: true },
  { id: 'merah', x: 709, y: 788, besar: 17.2, putar: 62.4, jarak: 1.35, laut: true },
  { id: 'teluk', x: 1356.5, y: 466, besar: 17.2, putar: 44.5, jarak: 1.35, laut: true },
  { id: 'nil', x: 364, y: 513, besar: 17.4, putar: -65, jarak: 0.65, laut: false },
  { id: 'syam', x: 776, y: 246, besar: 17.4, putar: 0, jarak: 3.4, laut: false },
  { id: 'iraq', x: 1150, y: 242, besar: 17.4, putar: 27, jarak: 3.4, laut: false },
  { id: 'sinai', x: 562, y: 365.5, besar: 13.6, putar: 0, jarak: 1.2, laut: false },
  { id: 'mesir', x: 236, y: 489, besar: 25.4, putar: 0, jarak: 5.7, laut: false },
  { id: 'najd', x: 1172, y: 637.5, besar: 17.4, putar: 0, jarak: 3.6, laut: false },
  { id: 'hijaz', x: 1026, y: 731, besar: 21.6, putar: 0, jarak: 4.4, laut: false },
] as const
