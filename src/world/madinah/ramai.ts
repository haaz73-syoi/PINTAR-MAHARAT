import * as THREE from 'three'
import { moveOnFoot } from './badan'
import { placeOf } from './bab1/places'
import type { TargetId } from './bab1/plan'
import { CIRCLES, collide, PEOPLE } from './collide'
import { LADDER, MATS } from './kebun'
import { tentFloor, TENTS } from './khemah'
import { groundHeight, HOUSE_OF_LEARNING, LAYOUT } from './layout'

/*
 * The people of the town: who they are, where they stand or walk. (Drawn by Ramai.tsx.)
 *
 * Walkers follow the streets. Every stretch of street is measured beforehand against everything solid
 * and only the part with room for a person is used, so a change to the map cannot send anyone into a
 * wall. Near the traveller each step is also checked (moveOnFoot, the same rule as for the traveller).
 * Everyone is solid; walkers step aside for the traveller and for animals.
 */

/** Three women (black shawl; veiled; the older one in the ivory scarf) and three men. */
export type TownModel = 'gading' | 'hitam' | 'imran' | 'nabil' | 'purdah' | 'sulaiman'
/** The three men in ihram (tools/blender/npc/ihram): going round the Kaabah, the right shoulder bare; and in prayer, both covered. Fetched in Makkah only. */
export type PilgrimModel = 'ihram-imran' | 'ihram-nabil' | 'ihram-sulaiman' | 'solat-imran' | 'solat-sulaiman'
export type ModelId = TownModel | PilgrimModel
/** On their feet, and seated (another file with the seated shape: tools/blender/npc/duduk.py): listening, talking, drinking coffee, minding the fire. */
export const STANDING = ['Idle', 'Walk', 'Talk', 'Fold', 'Hoe', 'Sort', 'Carry'] as const
export const SEATED = ['Rest', 'Chat', 'Sip', 'Tend'] as const
/** About the Kaabah: hands raised in du'a, standing and sitting; and two rak'ahs from beginning to end. */
export const ROUND = ['Idle', 'Walk', 'Doa'] as const
export const PRAYING = ['Idle', 'Doa', 'Duduk', 'Solat'] as const
export type Clip = (typeof STANDING)[number] | (typeof SEATED)[number] | (typeof ROUND)[number] | (typeof PRAYING)[number]

/** Half the height of each person (the models are 2 units tall). */
export const SCALE: Record<ModelId, number> = {
  gading: 0.8272,
  hitam: 0.8273,
  imran: 0.8918,
  nabil: 0.9122,
  purdah: 0.8269,
  sulaiman: 0.8627,
  'ihram-imran': 0.9063,
  'ihram-nabil': 0.9143,
  'ihram-sulaiman': 0.8509,
  'solat-imran': 0.9063,
  'solat-sulaiman': 0.8509,
}
/** Length of one walk cycle, in model units, and its frames. */
export const STRIDE = 1.5
export const FRAMES: Record<Clip, number> = { Idle: 270, Walk: 32, Talk: 150, Fold: 120, Hoe: 66, Sort: 120, Carry: 120, Rest: 180, Chat: 180, Sip: 210, Tend: 150, Doa: 150, Duduk: 150, Solat: 2460 }
const FPS = 30

/** Other colours for the robe, the second cloth and the skin; without them, the owner's own colours. */
export interface Tones {
  robe?: string
  cloth?: string
  /** 1 leaves the skin as it is; less is darker. */
  skin?: number
}

export interface Person {
  /** Who this is in the story of Bab 1. */
  id?: string
  model: ModelId
  tones: Tones
  size: number
  pos: THREE.Vector3
  heading: number
  /** The clip now, its frame, and the one it is leaving (mix: 0 all old, 1 all new). */
  clip: Clip
  frame: number
  was: Clip
  wasFrame: number
  mix: number
  circle: { x: number; z: number; r: number; owner: unknown }
  /** Led by the journey rather than on a walk of their own: metres a second. */
  laju?: number
  /** Without the bag, scrolls or bottles of the owner's character. */
  bare: boolean
  /** What is in the hands. */
  holds?: 'hoe' | 'basket' | 'cup' | 'poker'
  /** Sits: drawn with the seated shape. On a log of their own, where no cushion is. */
  seat?: 'cushion' | 'log'
  chat?: Chat
  walk?: Walk
}

