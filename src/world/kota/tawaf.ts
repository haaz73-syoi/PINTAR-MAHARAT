import * as THREE from 'three'
import { create } from 'zustand'
import { moveOnFoot } from '../madinah/badan'
import { groundHeight } from '../madinah/layout'
import { NEAR, person, play, standsFree, turnTo, type ModelId, type Person, type Traveller } from '../madinah/ramai'

/*
 * Tawaf in Makkah (owner, 26 Dec 2026): forty people go round the Kaabah against the clock, the house on
 * their left and Hijr Ismail inside their way; the men in ihram, the right shoulder bare. Behind Maqam
 * Ibrahim some pray and some make du'a (nobody is heard). The traveller may go along: seven rounds from
 * the corner of the Black Stone are one tawaf, and then they may begin again from the first.
 *
 * Reckoned on the plan of the house itself (tools/kota/kaabah/ukuran.py): x out of the door's side, y
 * towards the Hijr, so that going round against the clock is turning from x to y.
 */

/** Where the house stands and how it is turned (Kaabah.tsx). */
export const KAABAH = { x: -8.26, z: 0, turn: (28 * Math.PI) / 180 }
const COS = Math.cos(KAABAH.turn)
const SIN = Math.sin(KAABAH.turn)
/** The four corners against the clock from the Black Stone, and the outside of the Hijr's wall. */
const CORNERS = [[5.02, -5.93], [5.02, 5.75], [-4.88, 5.93], [-5.16, -6.11]] as const
const HIJR = { x: 0.07, y: 10.3, r: 5.56 }

type P2 = [number, number]
export const toHouse = (x: number, z: number): P2 => {
  const dx = x - KAABAH.x
  const dz = z - KAABAH.z
  return [dx * COS - dz * SIN, -dx * SIN - dz * COS]
}
export const toWorld = (x: number, y: number): P2 => [KAABAH.x + x * COS - y * SIN, KAABAH.z - x * SIN - y * COS]
/** The heading in the world of a direction on the house's plan. */
const headingOf = (x: number, y: number) => Math.atan2(x * COS - y * SIN, -x * SIN - y * COS)

/** The house and the Hijr as one shape without hollows: whoever goes round, goes round this. */
const RIM: P2[] = (() => {
  const all: P2[] = CORNERS.map(([x, y]) => [x, y])
  for (let i = 0; i <= 24; i++) all.push([HIJR.x + HIJR.r * Math.cos((Math.PI * i) / 24), HIJR.y + HIJR.r * Math.sin((Math.PI * i) / 24)])
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: P2[]) => {
    const out: P2[] = []
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2)
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(all), ...half([...all].reverse())]
})()

export interface Nearest {
  /** Metres outside the shape (below zero inside it: in the Hijr). */
  far: number
  /** Straight away from it. */
  nx: number
  ny: number
}
const found: Nearest = { far: 0, nx: 1, ny: 0 }
/** How far a point of the plan is from the house and Hijr, and which way is out. (One answer, used at once.) */
export function fromRim(x: number, y: number): Nearest {
  let best = Infinity
  let within = true
  for (let i = 0; i < RIM.length; i++) {
    const [ax, ay] = RIM[i]
    const [bx, by] = RIM[(i + 1) % RIM.length]
    const ex = bx - ax
    const ey = by - ay
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)))
    const dx = x - ax - ex * t
    const dy = y - ay - ey * t
    const d = Math.hypot(dx, dy)
    if (ex * (y - ay) - ey * (x - ax) < 0) within = false
    if (d < best && d > 1e-6) {
      best = d
      found.nx = dx / d
      found.ny = dy / d
    }
  }
  found.far = within ? -best : best
  if (within) [found.nx, found.ny] = [-found.nx, -found.ny]
  return found
}

/* ------------------------------------------------------------------ those who go round */

/** The way round lies between these (m from the house and Hijr): inside Maqam Ibrahim, and clear of the arcades' pillars, which begin 6.7 m from the Hijr. */
export const LANE = { from: 1.65, to: 6 }
export const PEOPLE_ROUND = 40
const BODY = 0.26

interface Round {
  p: Person
  lane: number
  pace: number
  speed: number
  /** Goes with somebody: keeps level with them. */
  by?: Round
  side: number
}

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

