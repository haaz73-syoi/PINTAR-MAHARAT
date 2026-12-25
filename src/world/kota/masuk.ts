import '../madinah/tambat'
import { BARQ, putHerd, tied, type Animal, type Post } from '../madinah/mounts'
import { playerHeading, playerLevel, playerPosition, teleport } from '../madinah/playerState'
import { SPAWN } from '../madinah/layout'
import { Fizik } from './fizik'
import { cityRoads, roadDistance, type Road } from './jalan'
import { kini, type Here } from './kini'
import { fetchKota, numberOf, type KotaData, type KotaId, type KotaPlace, type KotaZone, type PlaceId } from './kota'
import { buildLand, type Land } from './medan'
import { soundsOf } from './suara'

/*
 * Coming to a city and leaving it. From here on the game's shared questions (what is the ground here,
 * what is solid, whose animals are these) are answered by the city (kini.ts), until the traveller is
 * back in Madinah. Only one place is kept at a time.
 */
export interface City {
  id: KotaId
  data: KotaData
  land: Land
  fizik: Fizik
  roads: Road[]
  here: Here
  /** Where the caravans set out: here one chooses the next city. */
  gate: { x: number; z: number }
  /** Under a building's floor (well inside its walls), where no road is drawn. */
  under: (x: number, z: number) => boolean
}

/** Where a traveller turns on arriving: towards the town. */
const FACING: Record<KotaId, number> = { kufah: Math.PI * 0.75, makkah: Math.PI * 0.5, basrah: Math.PI * 0.75, damsyik: Math.PI * 0.25, fustat: Math.PI * 0.5, baghdad: Math.PI * 0.75 }

/** (The pack starts Damascus right before a porch: from the road there is room for the camera, and the village is seen.) */
const START: Partial<Record<KotaId, [number, number]>> = { damsyik: [-67, -37] }

/** Which of the mosques' sides are covered: the hall, and the arcades round the court. */
function underMosqueRoof(m: KotaData['mosques'][number], x: number, z: number) {
  const dx = x - m.at[0]
  const dz = z - m.at[1]
  if (Math.abs(dx) > m.w / 2 || Math.abs(dz) > m.d / 2) return false
  return dz > m.d / 2 - m.hall || dz < -m.d / 2 + m.lane || Math.abs(dx) > m.w / 2 - m.lane
}

/** Inside a turned rectangle (w along its own x, d along its own z), grown by `pad`. */
function inRect(r: { at: [number, number]; turn: number; w: number; d: number }, x: number, z: number, pad = 0) {
  const dx = x - r.at[0]
  const dz = z - r.at[1]
  const c = Math.cos(r.turn)
  const s = Math.sin(r.turn)
  return Math.abs(dx * c - dz * s) < r.w / 2 + pad && Math.abs(dx * s + dz * c) < r.d / 2 + pad
}

const place = (data: KotaData, n: string) => data.places.find((p) => p.id.startsWith(n)) as KotaPlace

function build(data: KotaData): City {
  const land = buildLand(data)
  const fizik = new Fizik(data)
  const roads = cityRoads(data, land.toWater)
  const toRoad = roadDistance(roads)
  const inMosque = (x: number, z: number) => data.mosques.some((m) => Math.abs(x - m.at[0]) < m.w / 2 && Math.abs(z - m.at[1]) < m.d / 2)
  const inRoom = (x: number, z: number) => data.rooms.some((r) => inRect(r, x, z))
  /** Where lessons are held: as still as a mosque. */
  const lessons = data.rooms.filter((r) => /Kelas|Halaqah/.test(r.zone))
  const calm = data.places.flatMap((p) => (p.quiet ? [{ x: p.quiet.center[0] + p.at[0], z: p.quiet.center[2] + p.at[1], hx: p.quiet.size[0] / 2, hz: p.quiet.size[2] / 2 }] : []))
  // The smallest place first, so a fountain in a court has its own name.
  const named = data.places
    .filter((p) => !p.id.startsWith('00-Kawasan'))
    .map((p) => ({ zone: `${data.id}.${numberOf(p.id)}` as KotaZone, foot: p.foot, area: (p.foot[2] - p.foot[0]) * (p.foot[3] - p.foot[1]) }))
    .sort((a, b) => a.area - b.area)
  const stop = place(data, '00-Persinggahan')
  const gate = { x: stop.markers.supply[0], z: stop.markers.supply[2] }

  const start = START[data.id] ?? data.spawn
  const here: Here = {
    id: data.id,
    spawn: { x: start[0], z: start[1], heading: FACING[data.id] },
    ground: (x, z, feet) => {
      const floor = fizik.floor(x, z, feet)
      const earth = land.at(x, z)
      return floor === null || earth > floor ? earth : floor
    },
    sand: (x, z) => fizik.floor(x, z) === null,
    slope: (x, z) => !land.flat(x, z),
    mosque: inMosque,
    quiet: (x, z) => calm.some((q) => Math.abs(x - q.x) < q.hx && Math.abs(z - q.z) < q.hz) || lessons.some((r) => inRect(r, x, z)),
    roofed: (x, z) => inRoom(x, z) || data.mosques.some((m) => underMosqueRoof(m, x, z)) || data.awnings.some((a) => inRect(a, x, z, 0.9)),
    room: inRoom,
    indoors: (x, z) => inMosque(x, z) || inRoom(x, z) || fizik.onFloor(x, z, 'dock'),
    zone: (x, z) => named.find(({ foot: f }) => x > f[0] && x < f[2] && z > f[1] && z < f[3])?.zone ?? null,
    collide: (p, r) => fizik.collide(p, r),
    keep: land.keep,
    ray: (o, d, max) => fizik.ray(o, d, max),
    built: (x, z, r) => fizik.built(x, z, r),
    toRoad,
    swept: (x, z) => fizik.floor(x, z) !== null || land.toWater(x, z) < 0.8 || inMosque(x, z) || inRoom(x, z),
    green: land.green,
    sounds: soundsOf(data, land),
  }
  const under = (x: number, z: number) => data.mosques.some((m) => Math.abs(x - m.at[0]) < m.w / 2 - 0.5 && Math.abs(z - m.at[1]) < m.d / 2 - 0.5) || data.rooms.some((r) => inRect(r, x, z, -0.3))
  return { id: data.id, data, land, fizik, roads, here, gate, under }
}

