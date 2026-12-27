import { useSettings } from '../../app/settings'
import { calling } from '../../audio/azan'
import { hum, play, tidyLoops, type SoundId } from '../../audio/world'
import type { Door } from './doors'
import { BASIN, CHANNELS, GARDEN } from './kebun'
import { TENTS, insideTent, tentFloor } from './khemah'
import { HOUSE_OF_LEARNING, LAYOUT, groundHeight, insideHouse, insideMosque, onSand } from './layout'
import { HERD, ride, type Animal } from './mounts'
import { kini, type Surroundings } from '../kota/kini'
import { input } from './input'
import { playerGait, playerLevel, playerPosition } from './playerState'
import { MARKET as SHOPS, MINDED } from './ramai'
import { useShoes } from './shoes'
import { TROUGH } from './bab1/places'
import { V2_SITES, v2Mosque, v2Quiet } from './tapakV2'
import type { Phase } from './worldStore'

/*
 * What is heard where. The traveller's own steps by what lies underfoot, hooves in time with the
 * animals' legs, doors, the wind over open ground, birds by day and crickets by night, leaves and
 * running water in the garden, the hearths of the camp, and the murmur of the market.
 *
 * In every mosque, in Jannatul Baqi' and in the house of learning the town falls away: no market, no
 * animals, only a trace of the wind and birds (owner, 25 Dec 2026). The sellers' calls in the market are
 * blurred until no word is left, and nothing here is ever a call to prayer or a recitation.
 */

/** A mosque, Baqi' or the House of Learning: only a trace of the world is heard there. */
function calmPlace(x: number, z: number) {
  if (kini.kota) return kini.kota.mosque(x, z) || kini.kota.quiet(x, z)
  const L = HOUSE_OF_LEARNING
  return insideMosque(x, z) || v2Mosque(x, z) || v2Quiet(x, z) || (x > L.minX && x < L.maxX && z > L.minZ && z < L.maxZ)
}

/** 1 up to `full` metres away, falling to nothing at `gone`. */
const nearness = (d: number, full: number, gone: number) => {
  const t = Math.max(0, Math.min(1, (gone - d) / (gone - full)))
  return t * t
}

/** Which side something is on, as the camera looks; close by it is in the middle. */
function side(x: number, z: number) {
  const dx = x - playerPosition.x
  const dz = z - playerPosition.z
  const d = Math.hypot(dx, dz)
  return d < 0.5 ? 0 : ((dx * Math.cos(input.yaw) - dz * Math.sin(input.yaw)) / d) * Math.min(0.8, d / 8)
}

/** 0 in the open … 1 in a calm place, eased. */
let calm = 0

/** A short sound at a place in the world; whether it was near enough to be heard. */
function at(id: SoundId, x: number, z: number, gain: number, full: number, gone: number, group: 'nature' | 'effects' | 'npc' = 'effects', rate = 1) {
  const n = nearness(Math.hypot(x - playerPosition.x, z - playerPosition.z), full, gone)
  return n > 0 && play(id, { group, gain: gain * n * (1 - 0.8 * calm), pan: side(x, z), rate })
}

/* ------------------------------------------------------------------ underfoot */

/** On paving, in a hall, on a rug or on sand. */
function underfoot(x: number, z: number): 'pasir' | 'batu' | 'karpet' {
  if (playerLevel.value || insideHouse(x, z) || insideMosque(x, z) || v2Mosque(x, z) || tentFloor(x, z) > 0) return 'karpet'
  if (onSand(x, z)) return 'pasir'
  return 'batu'
}

let foot = 0
function steps() {
  const now = playerGait.phase < 0.5 ? 0 : 1
  if (now === foot) return
  foot = now
  const v = playerGait.speed
  if (v < 0.4 || !useSettings.getState().now.steps) return
  const run = Math.min(1, Math.max(0, (v - 2.4) / 3))
  const on = underfoot(playerPosition.x, playerPosition.z)
  // Barefoot is softer still.
  const bare = useShoes.getState().storedIn !== null ? 0.7 : 1
  const gain = (on === 'karpet' ? 0.46 : 0.4) * (0.75 + 0.25 * Math.min(1, v / 2)) * bare * (1 + run * 0.1)
  play(on === 'pasir' && run > 0.4 ? 'pasir-lari' : on, { group: 'effects', gain, rate: 1 + run * 0.06, pan: now ? 0.06 : -0.06 })
}

/* ------------------------------------------------------------------ animals */

/** When each foot lands, in parts of a stride (tools/blender/gerak/kuda.py: pijak; tools/haiwan/langkah-unta.mjs). */
const BEATS = { kuda: { walk: [0, 0.24, 0.5, 0.74], run: [0, 0.11, 0.33, 0.47] }, unta: { walk: [0, 0.5], run: [0, 0.5] } }