export interface Chat {
  /** Whose turn it is to speak. */
  members: Person[]
  speaker: number
  left: number
}

interface Walk {
  from: number
  to: number
  lane: number
  pace: number
  speed: number
  pause: number
  /** Seconds without getting on. */
  stuck: number
  random: () => number
  /** The part of the town this person keeps to. */
  home: Home
  /** What they stopped for, if for anything. */
  errand?: Errand
}

/** Something to stop for on the way: a shop's counter, the well. */
export interface Errand {
  x: number
  z: number
  clip: Clip
}

export interface Home {
  x: number
  z: number
  r: number
}

/* ------------------------------------------------------------------ streets */

const BODY = 0.26
/** Room kept between a street's walking line and anything solid. */
const ROOM = 0.42
const SPACING = 4
/** How far to the right of the middle people keep, tried from the edge inwards. */
const LANES = [2.4, 1.9, 1.4, 1, 0.6, 0.2]

interface Node {
  x: number
  z: number
  next: { to: number; lane: number }[]
}

const probe = new THREE.Vector3()
/** Whether a person of this radius stands free here (only fixed things count). */
export function standsFree(x: number, z: number, r = BODY) {
  const moving = CIRCLES.list
  CIRCLES.list = []
  probe.set(x, groundHeight(x, z), z)
  collide(probe, 0, r)
  CIRCLES.list = moving
  return Math.hypot(probe.x - x, probe.z - z) < 0.01
}

function lineFree(ax: number, az: number, bx: number, bz: number) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3)
  for (let i = 0; i <= n; i++) if (!standsFree(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, ROOM)) return false
  return true
}

export type Line = [number, number][]
/** The streets people use: the town's main road, the road to the garden and on past the well, and paths across the caravan ground. */
export const STREETS: Line[] = [
  LAYOUT.road,
  LAYOUT.roadEast,
  LAYOUT.roadsOut[8][0],
  [
    [0, 165],
    [-24, 163],
  ],
  [
    [0, 165],
    [24, 163],
  ],
]

export function buildStreets(lines: Line[] = STREETS): Node[] {
  const nodes: Node[] = []
  const node = (x: number, z: number) => {
    const found = nodes.findIndex((n) => Math.hypot(n.x - x, n.z - z) < 1.2)
    if (found >= 0) return found
    nodes.push({ x, z, next: [] })
    return nodes.length - 1
  }
  const join = (a: number, b: number) => {
    const p = nodes[a]
    const q = nodes[b]
    const d = Math.hypot(q.x - p.x, q.z - p.z)
    // To the right of someone walking from p to q.
    const rx = -(q.z - p.z) / d
    const rz = (q.x - p.x) / d
    const lane = LANES.find((l) => lineFree(p.x + rx * l, p.z + rz * l, q.x + rx * l, q.z + rz * l))
    if (lane !== undefined) p.next.push({ to: b, lane })
  }
  // A path that starts on another street needs a point of that street there.
  const starts = lines.flatMap((l) => [l[0], l[l.length - 1]])
  for (const line of lines) {
    let last = -1
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i]
      const d = Math.hypot(bx - ax, bz - az)
      const stops = new Set<number>()
      const n = Math.max(1, Math.round(d / SPACING))
      for (let k = 0; k <= n; k++) stops.add(k / n)
      for (const [sx, sz] of starts) {
        const t = ((sx - ax) * (bx - ax) + (sz - az) * (bz - az)) / (d * d)
        if (t > 0 && t < 1 && Math.hypot(ax + (bx - ax) * t - sx, az + (bz - az) * t - sz) < 0.5) stops.add(t)
      }
      for (const t of [...stops].sort((p, q) => p - q)) {
        const k = node(ax + (bx - ax) * t, az + (bz - az) * t)
        if (last >= 0 && last !== k) {
          join(last, k)
          join(k, last)
        }
        last = k
      }
    })
  }
  return nodes
}

/** The largest set of points that can all be walked between, so nobody is left on a cut-off piece. */
export function mainPart(nodes: Node[]) {
  let best: number[] = []
  const seen = new Set<number>()
  nodes.forEach((_, start) => {
    if (seen.has(start)) return
    const part = [start]
    seen.add(start)
    for (const k of part)
      for (const { to } of nodes[k].next)
        if (!seen.has(to)) {
          seen.add(to)
          part.push(to)
        }
    if (part.length > best.length) best = part
  })
  return best
}

