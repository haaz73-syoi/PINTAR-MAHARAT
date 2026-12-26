import { orangMisi, penduduk } from '../misi/orang'
import { rehal } from '../misi/tempat'
import { person, standsFree, type Chat, type CrowdPlan, type Line, type ModelId, type Person } from '../madinah/ramai'
import type { City } from './masuk'
import { haramPeople, moveRound } from './tawaf'

/*
 * The people of a city (drawn and moved by madinah/Ramai.tsx, as in Madinah). Nobody here is placed by
 * hand: sellers stand behind the pack's counters, students sit on its cushions, talk stands at the places'
 * doors and walkers follow its streets. No names and no speech: they are the life of the town.
 */
const MEN: ModelId[] = ['sulaiman', 'imran', 'nabil']
const WOMEN: ModelId[] = ['gading', 'hitam', 'purdah']
/** Those with a seated shape (Ramai.tsx). */
const WOMEN_SEATED: ModelId[] = ['gading', 'purdah']
/** The top of the rugs in rings and tents, where feet rest (tools/kota/bina.py: cushions 40 cm above it). */
const RUG = 0.1

type Spot = { x: number; z: number }

export function cityCrowd(city: City): CrowdPlan {
  const { data, here, land } = city
  const taken: Spot[] = [{ x: here.spawn.x, z: here.spawn.z }, ...penduduk(city), ...rehal(city).map((r) => r.perabot)]
  /** Free ground near a wished place: out of rooms, tents and water, off the streets unless told, away from others. */
  const near = (x: number, z: number, room: number, street = false): Spot | null => {
    for (let r = 0; r < 14; r += 1.1)
      for (let k = 0; k < (r ? 11 : 1); k++) {
        const p = { x: x + Math.cos(k * 0.5712 + x) * r, z: z + Math.sin(k * 0.5712 + x) * r }
        if (here.roofed(p.x, p.z) || here.indoors(p.x, p.z) || here.quiet(p.x, p.z) || land.toWater(p.x, p.z) < 1.5) continue
        if (!street && here.toRoad(p.x, p.z) < 0.3) continue
        if (taken.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < room + 2) || !standsFree(p.x, p.z, room)) continue
        taken.push(p)
        return p
      }
    return null
  }

  /* ------------------------------------------------ buying and selling */
  const posts: CrowdPlan['posts'] = []
  data.stalls.forEach((s, i) => {
    const [x, , z] = s.at
    const out: [number, number] = [Math.sin(s.turn), Math.cos(s.turn)]
    posts.push({ x, z, face: s.turn, model: MEN[(i * 2 + 1) % 3], clip: s.kind === 0 || s.kind === 3 ? 'Fold' : i % 2 ? 'Talk' : 'Idle' })
    // In front, one or two who look and ask, at every other counter.
    if (i % 3 === 2) return
    const list = i % 2 ? WOMEN : MEN
    for (const [k, side] of [-0.55, 0.55].entries()) {
      if (k && i % 4 === 0) continue
      const p = { x: x + out[0] * 2.85 + out[1] * side, z: z + out[1] * 2.85 - out[0] * side }
      if (standsFree(p.x, p.z, 0.3)) posts.push({ ...p, face: s.turn + Math.PI + side * 0.3, model: list[(i + k) % 3], clip: k ? 'Talk' : 'Idle' })
    }
  })

  /* ------------------------------------------------ work */
  const work = (match: RegExp, clip: 'Carry' | 'Hoe' | 'Sort', model: ModelId, dx = 0, dz = 0) => {
    const place = data.places.find((p) => match.test(p.id))
    const m = place?.markers.visit ?? place?.markers.supply
    const p = m && near(m[0] + dx, m[2] + dz, 0.8, true)
    if (p) posts.push({ ...p, face: Math.atan2(m[0] - p.x, m[2] - p.z), model, clip, bare: true, holds: clip === 'Hoe' ? 'hoe' : clip === 'Carry' ? 'basket' : undefined })
  }
  work(/Jeti|Tebing/, 'Carry', 'nabil', 0, 5)
  work(/Gudang|Gerai-Minyak|Tembikar/, 'Sort', 'sulaiman', 4, 0)
  work(/Kebun|Zaitun/, 'Hoe', 'imran', 9, 6)
  work(/Kebun/, 'Carry', 'sulaiman', -8, -5)
  work(/Persinggahan/, 'Carry', 'imran', -3, 2)

  /* ------------------------------------------------ sitting */
  const seated = (first: number) => {
    const out: Person[] = []
    let n = first
    const sit = (x: number, z: number, heading: number, model: ModelId, clip: 'Rest' | 'Chat' | 'Sip') => {
      const p = person(model, x, z, heading, clip, n++)
      p.size = 1
      p.seat = 'cushion'
      p.pos.y = RUG
      p.circle.r = 0.3
      if (clip === 'Sip') p.holds = 'cup'
      out.push(p)
      return p
    }
    const talk = (members: Person[]) => {
      if (members.length < 2) return
      const chat: Chat = { members, speaker: 0, left: 5 + (n % 4) }
      for (const p of members) p.chat = chat
    }
    // Rings of students, one place left empty.
    data.seats.forEach((s, k) => {
      const list = /Wanita/.test(s.zone) ? WOMEN_SEATED : MEN
      const [cx, , cz] = s.at
      talk(s.ring.slice(0, -1).map(([x, , z], i) => sit(x, z, Math.atan2(cx - x, cz - z), list[(i + k) % list.length], i ? 'Rest' : 'Chat')))
    })
    // In the tents, two or three on the cushions along the back; one tent is the women's.
    data.awnings
      .filter((a) => a.tent)
      .forEach((t, k) => {
        const list = k === 1 ? WOMEN_SEATED : MEN
        const c = Math.cos(t.turn)
        const s = Math.sin(t.turn)
        const spots = [[-2, -0.7, 0.7], [-0.7, 0.7], [-2, 0.7, 2]][k % 3]
        talk(spots.map((x, i) => sit(t.at[0] + x * c - 1.38 * s, t.at[1] - x * s - 1.38 * c, t.turn + (x > 0 ? -0.25 : 0.25), list[(i + k) % list.length], i === 0 ? 'Chat' : i === 1 && list === MEN ? 'Sip' : 'Rest')))
      })
    return out
  }

  /* ------------------------------------------------ talk by the doors */
  const chats: CrowdPlan['chats'] = []
  const pairs: ModelId[][] = [['sulaiman', 'nabil'], ['gading', 'hitam'], ['imran', 'sulaiman', 'nabil'], ['purdah', 'gading'], ['nabil', 'imran']]
  for (const p of data.places) {
    if (/^00-Kawasan|Zamzam|Haram/.test(p.id) || chats.length >= pairs.length) continue
    const m = p.markers.entrance ?? p.markers.visit ?? p.markers.supply
    const at = m && near(m[0] - 4, m[2] + 2, 1.2)
    if (at) chats.push({ ...at, who: pairs[chats.length], turn: chats.length * 1.3 })
  }

  /* ------------------------------------------------ walking */
  const streets = streetsOf(city)
  const centre = (z: string) => data.stalls.filter((s) => s.zone.startsWith(z))
  const market = [...new Set(data.stalls.map((s) => s.zone.slice(0, 2)))].map(centre).sort((a, b) => b.length - a.length)[0]
  const [mx, mz] = market.length ? [market.reduce((n, s) => n + s.at[0], 0) / market.length, market.reduce((n, s) => n + s.at[2], 0) / market.length] : [0, 0]
  const walkers: CrowdPlan['walkers'] = [
    { home: { x: mx, z: mz, r: 38 }, who: ['hitam', 'imran', 'gading', 'nabil', 'sulaiman'] },
    { home: { x: here.spawn.x, z: here.spawn.z, r: 42 }, who: ['nabil', 'purdah', 'sulaiman'] },
    { home: { x: 0, z: 0, r: 60 }, who: ['imran', 'gading', 'sulaiman', 'hitam'] },
    { home: { x: city.gate.x, z: city.gate.z, r: 44 }, who: ['nabil', 'imran', 'purdah'] },
  ]
  const plan: CrowdPlan = { chats, posts, seated, story: () => [], misi: () => orangMisi(city), streets, walkers, errands: data.stalls.map((s) => ({ x: s.at[0], z: s.at[2], clip: 'Talk' as const })) }
  // In Makkah, those who go round the Kaabah and those behind Maqam Ibrahim.
  if (city.id === 'makkah') Object.assign(plan, { misi: () => [...orangMisi(city), ...haramPeople()], lead: moveRound })
  return plan
}