/** The animals of a city: some to ride by the traveller's stop, laden camels resting, and a post at every place. */
function herdOf(city: City): { herd: Animal[]; posts: Post[] } {
  const { data, fizik, here } = city
  const posts: Post[] = []
  const tents = data.boxes.filter((b) => b[9] === 'tent')
  const stalls = data.stalls.map((s) => s.at)
  // Never in the way: off the streets, not under an awning or in a tent, dry-shod.
  const free = (x: number, z: number, r: number) => !fizik.built(x, z, r) && !tents.some((b) => Math.hypot(x - b[1], z - b[3]) < 4.2) && !stalls.some((s) => Math.hypot(x - s[0], z - s[2]) < 9) && !here.roofed(x, z) && !here.indoors(x, z) && !here.quiet(x, z) && here.sand(x, z) && city.land.toWater(x, z) > r + 1
  /** The nearest free ground to a wished place, with room for an animal on the side it will stand. */
  const post = (x: number, z: number, side: number): Post | null => {
    for (let r = 0; r <= 12; r += 0.8)
      for (let k = 0; k < (r ? 14 : 1); k++) {
        const px = x + Math.cos(k * 0.4488) * r
        const pz = z + Math.sin(k * 0.4488) * r
        if (here.toRoad(px, pz) < 0.4 || !free(px, pz, 0.5) || posts.some((p) => Math.hypot(p.x - px, p.z - pz) < 3.4)) continue
        const [bx, bz] = [px + Math.sin(side) * 2.3, pz + Math.cos(side) * 2.3]
        if (!free(bx, bz, 1.3) || !free(bx + Math.sin(side) * 1.4, bz + Math.cos(side) * 1.4, 0.9)) continue
        const p = { x: px, z: pz }
        posts.push(p)
        fizik.addRound(px, pz, 0.18, 1.5)
        return p
      }
    return null
  }
  const herd: Animal[] = []
  const add = (id: string, kind: 'unta' | 'kuda', p: Post | null, side: number, more = {}) => p && herd.push(tied(id, kind, p, side, more))

  const { x: sx, z: sz, heading: turn } = here.spawn
  // Beside the one who arrives: a camel on one hand, a horse on the other.
  const beside = (a: number, d: number): [number, number] => [sx + Math.sin(turn + a) * d, sz + Math.cos(turn + a) * d]
  add('unta-tunggang', 'unta', post(...beside(1.1, 5.5), turn + 1.4), turn + 1.4)
  add('kuda-tunggang', 'kuda', post(...beside(-1.1, 5.5), turn - 1.4), turn - 1.4)
  // The caravan's own, by the traveller's stop.
  const stable = place(data, '00-Persinggahan').markers.stable
  add('kuda-barq', 'kuda', post(stable[0] - 3, stable[2] + 5, 0.3), 0.3, { model: BARQ })
  add('unta-muatan-1', 'unta', post(stable[0] + 2.5, stable[2] + 6, -0.2), -0.2, { load: true })
  add('unta-muatan-2', 'unta', post(stable[0] + 7, stable[2] + 5, 0.9), 0.9, { load: true, lies: true })
  // One gets off anywhere: a post at each place's way in.
  for (const p of data.places) {
    if (p.id.startsWith('00-')) continue
    const m = p.markers.entrance ?? p.markers.visit ?? [p.at[0], 0, p.foot[3] + 2]
    post(m[0] + 4.5, m[2] + (m === p.markers.entrance ? 0 : 3), 0)
  }
  return { herd, posts }
}

/** Fetches a city's plan and moves the game there. The world drawn before must be gone. */
export async function enter(to: PlaceId): Promise<City | null> {
  if (to === 'madinah') {
    kini.kota = null
    putHerd(null)
    playerPosition.set(SPAWN.x, 0, SPAWN.z)
    playerHeading.value = SPAWN.heading
    playerLevel.value = 0
    return null
  }
  const city = build(await fetchKota(to))
  kini.kota = city.here
  // (Bab 1 may have asked for the rented room in Madinah.)
  teleport.to = null
  putHerd(herdOf(city))
  const { x, z, heading } = city.here.spawn
  playerPosition.set(x, city.here.ground(x, z), z)
  playerHeading.value = heading
  playerLevel.value = 0
  return city
}