/* ------------------------------------------------------------------ who */

function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const MEN_ROBES = ['#a08e70', '#6a6b50', '#535c70', '#6e5442', '#cbbd9e', '#7a4c3e', '#7f786c', '#927650', '#52656a', '#b8a886', '#84604a']
const MEN_CLOTHS = ['#cfc3aa', '#6f5b46', '#835644', '#5b6552', '#9c8762', '#626977', '#847d72']
type Tone = string | undefined
/** Each woman's own colours come first; the veil is always the colour of the gown's family. */
const WOMEN: Partial<Record<ModelId, { robe: Tone; cloth: Tone }[]>> = {
  hitam: [{ robe: undefined, cloth: undefined }, { robe: '#4a3f45', cloth: undefined }, { robe: '#4d4438', cloth: '#35312f' }, { robe: '#46503f', cloth: undefined }, { robe: '#3b3942', cloth: '#4a3338' }],
  purdah: [{ robe: undefined, cloth: undefined }, { robe: '#1f1f22', cloth: '#242427' }, { robe: '#2b3142', cloth: '#30374a' }, { robe: '#3d332b', cloth: '#453a31' }],
  gading: [{ robe: undefined, cloth: undefined }, { robe: '#574650', cloth: '#d8c3a4' }, { robe: '#3b4a63', cloth: '#dcd8cc' }, { robe: '#6a4a3c', cloth: '#d6c6ac' }],
}
const SKINS = [1, 1, 0.9, 0.78, 0.66]

/** Everyone in the town. Built once the solid things are known; the same people every time. */
export const CROWD: { people: Person[]; streets: Node[]; solid: Person['circle'][]; errands: Errand[]; lead?: CrowdPlan['lead'] } = { people: [], streets: [], solid: [], errands: [] }

/** Who is in a place: those who stand, talk, work or sit there, and those who walk its streets. */
export interface CrowdPlan {
  chats: { x: number; z: number; who: ModelId[]; turn: number }[]
  /** On their feet at one spot: sellers, buyers, workers. */
  posts: { x: number; z: number; face: number; model: ModelId; clip: Clip; own?: boolean; holds?: Person['holds']; bare?: boolean }[]
  /** The seated, already in their places (`n`: the number of the first). */
  seated: (n: number) => Person[]
  /** People of a story: their solid posts belong to the story. */
  story: () => Person[]
  /** Residents and the teacher of the missions (misi/orang.ts), where they always are. */
  misi?: () => Person[]
  streets: Line[]
  walkers: { home: Home; who: ModelId[] }[]
  errands: Errand[]
  /** People who move by a rule of their own (tawaf): asked before everyone else takes a step. */
  lead?: (dt: number, t: Traveller) => void
}

/** Whether the townspeople are in the way: only while they are drawn. */
export function standInTheWay(on: boolean) {
  PEOPLE.list = on ? CROWD.solid : []
}

export function person(model: ModelId, x: number, z: number, heading: number, clip: Clip, n: number, own = false): Person {
  const r = seeded(n * 97 + 13)
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]
  const women = WOMEN[model]
  const p: Person = {
    model,
    tones: own ? {} : women ? { ...pick(women), skin: pick(SKINS.slice(0, 3)) } : { robe: pick(MEN_ROBES), cloth: pick(MEN_CLOTHS), skin: model === 'nabil' ? 1 : pick(SKINS) },
    size: own ? 1 : 0.95 + r() * 0.07,
    pos: new THREE.Vector3(x, groundHeight(x, z), z),
    heading,
    bare: !own && r() < 0.65,
    clip,
    frame: r() * FRAMES[clip],
    was: clip,
    wasFrame: 0,
    mix: 1,
    circle: { x, z, r: BODY, owner: null },
  }
  p.circle.owner = p
  return p
}

const HALF = Math.PI / 2
const LEARNING = HOUSE_OF_LEARNING

/** People standing about in twos and threes, talking: middle of the group, its members, the way the first one looks. */
export const CHATS: { x: number; z: number; who: ModelId[]; turn: number }[] = [
  { x: -6.4, z: 139, who: ['sulaiman', 'nabil'], turn: 0.2 },
  { x: 6.6, z: 78.4, who: ['gading', 'hitam'], turn: 0.9 },
  { x: LEARNING.maxX + 3.4, z: LEARNING.doorZ + 5.5, who: ['sulaiman', 'imran', 'nabil'], turn: 2 },
  { x: 58, z: 40.6, who: ['imran', 'sulaiman'], turn: 0.6 },
  { x: 99.4, z: 14.6, who: ['purdah', 'gading'], turn: 1.6 },
]