const IHRAM: ModelId[] = ['ihram-imran', 'ihram-nabil', 'ihram-sulaiman']
/** Whites as cloth is white: washed, new, a little creamy; not so white that the folds are lost in the sun. */
const WHITES = [undefined, '#cfcdc7', '#d2cfc4', '#c9c7c3', '#d0cabc']
const SKINS = [1, 1, 0.92, 0.84, 1.05]

/** One company of pilgrims after another: how many walk side by side, and whether they are women. */
const COMPANIES: [number, boolean][] = [[2, false], [1, false], [3, false], [2, true], [1, false], [2, false], [3, false], [1, false], [2, true], [2, false], [1, false], [3, false], [2, false], [2, true], [1, false], [3, false], [2, true], [2, false], [1, false], [2, true], [2, false]]

/** A walk along the way round at `lane`, from its place `t` (0 to 1) of the turn. */
function onLane(lane: number, turn: number): P2 {
  // Out from the middle of the shape until the lane is reached.
  const [cx, cy] = [0, 4.6]
  let [a, b] = [0, 40]
  const at = (r: number): P2 => [cx + Math.cos(turn) * r, cy + Math.sin(turn) * r]
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2
    if (fromRim(...at(m)).far < lane) a = m
    else b = m
  }
  return at(b)
}

let rounds: Round[] = []

/** The forty, spread over the whole way round in companies of one to three. */
function pilgrims(n: number): Person[] {
  const r = seeded(77)
  rounds = []
  COMPANIES.forEach(([many, women], k) => {
    const turn = k * 2.39996 + (r() - 0.5) * 0.3
    // Closer to the house more people; the women in the calmer outer part.
    const room = LANE.to - LANE.from - (many - 1) * 0.8
    const lane = LANE.from + room * (women ? 0.45 + 0.55 * r() : r() ** 1.35)
    const pace = 0.88 + r() * 0.24
    let by: Round | undefined
    for (let i = 0; i < many; i++) {
      const own = lane + i * 0.8
      let at = onLane(own, turn)
      // Not where someone already is.
      for (let j = 1; j < 40 && rounds.some((q) => Math.hypot(q.p.pos.x - toWorld(...at)[0], q.p.pos.z - toWorld(...at)[1]) < 0.75); j++) at = onLane(own, turn + j * 0.05)
      const { nx, ny } = fromRim(...at)
      const model: ModelId = women ? (i + k) % 2 ? 'gading' : 'hitam' : IHRAM[(k + i * 2) % 3]
      const p = person(model, ...toWorld(...at), headingOf(-ny, nx), 'Walk', n++)
      if (women) p.bare = true
      else p.tones = { robe: WHITES[Math.floor(r() * WHITES.length)], cloth: undefined, skin: SKINS[Math.floor(r() * SKINS.length)] }
      if (!women) p.tones.cloth = p.tones.robe
      p.laju = pace
      const round: Round = { p, lane: own, pace: pace + (i ? 0.02 : 0), speed: pace, by, side: 0 }
      by ??= round
      rounds.push(round)
    }
  })
  return rounds.map((q) => q.p)
}

/** Behind Maqam Ibrahim, the Maqam between them and the house: a row that prays, and some who sit or stand in du'a. */
const BEHIND: { x: number; y: number; model: ModelId; clip: 'Solat' | 'Duduk' | 'Doa' }[] = [
  { x: 21.1, y: -2.1, model: 'solat-imran', clip: 'Solat' },
  { x: 21, y: -0.6, model: 'solat-sulaiman', clip: 'Solat' },
  { x: 21.1, y: 0.9, model: 'solat-imran', clip: 'Solat' },
  { x: 21, y: 2.4, model: 'solat-sulaiman', clip: 'Solat' },
  { x: 21.2, y: 3.9, model: 'solat-imran', clip: 'Solat' },
  { x: 23.4, y: -1.4, model: 'solat-sulaiman', clip: 'Duduk' },
  { x: 23.5, y: 0.2, model: 'solat-imran', clip: 'Duduk' },
  { x: 23.3, y: 2.9, model: 'solat-sulaiman', clip: 'Duduk' },
  { x: 20.2, y: -4.4, model: 'solat-sulaiman', clip: 'Doa' },
  { x: 19.6, y: 5.6, model: 'solat-imran', clip: 'Doa' },
]