/** The streets as lines to walk: straight, joined where they cross, and cut where a mosque stands. */
function streetsOf({ data }: City): Line[] {
  const roads = data.roads.map(([cx, cz, w, d]) => (w > d ? { along: true, at: cz, from: cx - w / 2, to: cx + w / 2 } : { along: false, at: cx, from: cz - d / 2, to: cz + d / 2 }))
  return roads.flatMap((r) => {
    const stops = new Set([r.from + 1.5, r.to - 1.5])
    for (const q of roads) if (q.along !== r.along && q.at > r.from && q.at < r.to && r.at >= q.from - 4 && r.at <= q.to + 4) stops.add(q.at)
    // One stops short of a mosque's wall rather than walk through its court.
    const walls = data.mosques.flatMap((m) => {
      const [mid, half, off, wide] = r.along ? [m.at[0], m.w / 2, m.at[1], m.d / 2] : [m.at[1], m.d / 2, m.at[0], m.w / 2]
      return Math.abs(r.at - off) < wide + 1 ? [[mid - half - 2.5, mid + half + 2.5]] : []
    })
    for (const [a, b] of walls) for (const v of [a, b]) if (v > r.from && v < r.to) stops.add(v)
    const list = [...stops].sort((a, b) => a - b)
    const parts: Line[] = []
    list.slice(1).forEach((b, i) => {
      const a = list[i]
      const mid = (a + b) / 2
      if (b - a < 1.5 || walls.some(([p, q]) => mid > p && mid < q)) return
      const p: [number, number] = r.along ? [a, r.at] : [r.at, a]
      const q: [number, number] = r.along ? [b, r.at] : [r.at, b]
      const last = parts[parts.length - 1]?.at(-1)
      if (last && last[0] === p[0] && last[1] === p[1]) parts[parts.length - 1].push(q)
      else parts.push([p, q])
    })
    return parts
  })
}