/** Shopkeepers without a part in the story, and people at the counters. The lane runs north and south; shops on both sides. */
export const MARKET: { x: number; z: number; face: number; model: ModelId; clip: Clip; own?: boolean }[] = [
  { x: -5.9, z: 97.35, face: HALF, model: 'imran', clip: 'Fold', own: true }, // the perfume seller of the owner's file
  { x: 5.9, z: 102.05, face: -HALF, model: 'nabil', clip: 'Fold' },
  { x: 5.9, z: 97.35, face: -HALF, model: 'sulaiman', clip: 'Idle' },
  { x: 5.9, z: 92.65, face: -HALF, model: 'imran', clip: 'Fold' },
  { x: -3, z: 98.1, face: -HALF, model: 'nabil', clip: 'Talk' },
  { x: -3, z: 97.1, face: -HALF - 0.15, model: 'imran', clip: 'Idle' },
  { x: -3, z: 91.6, face: -HALF, model: 'purdah', clip: 'Idle' },
  { x: -3, z: 92.6, face: -HALF, model: 'hitam', clip: 'Talk' },
  { x: -3, z: 103.2, face: -HALF, model: 'sulaiman', clip: 'Idle' },
  { x: 3, z: 96.9, face: HALF, model: 'gading', clip: 'Talk' },
  { x: 3, z: 98.2, face: HALF, model: 'hitam', clip: 'Idle' },
  { x: 3, z: 101.4, face: HALF, model: 'sulaiman', clip: 'Idle' },
  { x: 3, z: 102.7, face: HALF, model: 'imran', clip: 'Talk' },
  { x: 3, z: 92.4, face: HALF, model: 'nabil', clip: 'Idle' },
]

/**
 * Life in the tents (owner, 25 Dec 2026: people should sit in the tents and have something to do there,
 * not all walk round and round). Each place is in its tent's own frame: x along the tent, +z out of its
 * open front; `face` 0 looks out of the front. The cushions stand along the back and both sides.
 */
const BACK = -1.8
const SIDE = 3.05
type Place = { model: ModelId; x: number; z: number; face: number; clip: Clip; holds?: Person['holds']; seat: NonNullable<Person['seat']> | 'none' }
/** Beside the tent's chests, where goods are sorted. */
const CHESTS = { x: 5.2, z: -0.75, face: -HALF, clip: 'Sort', seat: 'none' } as const
export const CAMP: { tent: number; who: Place[] }[] = [
  // A story over coffee, and one minding the fire outside.
  {
    tent: 0,
    who: [
      { model: 'sulaiman', x: -0.75, z: BACK, face: 0.12, clip: 'Chat', seat: 'cushion' },
      { model: 'nabil', x: -SIDE, z: -0.35, face: HALF - 0.12, clip: 'Rest', seat: 'cushion' },
      { model: 'imran', x: 0.62, z: BACK, face: -0.18, clip: 'Sip', holds: 'cup', seat: 'cushion' },
      { model: 'imran', x: 1.31, z: 4.56, face: -HALF - 0.4, clip: 'Tend', holds: 'poker', seat: 'log' },
    ],
  },
  // Two merchants over a cup, their man at the chests.
  {
    tent: 6,
    who: [
      { model: 'nabil', x: -SIDE, z: 0.15, face: HALF + 0.1, clip: 'Chat', holds: 'cup', seat: 'cushion' },
      { model: 'sulaiman', x: 0.72, z: BACK, face: -0.5, clip: 'Sip', holds: 'cup', seat: 'cushion' },
      { model: 'imran', ...CHESTS },
    ],
  },
  // The women's tent.
  {
    tent: 5,
    who: [
      { model: 'gading', x: -0.62, z: BACK, face: 0.25, clip: 'Chat', seat: 'cushion' },
      { model: 'purdah', x: 0.62, z: BACK, face: -0.25, clip: 'Rest', seat: 'cushion' },
      { model: 'hitam', ...CHESTS },
    ],
  },
  {
    tent: 11,
    who: [
      { model: 'imran', x: SIDE, z: 0.2, face: -HALF, clip: 'Rest', seat: 'cushion' },
      { model: 'nabil', x: 0.9, z: BACK, face: 0.35, clip: 'Chat', seat: 'cushion' },
    ],
  },
]
/** The hearths someone minds: they burn by day as well. */
export const MINDED = CAMP.filter((c) => c.who.some((q) => q.clip === 'Tend')).map((c) => TENTS[c.tent].fire)

