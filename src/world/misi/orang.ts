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
  // By the road round the Prophet's Mosque: tells newcomers about it (H01 to H05), and has no part in the missions.
  { id: 'MD7', x: -20.4, z: 29.6, face: 0.3, model: 'sulaiman', tones: { robe: '#5f7064', cloth: '#ece2ca' }, sudut: 'tiada' },
  { id: 'T_MD', x: -46.95, z: 16.3, face: -HALF, model: 'nabil', tones: GURU_JUBAH, sudut: 'guru' },
]

const KOTA: Record<KotaId, DiKota[]> = {
  kufah: [
    { id: 'KF1', di: '01', tanda: 'books', model: 'sulaiman', tones: { robe: '#6f5a3e', cloth: '#d6c7a6' }, sudut: 'rak' },
    { id: 'KF2', di: '02', tanda: 'books', face: Math.PI, model: 'nabil', tones: { robe: '#4f5f58', cloth: '#e0d6bf' }, sudut: 'rak' },
    { id: 'KF3', di: '04', model: 'imran', tones: { robe: '#80603c', cloth: '#b9a27a', skin: 0.9 } },
    { id: 'KF4', di: '03', model: 'nabil', tones: { robe: '#5a4a5c', cloth: '#cdbd9b' }, sudut: 'rak' },
    { id: 'KF5', di: '08', tanda: 'books', model: 'imran', tones: { robe: '#3f5a66', cloth: '#e4dac4' }, sudut: 'rak' },
    { id: 'KF6', di: '07', model: 'sulaiman', tones: { robe: '#8a6a48', cloth: '#8a4f3a', skin: 0.92 } },
    { id: 'T_KF', di: '08', halaqah: true, model: 'nabil', tones: GURU_JUBAH, sudut: 'meja' },
  ],
  makkah: [
    { id: 'MK1', di: '01', model: 'imran', tones: { robe: '#4d6472', cloth: '#d9ccb0', skin: 0.88 } },
    { id: 'MK2', di: '06', model: 'sulaiman', tones: { robe: '#8b7a5c', cloth: '#e6dcc4' } },
    // The circle of women: its assistant and its teacher are women.
    { id: 'MK3', di: '07', tanda: 'books', model: 'purdah', sudut: 'rak' },
    { id: 'MK4', di: '08', model: 'nabil', tones: { robe: '#5d6350', cloth: '#cbbd9d' }, sudut: 'rak' },
    { id: 'MK5', di: '06', geser: [4.2, 1.5], model: 'imran', tones: { robe: '#73503f', cloth: '#d2c39f' } },
    { id: 'T_MK', di: '07', halaqah: true, model: 'gading', sudut: 'meja' },
  ],
  basrah: [
    { id: 'BS1', di: '01', model: 'imran', tones: { robe: '#4c6a6c', cloth: '#bfae88', skin: 0.86 } },
    { id: 'BS2', di: '02', model: 'nabil', tones: { robe: '#7b5a38', cloth: '#dccfae' }, sudut: 'rak' },
    { id: 'BS3', di: '03', model: 'sulaiman', tones: { robe: '#5b6d5a', cloth: '#a4543c', skin: 0.88 } },
    { id: 'BS4', di: '05', tanda: 'books', face: Math.PI, model: 'sulaiman', tones: { robe: '#4b5568', cloth: '#e0d6bf' }, sudut: 'rak' },
    { id: 'BS5', di: '06', model: 'imran', tones: { robe: '#77493c', cloth: '#d2c39f' }, sudut: 'rak' },
    { id: 'BS6', di: '04', tanda: 'books', face: Math.PI, model: 'nabil', tones: { robe: '#66583f', cloth: '#ddd0b0' }, sudut: 'rak' },
    { id: 'T_BS', di: '04', tanda: 'prayer', face: Math.PI, model: 'sulaiman', tones: GURU_JUBAH, sudut: 'guru' },
  ],
  damsyik: [
    { id: 'DS1', di: '01', model: 'nabil', tones: { robe: '#5f6b4d', cloth: '#dccfae' }, sudut: 'rak' },
    { id: 'DS2', di: '02', model: 'imran', tones: { robe: '#7c6747', cloth: '#e4dac4' } },
    { id: 'DS3', di: '03', model: 'sulaiman', tones: { robe: '#54596b', cloth: '#b0673f' } },
    { id: 'DS4', di: '04', tanda: 'books', face: Math.PI, model: 'nabil', tones: { robe: '#3f5560', cloth: '#e6dcc4' }, sudut: 'rak' },
    { id: 'DS5', di: '05', model: 'imran', tones: { robe: '#6f4a40', cloth: '#cbbd9d', skin: 0.92 } },
    { id: 'T_DS', di: '04', tanda: 'prayer', face: Math.PI, model: 'imran', tones: GURU_JUBAH, sudut: 'guru' },
  ],
  fustat: [
    { id: 'FS1', di: '01', model: 'imran', tones: { robe: '#466072', cloth: '#d6c7a6', skin: 0.84 } },
    { id: 'FS2', di: '03', model: 'sulaiman', tones: { robe: '#86664a', cloth: '#dfd3b6', skin: 0.9 } },
    { id: 'FS3', di: '05', tanda: 'books', model: 'nabil', tones: { robe: '#5b5f4a', cloth: '#d9ccb0' }, sudut: 'rak' },
    { id: 'FS4', di: '02', tanda: 'books', model: 'imran', tones: { robe: '#7a5138', cloth: '#cdbd9b', skin: 0.9 }, sudut: 'rak' },
    { id: 'FS5', di: '04', tanda: 'books', face: Math.PI, model: 'sulaiman', tones: { robe: '#4a5a52', cloth: '#e0d6bf' }, sudut: 'rak' },
    { id: 'T_FS', di: '04', tanda: 'prayer', face: Math.PI, model: 'nabil', tones: GURU_JUBAH, sudut: 'guru' },
  ],
  baghdad: [
    { id: 'BG1', di: '01', tanda: 'books', model: 'imran', tones: { robe: '#5c4a3a', cloth: '#d9ccb0' }, sudut: 'rak' },
    { id: 'BG2', di: '02', tanda: 'books', model: 'nabil', tones: { robe: '#475a64', cloth: '#e4dac4' }, sudut: 'rak' },
    { id: 'BG4', di: '04', model: 'sulaiman', tones: { robe: '#7d5c40', cloth: '#a4543c', skin: 0.92 } },
    { id: 'BG5', di: '03', model: 'nabil', tones: { robe: '#5e4f62', cloth: '#d2c39f' }, sudut: 'rak' },
    { id: 'T_BG', di: '02', halaqah: true, model: 'sulaiman', tones: GURU_JUBAH, sudut: 'meja' },
  ],
}

