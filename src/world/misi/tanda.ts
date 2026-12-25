import { usePlace } from '../../app/place'
import type { PlaceId } from '../kota/kota'
import { objective } from '../madinah/bab1/plan'
import { hintMark, useBab1 } from '../madinah/bab1/store'
import { playerPosition } from '../madinah/playerState'
import { hala } from './alir'
import { titikIring } from './iring'
import { useKandungan } from './muat'
import { penduduk } from './orang'
import { useMisi } from './store'
import { boardOf } from './tempat'

/*
 * Two stories run in Madinah: a traveller's first day (Bab 1) and the missions. The card, the keys, the
 * compass and the maps follow one of them at a time; here is which, and where its next step waits.
 */
export type Kad = 'bab1' | 'misi'
/** Bab 1 until it is finished or a mission has been begun; in between, what the player chose. */
export function kadDari(place: PlaceId, bab1Belum: boolean, dipilih: Kad | null, langkah: number): Kad {
  if (place !== 'madinah' || !bab1Belum) return 'misi'
  return dipilih ?? (langkah ? 'misi' : 'bab1')
}
type Bab1 = ReturnType<typeof useBab1.getState>
/** Bab 1 is being played and has something left to do. */
export const bab1Belum = (s: Bab1) => (s.status === 'ready' || s.status === 'local') && objective(s.state) !== null
const kadKini = () => {
  const { kad, state } = useMisi.getState()
  return kadDari(usePlace.getState().place, bab1Belum(useBab1.getState()), kad, state.steps.length)
}
export const misiDahulu = () => kadKini() === 'misi'
export function useKad(): Kad {
  const place = usePlace((s) => s.place)
  const bab1 = useBab1(bab1Belum)
  const kad = useMisi((s) => s.kad)
  const langkah = useMisi((s) => s.state.steps.length)
  return kadDari(place, bab1, kad, langkah)
}

export interface Tanda {
  x: number
  z: number
  /** The area it is in, metres round it. */
  r: number
  /** Points at the very person or thing. */
  pin: boolean
}
/** From this near one sees who is meant. */
const NAMPAK = 34
const KAWASAN = 15

/** Whom to see next, or null when this city's missions are done. */
export function siapaDepan() {
  const { place, city } = usePlace.getState()
  const depan = hala(useMisi.getState().state, useKandungan.getState().misi, place)
  return depan ? (penduduk(city).find((o) => o.id === depan.siapa) ?? null) : null
}
/** Shown exactly: nearby, or once the player has asked for the third step of help. */
export const nampak = (o: { x: number; z: number }) => useMisi.getState().bantuan >= 3 || Math.hypot(o.x - playerPosition.x, o.z - playerPosition.z) < NAMPAK

/** The next step on the compass and the maps: a circle round the place, then the one to see. */
export function tanda(): Tanda | null {
  if (!misiDahulu()) return hintMark(useBab1.getState())
  const { jejak, status } = useMisi.getState()
  const { place, city } = usePlace.getState()
  if (!jejak || (status !== 'ready' && status !== 'local') || useKandungan.getState().kota !== place) return null
  const jalan = titikIring()
  if (jalan) return { x: jalan.x, z: jalan.z, r: 0, pin: true }
  const o = siapaDepan() ?? boardOf(city)
  return nampak(o) ? { x: o.x, z: o.z, r: 0, pin: true } : { x: o.x, z: o.z, r: KAWASAN, pin: false }
}
