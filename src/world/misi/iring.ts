import { usePlace } from '../../app/place'
import type { City } from '../kota/masuk'
import { moveOnFoot } from '../madinah/badan'
import { groundHeight } from '../madinah/layout'
import { playerPosition } from '../madinah/playerState'
import { play, turnTo, type Person } from '../madinah/ramai'
import { has, keep, missionsOf, type MisiState } from './keadaan'
import { useKandungan } from './muat'
import { ORANG, penduduk, type Penduduk } from './orang'
import { useMisi } from './store'

/*
 * Walking a guest to where they stay (MK-1): they keep to a way of a few points beside the traveller, and
 * wait when left behind. The last point passed is kept with the journey, so a walk broken off goes on from
 * there.
 */
const LAJU = 1.8
const TINGGAL = 9
const DEKAT = 5
const BADAN = 0.3

export interface Laluan {
  misi: string
  orang: Penduduk
  /** From where they wait to their own door. */
  titik: [number, number][]
  /** Which of the points are marked on the way. */
  tanda: number[]
}
const rumah = new WeakMap<Penduduk, { x: number; z: number; face: number }>()

export function laluan(city: City | null): Laluan | null {
  const { kota, misi } = useKandungan.getState()
  if (!city || kota !== city.id) return null
  for (const id of missionsOf(city.id)) {
    const d = misi[id]?.b
    const orang = d?.iring && penduduk(city).find((o) => o.id === d.siapa)
    if (!orang) continue
    let r = rumah.get(orang)
    if (!r) rumah.set(orang, (r = { x: orang.x, z: orang.z, face: orang.face }))
    return { misi: id, orang, titik: [...d.iring!.jalan, [r.x, r.z]], tanda: d.iring!.tanda }
  }
  return null
}

const kunci = (misi: string) => `${misi}.iring`
const catatan = (s: MisiState, misi: string) => {
  const n = s.draft[kunci(misi)]
  return typeof n === 'number' ? n : null
}
/** The last point reached: none yet is the first. */
const capai = (s: MisiState, l: Laluan) => (has(s, l.misi, 'b') ? l.titik.length - 1 : Math.max(0, Math.min(l.titik.length - 1, catatan(s, l.misi) ?? 0)))
/** Whether the guest has been brought to the door. */
export const sampai = (s: MisiState, l: Laluan) => capai(s, l) === l.titik.length - 1
export const mulaIring = (misi: string) => useMisi.getState().act((s) => (catatan(s, misi) === null ? keep(s, kunci(misi), 0) : s))

let kini: { p: Person; n: number } | null = null
let laju = 0
let macet = 0
let tembus = 0

/** The next marked point, the door, or the guest who waits: where the way leads now. */
export function titikIring(): { x: number; z: number; orang?: Penduduk } | null {
  const { iring, state } = useMisi.getState()
  const l = iring && laluan(usePlace.getState().city)
  if (!iring || !l) return null
  if (iring.tunggu) return { x: l.orang.x, z: l.orang.z, orang: l.orang }
  const n = capai(state, l)
  const [x, z] = l.titik[l.tanda.find((i) => i > n) ?? l.titik.length - 1]
  return { x, z }
}

export function gerakIring(dt: number) {
  const { city } = usePlace.getState()
  const st = useMisi.getState()
  const l = laluan(city)
  const p = l && ORANG.get(l.orang.id)
  if (!l || !p) {
    if (st.iring) st.setIring(null)
    return
  }
  const letak = (x: number, z: number) => {
    p.pos.set(x, groundHeight(x, z), z)
    ;[p.circle.x, p.circle.z] = [x, z]
    ;[l.orang.x, l.orang.z] = [x, z]
  }
  const akhir = l.titik.length - 1
  const n = capai(st.state, l)
  // Arrived in the city, or the journey was read from its save: they stand at the last point passed.
  if (kini?.p !== p || kini.n !== n) {
    const [x, z] = l.titik[n]
    letak(x, z)
    p.heading = l.orang.face = n === akhir ? rumah.get(l.orang)!.face : 0
    kini = { p, n }
    laju = macet = tembus = 0
  }
  const jalan = n < akhir && catatan(st.state, l.misi) !== null
  const d = Math.hypot(playerPosition.x - p.pos.x, playerPosition.z - p.pos.z)
  const tunggu = jalan && d > (st.iring?.tunggu ? DEKAT : TINGGAL)
  const papar = jalan ? { n: l.tanda.filter((i) => i <= n).length, semua: l.tanda.length, tunggu } : null
  if (papar?.n !== st.iring?.n || papar?.tunggu !== st.iring?.tunggu) st.setIring(papar)
  if (!jalan || tunggu || st.panel) {
    p.laju = undefined
    laju = 0
    if (tunggu) play(p, 'Idle')
    return
  }
  const [dx, dz] = [l.titik[n + 1][0] - p.pos.x, l.titik[n + 1][1] - p.pos.z]
  if (Math.hypot(dx, dz) < (n + 1 === akhir ? 0.25 : 0.8)) {
    kini.n = n + 1
    if (n + 1 === akhir) {
      p.laju = undefined
      l.orang.face = rumah.get(l.orang)!.face
      play(p, 'Idle')
    }
    st.act((s) => keep(s, kunci(l.misi), n + 1))
    return
  }
  const mahu = Math.atan2(dx, dz)
  p.heading = turnTo(p.heading, mahu, 3 * dt)
  const lencong = Math.abs(Math.atan2(Math.sin(mahu - p.heading), Math.cos(mahu - p.heading))) > 0.9
  laju += Math.max(-3 * dt, Math.min(2 * dt, (lencong ? 0.4 : LAJU) - laju))
  const [x0, z0] = [p.pos.x, p.pos.z]
  const [gx, gz] = [Math.sin(p.heading) * laju * dt, Math.cos(p.heading) * laju * dt]
  // Somebody has stood in the way for a while: past them, so nobody is left on the road.
  if (macet > 2.5) [macet, tembus] = [0, 1.2]
  if ((tembus -= dt) > 0) p.pos.set(x0 + gx, 0, z0 + gz)
  else moveOnFoot(p.pos, 0, BADAN, gx, gz, p)
  const v = Math.hypot(p.pos.x - x0, p.pos.z - z0) / Math.max(dt, 1e-3)
  macet = v < 0.3 && laju > 0.5 ? macet + dt : Math.max(0, macet - dt * 1.5)
  letak(p.pos.x, p.pos.z)
  p.laju = v
  play(p, v > 0.25 ? 'Walk' : 'Idle')
}