function behindMaqam(n: number): Person[] {
  const r = seeded(5)
  return BEHIND.flatMap(({ x, y, model, clip }) => {
    const [wx, wz] = toWorld(x, y)
    if (!standsFree(wx, wz, 0.4)) return []
    const p = person(model, wx, wz, headingOf(-1, 0), clip, n++)
    const white = WHITES[Math.floor(r() * WHITES.length)]
    p.tones = { robe: white, cloth: white, skin: SKINS[Math.floor(r() * SKINS.length)] }
    p.size = 0.97 + r() * 0.04
    return [p]
  })
}

/** Everyone about the Kaabah. */
export const haramPeople = (): Person[] => [...pilgrims(700), ...behindMaqam(760)]

const ahead = { x: 0, z: 0 }
let tick = 0
/** The forty walk on: along their lanes, level with their companions, past the slower ones, never through anybody. */
export function moveRound(dt: number, t: Traveller) {
  tick++
  rounds.forEach((q, i) => {
    const { p } = q
    const near = Math.hypot(p.pos.x - t.x, p.pos.z - t.z) < NEAR
    if (!near && (tick + i) % 3) return
    const step = near ? dt : dt * 3
    const [x, y] = toHouse(p.pos.x, p.pos.z)
    const { far, nx, ny } = fromRim(x, y)
    let pace = q.pace
    // Level with the one they came with.
    if (q.by) {
      const [bx, by] = toHouse(q.by.p.pos.x, q.by.p.pos.z)
      const gap = (bx - x) * -ny + (by - y) * nx
      pace = q.by.speed + Math.max(-0.3, Math.min(0.35, gap * 0.7))
    }
    // Along the lane (the house on the left), drawn back to it when pushed aside.
    let side = Math.max(-0.7, Math.min(0.7, (q.lane - far) * 0.55))
    if (near) {
      const h = headingOf(-ny + nx * side, nx + ny * side)
      ahead.x = Math.sin(h)
      ahead.z = Math.cos(h)
      const look = (ox: number, oz: number, r: number, speed: number) => {
        const dx = ox - p.pos.x
        const dz = oz - p.pos.z
        const on = dx * ahead.x + dz * ahead.z
        if (on < -0.1 || on > 2.4) return
        const right = -dx * ahead.z + dz * ahead.x
        const gap = Math.abs(right) - r - BODY
        if (gap > 0.22) return
        const close = 1 - Math.max(0, on - r - BODY) / 2.2
        side += (right > 0 ? -1 : 1) * close * 1.1
        pace = Math.min(pace, Math.max(speed, pace * (1.2 - close)))
      }
      for (const o of rounds) {
        if (o === q) continue
        // Companions only keep an arm's width between them.
        if (o.by === q || q.by === o) {
          const dx = o.p.pos.x - p.pos.x
          const dz = o.p.pos.z - p.pos.z
          const d = Math.hypot(dx, dz)
          if (d < 0.74) side += (-dx * ahead.z + dz * ahead.x > 0 ? -1 : 1) * (0.74 - d) * 4
        } else look(o.p.pos.x, o.p.pos.z, BODY, o.speed * 0.96)
      }
      look(t.x, t.z, 0.3, Math.min(0.8, Math.hypot(t.vx, t.vz)))
    }
    // (The right hand is away from the house: out of the shape.)
    side = Math.max(-0.9, Math.min(0.9, side))
    // Never against the wall, never out to the Maqam.
    if (far < LANE.from - 0.5) side = Math.max(side, 0.5)
    if (far > LANE.to + 0.3) side = Math.min(side, -0.4)
    q.side += (side - q.side) * Math.min(1, step * 3.5)
    p.heading = turnTo(p.heading, headingOf(-ny + nx * q.side, nx + ny * q.side), 2.2 * step)
    q.speed += Math.max(-2 * step, Math.min(1.1 * step, Math.max(0, pace) - q.speed))
    const go = q.speed * step
    const { x: x0, z: z0 } = p.pos
    if (near) moveOnFoot(p.pos, 0, BODY, Math.sin(p.heading) * go, Math.cos(p.heading) * go, p)
    else {
      p.pos.x += Math.sin(p.heading) * go
      p.pos.z += Math.cos(p.heading) * go
    }
    p.pos.y = groundHeight(p.pos.x, p.pos.z)
    p.circle.x = p.pos.x
    p.circle.z = p.pos.z
    const got = Math.hypot(p.pos.x - x0, p.pos.z - z0) / Math.max(step, 1e-3)
    // The legs go as fast as the feet get on, the way one faces.
    p.laju = near ? Math.max(0, (p.pos.x - x0) * Math.sin(p.heading) + (p.pos.z - z0) * Math.cos(p.heading)) / Math.max(step, 1e-3) : q.speed
    if (got < 0.16) play(p, 'Idle')
    else if (got > 0.28) play(p, 'Walk')
  })
}