/** The garden's three workers, and the one who brings the resting camels their fodder. */
export const WORKERS: { x: number; z: number; face: number; model: ModelId; clip: Clip; holds?: 'hoe' | 'basket' }[] = [
  { x: MATS[2].x - 0.3, z: MATS[2].z - MATS[2].d / 2 - 0.4, face: 0, model: 'sulaiman', clip: 'Sort' },
  { x: 139.2, z: 16.5, face: Math.PI, model: 'imran', clip: 'Hoe', holds: 'hoe' },
  { x: LADDER.x + 1.05, z: LADDER.z + 0.35, face: -HALF, model: 'nabil', clip: 'Carry', holds: 'basket' },
  { x: -13.3, z: 167.7, face: -2.58, model: 'sulaiman', clip: 'Carry', holds: 'basket' },
]

/** The people of Bab 1 (their solid posts and what they say belong to bab1/; their portraits: tools/pentas/potret-orang.ts). */
export const STORY: { id: TargetId; model: ModelId; clip: Clip; tones?: Tones }[] = [
  { id: 'penjaga', model: 'nabil', clip: 'Idle' },
  { id: 'tuan', model: 'imran', clip: 'Idle', tones: { robe: '#cbbd9e', cloth: '#6f5b46' } },
  { id: 'kain', model: 'imran', clip: 'Fold', tones: { robe: '#535c70', cloth: '#cfc3aa', skin: 0.86 } },
  { id: 'manuskrip', model: 'sulaiman', clip: 'Fold' }, // the copyist of the owner's file
  { id: 'guru', model: 'sulaiman', clip: 'Idle', tones: { robe: '#e4dac4', skin: 1.04 } },
]

/** Who walks the streets, part of the town by part of the town: most between the caravan ground and the market. */
const WALKERS: { home: Home; who: ModelId[] }[] = [
  { home: { x: 0, z: 100, r: 34 }, who: ['hitam', 'gading', 'purdah', 'imran', 'nabil', 'sulaiman'] },
  { home: { x: 0, z: 158, r: 34 }, who: ['nabil'] },
  { home: { x: -30, z: 30, r: 62 }, who: ['imran', 'hitam'] },
  { home: { x: 95, z: 15, r: 70 }, who: ['purdah', 'nabil', 'sulaiman'] },
  { home: { x: -25, z: -90, r: 75 }, who: ['imran', 'gading'] },
]

/** Those in and by the tents, the seated ones of a tent taking turns to speak. */
function camp(n: number) {
  const out: Person[] = []
  for (const { tent, who } of CAMP) {
    const t = TENTS[tent]
    const members: Person[] = []
    for (const q of who) {
      const p = person(q.model, t.x + q.x * t.c + q.z * t.s, t.z - q.x * t.s + q.z * t.c, t.rot + q.face, q.clip, n++)
      out.push(p)
      if (q.seat === 'none') continue
      p.size = 1
      p.seat = q.seat
      p.holds = q.holds
      // The feet rest on the rug, where there is one under them.
      const [fx, fz] = [p.pos.x + Math.sin(p.heading) * 0.62, p.pos.z + Math.cos(p.heading) * 0.62]
      p.pos.y = groundHeight(t.x, t.z) + tentFloor(fx, fz) * 0.6
      p.circle.r = 0.3
      if (q.seat === 'cushion') members.push(p)
    }
    if (members.length > 1) {
      const chat: Chat = { members, speaker: members.findIndex((p) => p.clip === 'Chat'), left: 5 + (n % 4) }
      for (const p of members) p.chat = chat
    }
  }
  return out
}

/** Legs of the seated: solid too, so nobody walks through their knees. */
const knees = (p: Person, far = 0.42): Person['circle'] => ({ x: p.pos.x + Math.sin(p.heading) * far, z: p.pos.z + Math.cos(p.heading) * far, r: 0.24, owner: p })
/** The ground before one who prays, where the forehead comes down: nobody walks over it. */
const before = (p: Person) => [knees(p, 0.45), knees(p, 0.95)]

