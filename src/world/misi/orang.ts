import type { KotaId, KotaPlace } from '../kota/kota'
import type { City } from '../kota/masuk'
import { groundHeight, HOUSE_OF_LEARNING, insideHouse, insideMosque } from '../madinah/layout'
import { person, play, standsFree, type Clip, type ModelId, type Person, type Tones } from '../madinah/ramai'

/*
 * The people of the journey: the residents who keep the clues, and each city's teacher in their corner.
 * They are shown by what they do ("the manuscript keeper"), never by a name, and none of them is anyone
 * from history. Madinah's stand where they were placed by hand; in the six cities each has a place of the
 * owner's pack and finds free ground by its marker, so a change to a map cannot put anyone into a wall.
 */

/** A piece of furniture of perabot.glb. */
export interface Perabot {
  m: string
  x: number
  /** Above the ground there. */
  y: number
  z: number
  turn: number
  s: number
}
export interface Penduduk {
  id: string
  x: number
  z: number
  face: number
  model: ModelId
  tones: Tones
  clip: Clip
  /** On a cushion 40 cm above `alas`. */
  duduk: boolean
  /** Height of the rug underfoot. */
  alas: number
  guru: boolean
  perabot: Perabot[]
}

type Sudut = 'guru' | 'meja' | 'rak' | 'tiada'
interface Letakan {
  id: string
  model: ModelId
  tones?: Tones
  clip?: Clip
  /** What stands about them: a teacher's corner, only the desk (their cushion is there), a book case. */
  sudut?: Sudut
}
interface DiKota extends Letakan {
  /** Place of the pack ("01") and its marker. */
  di: string
  tanda?: string
  geser?: [number, number]
  /** Takes the free cushion in the ring of students there. */
  halaqah?: boolean
  face?: number
}

const HALF = Math.PI / 2
const GURU_JUBAH: Tones = { robe: '#e4dac4', cloth: '#f0eadb', skin: 1.02 }

/** The teacher's awning by the outer west wall of the Prophet's Mosque, between two of its lamp posts: its middle, open to the west. */
export const SERAMBI = { x: -47.72, z: 17.8, turn: -HALF, l: 8.3, d: 3.4 }
/** The awning's posts, in the open. */
export const TIANG = [-4.03, -1.34, 1.34, 4.03].map((v) => ({ x: SERAMBI.x - 1.6, z: SERAMBI.z + v }))

const MADINAH: (Letakan & { x: number; z: number; face: number })[] = [
  { id: 'MD1', x: 4.4, z: 107.2, face: -HALF, model: 'sulaiman', tones: { robe: '#7a4c3e', cloth: '#cfc3aa' }, sudut: 'rak' },
  { id: 'MD2', x: 57, z: 246.6, face: Math.PI, model: 'nabil', tones: { robe: '#52656a', cloth: '#cfc3aa' }, sudut: 'rak' },
  { id: 'MD3', x: -74, z: -26.4, face: 0, model: 'imran', tones: { robe: '#535c70', cloth: '#d8cbb0' }, sudut: 'rak' },
  { id: 'MD4', x: 4.5, z: 81.8, face: -HALF, model: 'imran', tones: { robe: '#6a6b50', cloth: '#9c8762', skin: 0.9 }, sudut: 'rak' },
  { id: 'MD5', x: -8.6, z: 172.6, face: 1.01, model: 'nabil', tones: { robe: '#927650', cloth: '#835644' }, sudut: 'tiada' },
  { id: 'MD6', x: -47.3, z: 19.7, face: -HALF, model: 'sulaiman', tones: { robe: '#6e5442', cloth: '#e0d6bf', skin: 0.9 }, sudut: 'rak' },
  { id: 'T_MD', x: -46.95, z: 16.3, face: -HALF, model: 'nabil', tones: GURU_JUBAH, sudut: 'guru' },
]

const KOTA: Record<KotaId, DiKota[]> = {
  kufah: [],
  makkah: [],
  basrah: [],
  damsyik: [],
  fustat: [],
  baghdad: [],
}

/** A point beside somebody: metres to their right and ahead of them. */
const sebelah = (p: { x: number; z: number; face: number }, kanan: number, depan: number) => ({
  x: p.x - Math.cos(p.face) * kanan + Math.sin(p.face) * depan,
  z: p.z + Math.sin(p.face) * kanan + Math.cos(p.face) * depan,
})

const MEJA = { s: 1.3, tinggi: 0.39, jauh: 1.02 }
function perabotDari(o: { x: number; z: number; face: number }, sudut: Sudut, alas: number): Perabot[] {
  const letak = (m: string, kanan: number, depan: number, y = 0, s = 1, pusing = 0): Perabot => ({ m, ...sebelah(o, kanan, depan), y: alas + y, turn: o.face + pusing, s })
  if (sudut === 'rak') return [letak('rak', 0.98, -0.12)]
  if (sudut === 'tiada') return []
  const atas = MEJA.tinggi
  const meja = [
    letak('meja_tulis', 0, MEJA.jauh, 0, MEJA.s),
    letak('kitab_buka', 0, MEJA.jauh, atas, 1.05, Math.PI),
    letak('buku_guru', 0.4, MEJA.jauh + 0.04, atas, 1, Math.PI),
    letak('pelita', -0.42, MEJA.jauh + 0.05, atas, 1.2),
  ]
  if (sudut === 'meja') return meja
  return [letak('bangku', 0, -0.06), letak('kusyen', 0, -0.06, 0.3), ...meja, letak('kusyen', -0.52, 2.05, 0, 1.05, 0.12), letak('kusyen', 0.52, 2.05, 0, 1.05, -0.1)]
}

