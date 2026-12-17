/*
 * Bab 1's timeline and the one objective shown while walking, both read from the saved state.
 */
import type { ZoneId } from '../layout'
import { CLUES, FIRST_NOTE, FIRST_QUESTION } from './content'
import { carryingContainer, has, rented, type BabState, type ItemId } from './state'

/** Everyone and everything the traveller can talk to or use (positions in places.ts). */
export type TargetId =
  | 'penjaga' // the caravan's keeper
  | 'bangku' // the caravan's bench, a free rest
  | 'karung' // the sacks of dates by the caravan's tents
  | 'palung' // the horses' trough
  | 'tuan' // the guesthouse host, at the end of the porch bench
  | 'stor' // the guesthouse store room, where the containers stand
  | 'katil' // the bed in the rented room
  | 'telaga' // the well in the date garden
  | 'kain' // cloth and bags stall
  | 'manuskrip' // manuscripts and writing things
  | 'kurma' // dates stall
  | 'guru' // the teacher of the halaqah, in the house of learning
  | 'meja' // the writing desk in the house of learning

/** The area each target stands in (the first hint marks the area on the map). */
export const TARGET_ZONE: Record<TargetId, ZoneId | 'rumah'> = {
  penjaga: 'karavan',
  bangku: 'karavan',
  karung: 'karavan',
  palung: 'karavan',
  tuan: 'rumah',
  stor: 'rumah',
  katil: 'rumah',
  telaga: 'kebun',
  kain: 'pasar',
  manuskrip: 'pasar',
  kurma: 'pasar',
  guru: 'rumah_ilmu',
  meja: 'rumah_ilmu',
}

export type StepId = 'tiba' | 'kerja' | 'sewa' | 'alat' | 'catatan'
export const STEPS: StepId[] = ['tiba', 'kerja', 'sewa', 'alat', 'catatan']

const TOOLS: ItemId[] = ['beg', 'kitab', 'pena']

export function stepDone(s: BabState, step: StepId): boolean {
  switch (step) {
    case 'tiba':
      return s.flags.includes('hint')
    case 'kerja':
      return s.water === 'paid'
    case 'sewa':
      return s.flags.includes('rented')
    case 'alat':
      return TOOLS.every((i) => has(s, i))
    case 'catatan':
      return s.notes.includes(FIRST_NOTE.id)
  }
}

export type StepState = 'done' | 'active' | 'locked'

/** Done, the first not done (active), or still ahead (locked). */
export function timeline(s: BabState): { id: StepId; state: StepState }[] {
  let active = false
  return STEPS.map((id) => {
    if (stepDone(s, id)) return { id, state: 'done' }
    if (!active) {
      active = true
      return { id, state: 'active' }
    }
    return { id, state: 'locked' }
  })
}

export interface Objective {
  /** bab1.goal.* in the language files. */
  key: string
  target: TargetId
  done: number
  total: number
}

/** The single objective to show: the next thing to do on the main path. */
export function objective(s: BabState): Objective | null {
  const one = (key: string, target: TargetId): Objective => ({ key, target, done: 0, total: 1 })
  if (!s.flags.includes('hint')) return one('askCaravan', 'penjaga')
  switch (s.water) {
    case 'none':
      return one('meetHost', 'tuan')
    case 'offered':
      return one('takeContainer', 'stor')
    case 'borrowed':
      return one('fill', 'telaga')
    case 'full':
      return one('pour', 'palung')
    case 'poured':
      return one('returnContainer', 'stor')
    case 'returned':
      return one('claim', 'tuan')
  }
  if (!s.flags.includes('rented')) return one('rent', 'tuan')
  if (rented(s) && !s.flags.includes('slept')) return one('sleep', 'katil')
  const tools = TOOLS.filter((i) => has(s, i)).length
  if (tools < TOOLS.length) {
    return { key: 'buyTools', target: has(s, 'beg') ? 'manuskrip' : 'kain', done: tools, total: TOOLS.length }
  }
  const heard = CLUES.filter((c) => s.heard.includes(c.id))
  if (heard.length < CLUES.length) {
    const next = CLUES.find((c) => !s.heard.includes(c.id))!
    return { key: 'hear', target: next.from, done: heard.length, total: CLUES.length }
  }
  if (!s.answered.includes(FIRST_QUESTION.id)) return one('halaqah', 'guru')
  if (!s.notes.includes(FIRST_NOTE.id)) return s.ink < 1 ? one('refill', 'manuskrip') : one('record', 'meja')
  return null
}

/** The small "in hand" line, only when something is carried. */
export function inHand(s: BabState): 'empty' | 'full' | 'sack' | null {
  if (s.sack) return 'sack'
  if (!carryingContainer(s)) return null
  return s.water === 'full' ? 'full' : 'empty'
}