/** Everyone who speaks in the missions, in their colours (tools/pentas/potret-orang.ts). */
export const SEMUA: Letakan[] = [...MADINAH, ...Object.values(KOTA).flat()]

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
    // Turned to where people come from: the marker, when it is a step or more away; or, where that is taken
    // up by a book case, to the middle of the place; or whichever way there is room for somebody to stand.
    const tengah = p.markers.visit ?? m
    const lapang = (x: number, z: number, f: number) => [1.2, 1.7].every((d) => standsFree(x + Math.sin(f) * d, z + Math.cos(f) * d, 0.42))
    const hadap = (x: number, z: number) => {
      if (l.face !== undefined) return l.face
      const ke = Math.atan2(tengah[0] - x, tengah[2] - z)
      const arah = [Math.hypot(m[0] - x, m[2] - z) > 0.8 ? Math.atan2(m[0] - x, m[2] - z) : 0, ke]
      for (let i = 1; i <= 8; i++) arah.push(ke + i * 0.3927, ke - i * 0.3927)
      return arah.find((f) => lapang(x, z, f))
    }
    let at = { x: mx, z: mz }
    let face = l.face ?? 0
    cari: for (let r = 0; r < 12; r += 0.6)
      for (let k = 0; k < (r ? 16 : 1); k++) {
        const q = { x: mx + Math.cos(k * 0.3927) * r, z: mz + Math.sin(k * 0.3927) * r }
        const f = bebas(q.x, q.z) ? hadap(q.x, q.z) : undefined
        if (f === undefined) continue
        at = q
        face = f
        break cari
      }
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