interface Voice {
  phase: number
  /** Seconds until it next makes itself heard. */
  next: number
  rearing: boolean
  kneel: number
}
const voices = new Map<Animal, Voice>()
const between = (a: number, b: number) => a + Math.random() * (b - a)

function animals(dt: number) {
  const on = useSettings.getState().now.animals
  for (const a of HERD) {
    let v = voices.get(a)
    if (!v) voices.set(a, (v = { phase: a.phase, next: between(6, 30), rearing: false, kneel: a.kneelTarget }))
    const was = v.phase
    v.phase = a.phase
    if (!on) continue
    const { x, z } = a.pos
    if (Math.abs(x - playerPosition.x) > 60 || Math.abs(z - playerPosition.z) > 60) continue
    const horse = a.kind === 'kuda'
    if (a.speed > 0.3 && was !== a.phase) {
      const gallop = a.speed > (horse ? 5 : 4)
      for (const b of BEATS[a.kind][gallop ? 'run' : 'walk']) {
        if (!(was < a.phase ? was < b && b <= a.phase : b > was || b <= a.phase)) continue
        const hard = !onSand(x, z)
        const strong = Math.min(0.8, 0.45 + a.speed / 20)
        if (horse) at('tapak-kuda', x, z, (hard ? 0.5 : 0.4) * strong, 5, 45, 'effects', hard ? 1.04 : 0.84)
        else at('tapak-unta', x, z, 0.5 * strong, 4, 26)
      }
    }
    // The horse calls out as it rears under its rider; the camel grumbles at having to kneel, and to rise.
    if (a.rear >= 0 !== v.rearing) {
      v.rearing = a.rear >= 0
      if (v.rearing) at('ringkik', x, z, 0.34, 6, 60)
    }
    if (a.kneelTarget !== v.kneel) {
      v.kneel = a.kneelTarget
      if (!horse && Math.random() < 0.8) at('unta', x, z, 0.3, 5, 40)
    }
    v.next -= dt
    if (v.next < 0) {
      v.next = horse ? between(16, 42) : between(28, 70)
      if (!v.rearing) at(horse ? 'dengus-kuda' : 'unta', x, z, horse ? 0.3 : 0.2, 4, 30)
    }
  }
}

/* ------------------------------------------------------------------ doors and work */

export function doorSound(d: Door, does: 'opens' | 'shuts') {
  const gate = d.style === 'bab'
  if (d.level !== playerLevel.value) return
  const { x, z } = d.centre
  if (does === 'opens') at(gate ? 'gerbang-buka' : 'pintu-buka', x, z, gate ? 0.74 : 0.4, 3, 26)
  else at(gate ? 'gerbang-tutup' : 'pintu-tutup', x, z, gate ? 0.7 : 0.38, 3, 30)
}

/** Work with the hands: water drawn and poured, money given or taken. */
export function workSound(what: 'ceduk' | 'tuang' | 'duit') {
  play(what, { group: 'effects', gain: what === 'duit' ? 0.28 : 0.34 })
}

/* ------------------------------------------------------------------ all around */

const toRect = (x: number, z: number, cx: number, cz: number, hx: number, hz: number) => Math.hypot(Math.max(0, Math.abs(x - cx) - hx), Math.max(0, Math.abs(z - cz) - hz))

/** The nearest running water: channels and basin of the garden, the horses' trough. */
function water(x: number, z: number): [number, number, number] {
  let best: [number, number, number] = [Math.hypot(x - BASIN.x, z - BASIN.z), BASIN.x, BASIN.z]
  if (Math.abs(x - GARDEN.x0) < 120) {
    for (const { a, b } of CHANNELS) {
      const px = Math.max(Math.min(a[0], b[0]), Math.min(Math.max(a[0], b[0]), x))
      const pz = Math.max(Math.min(a[1], b[1]), Math.min(Math.max(a[1], b[1]), z))
      const d = Math.hypot(x - px, z - pz) + 1.5
      if (d < best[0]) best = [d, px, pz]
    }
  }
  const t = Math.hypot(x - TROUGH.x, z - TROUGH.z) + 3
  return t < best[0] ? [t, TROUGH.x, TROUGH.z] : best
}

/** What there is to hear in Madinah (each city of the pack brings its own: kota/suara.ts). */
const MADINAH: Surroundings = {
  // The market lane, where people stand at the shops.
  markets: [{ x: 0, z: 97, hx: 7, hz: 9 }],
  counters: SHOPS.filter((s) => Math.abs(s.x) > 5).map((s): [number, number] => [s.x, s.z]),
  water,
  doves: [[LAYOUT.zones.masjid.x, LAYOUT.zones.masjid.z], ...V2_SITES.filter((s) => !s.shared && !s.grid && !s.quiet).map((s): [number, number] => [s.x, s.z])],
  hearths: TENTS.map((t) => t.fire),
  minded: MINDED,
  grove: (x, z) => nearness(toRect(x, z, (GARDEN.x0 + GARDEN.x1) / 2, 0, (GARDEN.x1 - GARDEN.x0) / 2 - 8, GARDEN.z1 - 8), 0, 42),
  goats: { x: 0, z: LAYOUT.zones.karavan.z },
}