/** The people of Madinah. */
export const madinahCrowd = (): CrowdPlan => ({
  chats: CHATS,
  posts: [...MARKET, ...WORKERS.map((w) => ({ ...w, bare: true }))],
  seated: camp,
  story: () =>
    STORY.map((q, i) => {
      const { x, z, face } = placeOf(q.id)
      const p = person(q.model, x, z, face ?? 0, q.clip, 200 + i, true)
      p.id = q.id
      p.tones = q.tones ?? {}
      return p
    }),
  streets: STREETS,
  walkers: WALKERS,
  errands: ERRANDS,
})

export function buildCrowd(plan: CrowdPlan = madinahCrowd()) {
  const people: Person[] = []
  let n = 1
  for (const c of plan.chats) {
    const members = c.who.map((m, i) => {
      const a = c.turn + (i * 2 * Math.PI) / c.who.length
      const r = c.who.length > 2 ? 0.72 : 0.6
      return person(m, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, a + Math.PI, i ? 'Idle' : 'Talk', n++)
    })
    const chat: Chat = { members, speaker: 0, left: 4 + (n % 5) }
    for (const p of members) p.chat = chat
    people.push(...members)
  }
  for (const m of plan.posts) {
    const p = person(m.model, m.x, m.z, m.face, m.clip, n++, m.own)
    p.holds = m.holds
    if (m.bare) p.bare = true
    people.push(p)
  }
  const seated = [...plan.seated(400), ...(plan.misi?.() ?? [])]
  people.push(...seated)
  const solid = people.length
  const story = plan.story()
  people.push(...story)
  n += story.length
  const streets = buildStreets(plan.streets)
  const part = mainPart(streets).filter((k) => streets[k].next.length)
  let first = 6
  for (const { home, who } of plan.walkers) {
    const near = part.filter((k) => Math.hypot(streets[k].x - home.x, streets[k].z - home.z) < home.r)
    if (!near.length) continue
    who.forEach((m, i) => {
      const random = seeded(n * 31 + 7)
      const from = near[Math.floor(((i + 0.5) / who.length) * near.length)]
      const next = streets[from].next
      const { to, lane } = next[Math.floor(random() * next.length)]
      const a = streets[from]
      const b = streets[to]
      const heading = Math.atan2(b.x - a.x, b.z - a.z)
      // The first six, one of each, wear their own colours.
      const p = person(m, a.x - Math.cos(heading) * lane, a.z + Math.sin(heading) * lane, heading, 'Walk', n++, first-- > 0)
      p.walk = { from, to, lane: 0.6 + random() * 1.8, pace: 0.95 + random() * 0.3, speed: 1, pause: 0, stuck: 0, random, home }
      people.push(p)
    })
  }
  CROWD.people = people
  CROWD.streets = streets
  CROWD.errands = plan.errands
  CROWD.lead = plan.lead
  CROWD.solid = [...people.filter((_, i) => i < solid || i >= solid + story.length).map((p) => p.circle), ...seated.filter((p) => p.seat).map((p) => knees(p)), ...seated.filter((p) => p.clip === 'Solat' || p.clip === 'Duduk').flatMap(before)]
}

/* ------------------------------------------------------------------ each frame */

/** Change what someone is doing, passing smoothly from one movement to the next. */
export function play(p: Person, clip: Clip) {
  if (p.clip === clip) return
  // Back to what one was doing a moment ago: the same change, the other way round, from where it had got to.
  if (p.mix < 1 && p.was === clip) {
    ;[p.clip, p.was, p.frame, p.wasFrame, p.mix] = [p.was, p.clip, p.wasFrame, p.frame, 1 - p.mix]
    return
  }
  p.was = p.clip
  p.wasFrame = p.frame
  p.mix = 0
  p.clip = clip
  p.frame = clip === 'Walk' ? 9 : 0 // the moment one leg passes the other: closest to standing
}

export const turnTo = (from: number, to: number, most: number) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + Math.max(-most, Math.min(most, d))
}

export interface Traveller {
  x: number
  z: number
  /** How fast it moves over the ground (m/s) and how much room to leave it (more on horseback). */
  vx: number
  vz: number
  room: number
}

/** Walkers this near the traveller (m) have every step checked and look out for each other. */
export const NEAR = 45