/* ------------------------------------------------------------------ the traveller's own tawaf */

export const ROUNDS = 7
const FULL = Math.PI * 2
/** Beyond this (m from the house) one is no longer going round. */
const EDGE = 12.6
const START = Math.atan2(CORNERS[0][1], CORNERS[0][0])
const wrap = (a: number) => ((a % FULL) + FULL) % FULL

export type Stage = 'away' | 'ready' | 'going' | 'paused' | 'done'
interface TawafState {
  stage: Stage
  /** Whole rounds behind them. */
  rounds: number
  /** How much of the present one (0 to 1), in fifths of a hundred so the page is not drawn anew each frame. */
  part: number
}
export const useTawaf = create<TawafState>(() => ({ stage: 'away', rounds: 0, part: 0 }))

const mine = { on: false, turned: 0, last: -1, inside: false }

function tell(stage: Stage) {
  const rounds = mine.on ? Math.max(0, Math.min(ROUNDS, Math.floor(mine.turned / FULL + 1e-6))) : 0
  const part = mine.on && rounds < ROUNDS ? Math.round(Math.max(0, mine.turned / FULL - rounds) * 50) / 50 : 0
  const s = useTawaf.getState()
  if (s.stage !== stage || s.rounds !== rounds || s.part !== part) useTawaf.setState({ stage, rounds, part })
}

/** Forget the rounds: the next begins at the Black Stone. */
export function beginAgain() {
  mine.on = false
  mine.turned = 0
  // Whoever has only just passed the corner has begun already.
  if (mine.inside && mine.last >= 0 && mine.last < 0.7) {
    mine.on = true
    mine.turned = mine.last
  }
  tell(mine.on ? 'going' : mine.inside ? 'ready' : 'away')
}
export function leaveTawaf() {
  Object.assign(mine, { on: false, turned: 0, last: -1, inside: false })
  tell('away')
}

/**
 * Counts the traveller's rounds from where they stand. Only what is walked against the clock outside the
 * Hijr counts: going back takes away, and whoever leaves (or passes through the Hijr) goes on from where
 * they had come to.
 */
export function countRounds(x: number, z: number, inHaram: boolean) {
  const [hx, hy] = toHouse(x, z)
  const { far } = fromRim(hx, hy)
  const inside = inHaram && far > 0.05 && far < EDGE
  if (!inHaram) return leaveTawaf()
  const done = mine.on && mine.turned >= FULL * ROUNDS - 1e-6
  if (!inside) {
    mine.inside = false
    return tell(done ? 'done' : mine.on ? 'paused' : 'away')
  }
  const a = wrap(Math.atan2(hy, hx) - START)
  const { last } = mine
  const back = !mine.inside
  mine.inside = true
  mine.last = a
  if (done) return tell('done')
  if (!mine.on) {
    // Over the line at the Black Stone, the right way.
    if (!back && last > FULL - 0.8 && a < 0.8) {
      mine.on = true
      mine.turned = a
    }
    return tell(mine.on ? 'going' : 'ready')
  }
  if (back) {
    // The furthest place on this bearing that they had already reached.
    const whole = Math.floor((mine.turned + 0.06 - a) / FULL)
    mine.turned = a + whole * FULL
  } else {
    let d = a - last
    if (d > Math.PI) d -= FULL
    if (d < -Math.PI) d += FULL
    mine.turned += d
  }
  if (mine.turned < -0.05) {
    mine.on = false
    mine.turned = 0
  }
  tell(!mine.on ? 'ready' : mine.turned >= FULL * ROUNDS - 1e-6 ? 'done' : 'going')
}

/** The corner of the Black Stone in the world, where a round begins. */
export const HAJAR = new THREE.Vector3(toWorld(...CORNERS[0])[0], 0, toWorld(...CORNERS[0])[1])
