import { type Clip, type Person, type Traveller, play, turnTo } from './ramai'

/*
 * A seller at the counter who is alive to a customer: someone stops before the shop, the hands leave their
 * work, a few words, a moment's listening, and back to work. Only one seller at a time, the nearest one:
 * a whole market turning its heads would be worse than none. No sound is made here.
 */

/** Customers this near (m), on the open side of the counter, and standing or nearly so. */
const REACH = 3.4
const SLOW = 1.1
/** Gone for good from here on: greeted afresh the next time. */
const GONE = 7
/** The most a seller turns from the counter (radians): the feet stay where they are. */
const TURN = 0.55

interface Service {
  stage: 'work' | 'greet' | 'listen'
  /** What the hands were doing, and the way the counter faces. */
  work: Clip
  face: number
  /** Seconds in this stage; how long someone has waited; seconds before greeting again. */
  t: number
  near: number
  rest: number
  /** Everyone at their own pace. */
  notice: number
  talk: number
  listen: number
}

const services = new Map<Person, Service>()
/** Those who sell: at work with their hands at a counter. Called when the town's people are made. */
export function openShops(people: Person[]) {
  services.clear()
  people.forEach((p, i) => {
    if (p.clip !== 'Fold' || p.walk || p.seat) return
    const own = (k: number) => ((i * 37 + k * 53) % 100) / 100
    services.set(p, { stage: 'work', work: p.clip, face: p.heading, t: 0, near: 0, rest: 0, notice: 0.35 + own(1) * 0.55, talk: 2.4 + own(2) * 1.4, listen: 3 + own(3) * 3 })
  })
}

export interface Market {
  /** No new greetings: the prayer call is heard, or the game waits for something else. */
  hush: boolean
  /** The seller one is speaking with in a panel, and the one who has just sold something (their id in the story). */
  with: string | null
  sold: string | null
}

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export function serve(dt: number, t: Traveller, market: Market) {
  if (dt < 1e-4) return
  let first: Person | null = null
  let nearest = REACH
  const slow = Math.hypot(t.vx, t.vz) < SLOW
  for (const [p, s] of services) {
    const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z)
    if (d < nearest && slow && Math.abs(angle(Math.atan2(t.x - p.pos.x, t.z - p.pos.z) - s.face)) < 1.1) {
      first = p
      nearest = d
    }
  }
  for (const [p, s] of services) {
    const d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z)
    const called = p.id !== undefined && (market.with === p.id || market.sold === p.id)
    s.t += dt
    s.rest = d > GONE ? 0 : Math.max(0, s.rest - dt)
    if (s.stage === 'work') {
      s.near = p === first && !market.hush ? s.near + dt : 0
      if (called || (s.near > s.notice && s.rest === 0)) {
        s.stage = 'greet'
        s.t = 0
      }
    } else if (s.stage === 'greet') {
      if (s.t > s.talk || d > GONE) {
        s.stage = 'listen'
        s.t = 0
      }
    } else if (market.sold === p.id && p.id !== undefined) {
      s.stage = 'greet'
      s.t = 0
    } else if (market.with !== p.id || p.id === undefined) {
      if (s.t > s.listen || d > REACH + 0.8) {
        s.stage = 'work'
        s.near = 0
        s.rest = 14 + s.listen * 3
      }
    }
    play(p, s.stage === 'work' ? s.work : s.stage === 'greet' ? 'Talk' : 'Idle')
    const to = s.stage === 'work' ? 0 : Math.max(-TURN, Math.min(TURN, angle(Math.atan2(t.x - p.pos.x, t.z - p.pos.z) - s.face)))
    // Eased: quick at first, then settling.
    const left = Math.abs(angle(s.face + to - p.heading))
    p.heading = turnTo(p.heading, s.face + to, Math.min(2.4, 0.15 + left * 4) * dt)
  }
}

/** For tests. */
export const serviceOf = (p: Person) => services.get(p)