const ERRANDS: Errand[] = [
  ...[92.65, 97.35, 102.05].flatMap((z) => [-4.2, 4.2].map((x) => ({ x, z, clip: 'Talk' as const }))),
  { x: LAYOUT.well[0], z: LAYOUT.well[1], clip: 'Idle' },
]

function choose(p: Person, w: Walk) {
  const node = CROWD.streets[w.to]
  const { home } = w
  const at = (k: number) => Math.hypot(CROWD.streets[k].x - home.x, CROWD.streets[k].z - home.z)
  // Onwards, but not away from one's own part of the town.
  const on = node.next.filter((e) => e.to !== w.from && (at(e.to) < home.r || at(e.to) < at(w.to)))
  const back = w.from
  const e = on.length ? on[Math.floor(w.random() * on.length)] : (node.next.find((q) => q.to === back) ?? node.next[0])
  // Now and then they stop: at a shop or the well for something there, elsewhere for a breath.
  w.errand = CROWD.errands.find((q) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 4.2)
  if (w.random() < (w.errand ? 0.3 : 0.05)) w.pause = w.errand ? 6 + w.random() * 8 : 2 + w.random() * 5
  w.from = w.to
  w.to = e ? e.to : back
}

function step(p: Person, w: Walk, dt: number, near: boolean, t: Traveller) {
  if (w.pause > 0) {
    w.pause -= dt
    if (w.pause > 0) {
      w.speed = 0
      const { x, z } = p.pos
      if (near) giveWay(p, dt, t)
      const dx = p.pos.x - x
      const dz = p.pos.z - z
      // Making room is a step or two aside, not a glide.
      if (Math.hypot(dx, dz) > 0.3 * dt) {
        play(p, 'Walk')
        p.heading = turnTo(p.heading, Math.atan2(dx, dz), 7 * dt)
        return
      }
      play(p, w.errand ? w.errand.clip : 'Idle')
      if (w.errand) p.heading = turnTo(p.heading, Math.atan2(w.errand.x - p.pos.x, w.errand.z - p.pos.z), 2.2 * dt)
      return
    }
  }
  const { streets } = CROWD
  const a = streets[w.from]
  const b = streets[w.to]
  const edge = a.next.find((e) => e.to === w.to)
  const lane = Math.min(w.lane, edge?.lane ?? 0.2)
  const d = Math.hypot(b.x - a.x, b.z - a.z)
  const ux = (b.x - a.x) / d
  const uz = (b.z - a.z) / d
  const gx = b.x - uz * lane
  const gz = b.z + ux * lane
  // Past the end of this stretch: on to the next.
  if ((gx - p.pos.x) * ux + (gz - p.pos.z) * uz < 0.5) {
    choose(p, w)
    return
  }
  // Aim a little ahead on the walking line, so one comes back to it gently after stepping aside.
  const along = Math.min(d, (p.pos.x - (a.x - uz * lane)) * ux + (p.pos.z - (a.z + ux * lane)) * uz + 2.2)
  let want = Math.atan2(a.x - uz * lane + ux * along - p.pos.x, a.z + ux * lane + uz * along - p.pos.z)
  let pace = w.pace
  if (near) {
    const fx = Math.sin(want)
    const fz = Math.cos(want)
    let side = 0
    const look = (x: number, z: number, r: number) => {
      const dx = x - p.pos.x
      const dz = z - p.pos.z
      const ahead = dx * fx + dz * fz
      if (ahead < 0 || ahead > 2.6 + r) return
      const right = -dx * fz + dz * fx
      const gap = Math.abs(right) - r - BODY
      if (gap > 0.25) return
      const close = 1 - Math.max(0, ahead - r - BODY) / 2.4
      // Round it on the side it leaves free; straight ahead, on the right.
      side += (right > 0.12 ? -1 : 1) * close
      pace = Math.min(pace, w.pace * Math.max(0.25, 1.15 - close))
    }
    for (const c of CIRCLES.list) if (c.owner !== p) look(c.x, c.z, c.r)
    look(t.x, t.z, 0.3)
    want -= Math.max(-1.2, Math.min(1.2, side * 1.1))
  }
  const off = Math.abs(Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading)))
  p.heading = turnTo(p.heading, want, 2.6 * dt)
  // Turning on the spot rather than walking a wide curve.
  if (off > 1) pace *= 0.3
  w.speed += Math.max(-2.5 * dt, Math.min(1.6 * dt, pace - w.speed))
  const x0 = p.pos.x
  const z0 = p.pos.z
  const go = w.speed * dt
  if (near) {
    moveOnFoot(p.pos, 0, BODY, Math.sin(p.heading) * go, Math.cos(p.heading) * go, p)
    giveWay(p, dt, t)
  } else {
    p.pos.x += Math.sin(p.heading) * go
    p.pos.z += Math.cos(p.heading) * go
  }
  const got = Math.hypot(p.pos.x - x0, p.pos.z - z0) / Math.max(dt, 1e-3)
  w.stuck = got < 0.25 ? w.stuck + dt : Math.max(0, w.stuck - dt * 2)
  // No way through: wait a moment, then go back the way one came.
  if (w.stuck > 2.5) {
    w.stuck = 0
    w.pause = 1 + w.random() * 1.5
    w.errand = undefined
    const back = streets[w.to].next.some((e) => e.to === w.from)
    if (back) [w.from, w.to] = [w.to, w.from]
  }
  if (got < 0.18) play(p, 'Idle')
  else if (got > 0.3) play(p, 'Walk')
}

