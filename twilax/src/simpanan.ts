/*
 * Where the Twilax edition keeps a player's journey: one Twilax save per character, holding all that
 * Firestore holds for it on our own site. Twilax itself takes it to the player's other devices.
 *
 * Everything is read before the game opens (src/main.ts) and served from memory afterwards. A save that
 * is there but cannot be opened is never written over: that character is played without saving.
 */
import { twilax, TwilaxError } from '@twilax/sdk'
import type { HeroId, HeroSave } from '../../src/firebase/heroes'
import { nota } from './nota'

/** Raise it when an older edition could not read what is saved from now on. */
const FORMAT = 1
const HEROES: readonly HeroId[] = ['hamzah', 'idris', 'umar', 'asiah']

export interface Rekod {
  hero?: Omit<HeroSave, 'id' | 'startedAt' | 'lastPlayedAt'> & { startedAt: number; lastPlayedAt: number }
  /** Madinah, Bab 1: the state with its `rev`, as on our own site. */
  bab?: Record<string, unknown>
  /** The journey through the seven cities, likewise. */
  misi?: Record<string, unknown>
}

interface Slot {
  rekod: Rekod
  /** May be written. False: what is saved could not be opened, or nothing here can keep a save. */
  boleh: boolean
}

const slots = new Map<HeroId, Slot>()
/** Older Twilax apps have only the small store. */
let small = false
/** Something was there and is lost for good: said once, at the start. */
export let rosak = false

const codeOf = (e: unknown) => (e instanceof TwilaxError ? e.code : '')

async function read(id: HeroId): Promise<Slot> {
  let text: string | null = null
  try {
    text = (await twilax.saves.get(id, { maxFormat: FORMAT }))?.text() ?? null
  } catch (e) {
    const code = codeOf(e)
    if (code === 'damaged') {
      rosak = true
      return { rekod: {}, boleh: true }
    }
    // Too new, or no answer: the save is still good, so it is left alone.
    if (code !== 'not_supported') return { rekod: {}, boleh: false }
    small = true
    try {
      text = await twilax.storage.get(`simpanan-${id}`)
    } catch {
      return { rekod: {}, boleh: false }
    }
  }
  if (text === null) return { rekod: {}, boleh: true }
  try {
    const rekod: unknown = JSON.parse(text)
    if (rekod && typeof rekod === 'object') return { rekod, boleh: true }
  } catch {
    // Not what this game wrote: leave it where it is.
  }
  return { rekod: {}, boleh: false }
}

export async function bacaSimpanan() {
  await Promise.all(HEROES.map(async (id) => slots.set(id, await read(id))))
}

const slotOf = (id: HeroId) => slots.get(id) ?? { rekod: {}, boleh: false }
export const rekodOf = (id: HeroId): Rekod => slotOf(id).rekod
export const boleh = (id: HeroId) => slotOf(id).boleh
/** The characters whose journey has begun, or whose save is there but shut. */
export const bermula = () => HEROES.filter((id) => slotOf(id).rekod.hero)

/** One write at a time for each character: Bab 1 and the missions share its save. */
const queues = new Map<HeroId, Promise<void>>()

/** The last write did not go through (a full phone, saves switched off): said once, until one does again. */
let gagal = false

/**
 * Changes part of a character's save. What cannot be kept just now is played on from memory, and goes
 * along with the next write.
 */
export function tulis(id: HeroId, part: Partial<Rekod>): Promise<void> {
  const job = (queues.get(id) ?? Promise.resolve()).then(async () => {
    const slot = { ...slotOf(id), rekod: { ...slotOf(id).rekod, ...part } }
    slots.set(id, slot)
    if (!slot.boleh) return
    const text = JSON.stringify(slot.rekod)
    try {
      if (small) await twilax.storage.set(`simpanan-${id}`, text)
      else await twilax.saves.put(id, text, { format: FORMAT })
      gagal = false
    } catch {
      if (!gagal) void nota('twilax.gagal')
      gagal = true
    }
  })
  queues.set(id, job)
  return job
}

/** Resolves when every write asked for so far has ended. */
export const semuaDitulis = () => Promise.all(queues.values())