const wait = { bird: 4, dove: 8, goat: 30, seller: 3 }
let since = 0

function around(dt: number, phase: Phase) {
  const { x, z } = playerPosition
  const place = kini.kota?.sounds ?? MADINAH
  const s = useSettings.getState().now
  const quiet = calmPlace(x, z)
  calm += ((quiet ? 1 : 0) - calm) * (1 - Math.exp(-dt * 1.6))
  const roof = quiet ? 0.45 : insideHouse(x, z) ? 0.3 : insideTent(x, z) ? 0.7 : 1
  const day = phase === 'day'
  const open = 1 - 0.72 * calm

  // Higher and further out there is more wind.
  const high = Math.min(0.5, Math.max(0, groundHeight(x, z)) / 24)
  hum('angin', 'nature', (day ? 0.34 : 0.4) * (1 + high) * roof * open)
  const grove = place.grove(x, z)
  hum('daun', 'nature', 0.28 * grove)
  hum('cengkerik', 'nature', (phase === 'night' ? 0.5 : phase === 'dusk' ? 0.16 : 0) * (0.55 + 0.45 * grove) * roof * open)
  const [wd, wx, wz] = place.water(x, z)
  hum('air', 'nature', 0.48 * nearness(wd, 1.5, 15) * open, side(wx, wz))
  let fire: [number, number] | null = null
  let fd = 14
  // By day only the fires somebody minds; in the evening all burn.
  for (const f of day ? place.minded : place.hearths) {
    const d = Math.hypot(x - f[0], z - f[1])
    if (d < fd) {
      fd = d
      fire = f
    }
  }
  hum('api', 'nature', fire ? 0.7 * nearness(fd, 1.5, 14) : 0, fire ? side(fire[0], fire[1]) : 0)
  let md = 99
  let market = place.markets[0]
  for (const m of place.markets) {
    const d = toRect(x, z, m.x, m.z, m.hx, m.hz)
    if (d < md) [md, market] = [d, m]
  }
  hum('pasar', 'npc', (day ? 0.32 : phase === 'dusk' ? 0.28 : 0.12) * nearness(md, 2, 46) * (insideHouse(x, z) ? 0.35 : 1) * (1 - calm) * (calling() ? 0.2 : 1), market ? side(market.x, market.z) * Math.min(1, md / 10) : 0)
  // By day the sellers call out now and then, one here, one there, and are still during the prayer call.
  wait.seller -= dt
  if (wait.seller < 0 && place.counters.length) {
    const [sx, sz] = place.counters[Math.floor(Math.random() * place.counters.length)]
    const heard = day && !calling() && at('jual', sx, sz, between(0.85, 1.25) * (insideHouse(x, z) ? 0.3 : 1), 3, 46, 'npc', between(0.94, 1.04))
    wait.seller = heard ? between(5, 11) : 1.5
  }
  tidyLoops(dt)

  if (!s.natureSound) return
  // Birds call now and then from one side or the other, often in the garden, seldom in the desert.
  const birds = day ? 0.35 + 0.65 * grove : phase === 'dusk' ? 0.2 + 0.4 * grove : 0
  wait.bird -= dt
  if (wait.bird < 0) {
    wait.bird = between(3, 10) / Math.max(0.2, birds)
    if (birds) play('burung', { group: 'nature', gain: between(0.05, 0.16) * (0.5 + 0.5 * grove) * roof * open, pan: between(-0.8, 0.8), rate: between(0.92, 1.06) })
  }
  wait.dove -= dt
  if (wait.dove < 0) {
    wait.dove = between(7, 18)
    const d = Math.min(99, ...place.doves.map(([dx, dz]) => Math.hypot(x - dx, z - dz)))
    if (phase !== 'night') play('merpati', { group: 'nature', gain: between(0.12, 0.24) * nearness(d, 30, 90), pan: between(-0.7, 0.7) })
  }
  // A goat somewhere beyond the tents. (There is none to be seen yet: it stays far off.)
  wait.goat -= dt
  if (wait.goat < 0) {
    wait.goat = between(35, 90)
    const d = place.goats ? Math.hypot(x - place.goats.x, z - place.goats.z) : 999
    if (s.animals && phase !== 'night') play('kambing', { group: 'effects', gain: between(0.03, 0.07) * nearness(d, 30, 110) * (1 - calm), pan: between(-0.9, 0.9), rate: between(0.94, 1.04) })
  }
}

/** Called every frame, after the traveller and the animals have moved. */
export function worldSounds(dt: number, phase: Phase) {
  if (ride.phase === 'none' || ride.phase === 'approach') steps()
  animals(dt)
  since += dt
  if (since > 0.2) {
    around(since, phase)
    since = 0
  }
}