/** Step out of the way of a traveller who comes closer than their room. */
function giveWay(p: Person, dt: number, t: Traveller) {
  const dx = p.pos.x - t.x
  const dz = p.pos.z - t.z
  const d = Math.hypot(dx, dz)
  const v = Math.hypot(t.vx, t.vz)
  if (d > t.room || d < 1e-3 || v < 0.3 || dx * t.vx + dz * t.vz < 0) return
  // Sideways from the traveller's path, to the nearer side.
  const s = dx * -t.vz + dz * t.vx >= 0 ? 1 : -1
  const k = Math.min(1.6, 0.8 + v * 0.25) * dt * Math.min(1, (t.room - d) * 3 + 0.3)
  moveOnFoot(p.pos, 0, BODY, ((-t.vz / v) * s + (dx / d) * 0.5) * k, ((t.vx / v) * s + (dz / d) * 0.5) * k, p)
}

/** What someone does while another speaks. */
const quiet = (p: Person): Clip => (p.seat ? (p.holds === 'cup' ? 'Sip' : 'Rest') : 'Idle')

let tick = 0
export function moveCrowd(dt: number, t: Traveller) {
  // The same moment drawn twice: nobody has moved, which is not the same as standing still.
  if (dt < 1e-4) return
  tick++
  CROWD.lead?.(dt, t)
  for (let i = 0; i < CROWD.people.length; i++) {
    const p = CROWD.people[i]
    const x = p.pos.x
    const z = p.pos.z
    /** How fast the feet get on over the ground. */
    let v = p.laju
    if (p.walk) {
      const near = Math.hypot(x - t.x, z - t.z) < NEAR
      // Far away nobody sees every step: a third of them each frame.
      if (near) step(p, p.walk, dt, true, t)
      else if ((tick + i) % 3 === 0) step(p, p.walk, dt * 3, false, t)
      if (p.pos.x !== x || p.pos.z !== z) p.pos.y = groundHeight(p.pos.x, p.pos.z)
      p.circle.x = p.pos.x
      p.circle.z = p.pos.z
      // Seen from near by: what was really covered, the way one faces. Held up or going round someone, the legs slow down too.
      v = near ? Math.max(0, (p.pos.x - x) * Math.sin(p.heading) + (p.pos.z - z) * Math.cos(p.heading)) / dt : p.walk.speed
    }
    const c = p.chat
    if (c && c.members[0] === p) {
      c.left -= dt
      if (c.left < 0) {
        play(c.members[c.speaker], quiet(c.members[c.speaker]))
        c.speaker = (c.speaker + 1) % c.members.length
        play(c.members[c.speaker], c.members[c.speaker].seat ? 'Chat' : 'Talk')
        c.left = 5 + ((tick * 7) % 50) / 10
      }
    }
    // The walk keeps step with the ground, so feet do not slide.
    const rate = p.clip === 'Walk' && v !== undefined ? (v / (STRIDE * SCALE[p.model] * p.size)) * FRAMES.Walk : FPS
    p.frame = (p.frame + rate * dt) % FRAMES[p.clip]
    if (p.mix < 1) {
      p.wasFrame = (p.wasFrame + (p.was === 'Walk' ? 10 : FPS) * dt) % FRAMES[p.was]
      p.mix = Math.min(1, p.mix + dt / 0.3)
    }
  }
}