const penuh = (l: Letakan, at: { x: number; z: number; face: number }, alas = 0): Penduduk => {
  const guru = l.id.startsWith('T_')
  return { id: l.id, ...at, model: l.model, tones: l.tones ?? {}, clip: l.clip ?? (guru ? 'Rest' : 'Idle'), duduk: guru, alas, guru, perabot: perabotDari(at, l.sudut ?? 'tiada', alas) }
}

/** The top of the rugs in the rings of students (tools/kota/bina.py). */
const PERMAIDANI = 0.1

function diKota(city: City): Penduduk[] {
  const { data, here, land } = city
  const out: Penduduk[] = []
  const tempat = (n: string) => data.places.find((p) => p.id.startsWith(n)) as KotaPlace
  for (const l of KOTA[city.id]) {
    const p = tempat(l.di)
    if (l.halaqah) {
      const s = data.seats.find((q) => q.zone.startsWith(l.di))!
      const [x, , z] = s.ring[s.ring.length - 1]
      out.push(penuh(l, { x, z, face: Math.atan2(s.at[0] - x, s.at[2] - z) }, PERMAIDANI))
      continue
    }
    const m = p.markers[l.tanda ?? 'visit'] ?? p.markers.visit ?? p.markers.entrance ?? [p.at[0], 0, p.at[1]]
    const [mx, mz] = [m[0] + (l.geser?.[0] ?? 0), m[2] + (l.geser?.[1] ?? 0)]
    const bilik = here.room(mx, mz)
    const bebas = (x: number, z: number) => standsFree(x, z, 0.62) && here.room(x, z) === bilik && land.toWater(x, z) > 1.2 && !out.some((q) => Math.hypot(q.x - x, q.z - z) < 2.4)
    let at = { x: mx, z: mz }
    cari: for (let r = 0; r < 12; r += 0.6)
      for (let k = 0; k < (r ? 16 : 1); k++) {
        const q = { x: mx + Math.cos(k * 0.3927) * r, z: mz + Math.sin(k * 0.3927) * r }
        if (!bebas(q.x, q.z)) continue
        at = q
        break cari
      }
    // Turned to where people come from: the marker, when it is a step or more away.
    const face = l.face ?? (Math.hypot(m[0] - at.x, m[2] - at.z) > 0.8 ? Math.atan2(m[0] - at.x, m[2] - at.z) : 0)
    out.push(penuh(l, { ...at, face }))
  }
  return out
}

const tersimpan = new WeakMap<City, Penduduk[]>()
let diMadinah: Penduduk[] | null = null
/** Who belongs to the journey in a place, and where they are. The same answer every time. */
export function penduduk(city: City | null): Penduduk[] {
  if (!city) return (diMadinah ??= MADINAH.map(({ x, z, face, ...l }) => penuh(l, { x, z, face })))
  let list = tersimpan.get(city)
  if (!list) tersimpan.set(city, (list = diKota(city)))
  return list
}

/** Those drawn now, by id. */
export const ORANG = new Map<string, Person>()
/** The same people for the crowd that draws them (madinah/Ramai.tsx). */
export function orangMisi(city: City | null): Person[] {
  ORANG.clear()
  return penduduk(city).map((o, i) => {
    const p = person(o.model, o.x, o.z, o.face, o.clip, 700 + i, true)
    p.tones = o.tones
    p.bare = o.model !== 'sulaiman'
    if (o.duduk) {
      p.seat = 'cushion'
      p.pos.y = groundHeight(o.x, o.z) + o.alas
      p.circle.r = 0.3
    }
    ORANG.set(o.id, p)
    return p
  })
}

/** Turns to whoever comes near, and back again; talks while spoken to. */
export function layan(o: Penduduk, dt: number, pemain: { x: number; z: number }, bercakap: boolean) {
  const p = ORANG.get(o.id)
  if (!p) return
  if (o.duduk) return play(p, bercakap ? 'Chat' : 'Rest')
  play(p, bercakap ? 'Talk' : 'Idle')
  const d = Math.hypot(pemain.x - o.x, pemain.z - o.z)
  const mahu = bercakap || d < 3 ? Math.atan2(pemain.x - o.x, pemain.z - o.z) : o.face
  const beza = Math.atan2(Math.sin(mahu - p.heading), Math.cos(mahu - p.heading))
  p.heading += Math.sign(beza) * Math.min(Math.abs(beza), Math.max(0.2, Math.abs(beza)) * 3.2 * dt)
}

/** Which roof a point is under, so nobody is spoken to through a wall. */
export function bumbung(city: City | null, x: number, z: number) {
  if (city) return city.here.room(x, z) ? 'bilik' : city.here.mosque(x, z) ? 'masjid' : ''
  const L = HOUSE_OF_LEARNING
  if (x > L.minX && x < L.maxX && z > L.minZ && z < L.maxZ) return 'ilmu'
  return insideHouse(x, z) ? 'rumah' : insideMosque(x, z) ? 'masjid' : ''
}

/** What is solid of the furniture: half width, half depth, height. */
const PEJAL: Record<string, [number, number, number]> = {
  meja_tulis: [0.6, 0.3, 0.42],
  bangku: [0.34, 0.29, 0.42],
  rak: [0.44, 0.14, 0.64],
  tempat_baca: [0.2, 0.18, 1.05],
}
export interface Pejal {
  x: number
  z: number
  hx: number
  hz: number
  turn: number
  tinggi: number
}
export const pejalDari = (list: Perabot[]): Pejal[] => list.flatMap((p) => (PEJAL[p.m] && p.y < 0.2 ? [{ x: p.x, z: p.z, hx: PEJAL[p.m][0], hz: PEJAL[p.m][1], turn: p.turn, tinggi: PEJAL[p.m][2] + p.y }] : []))
