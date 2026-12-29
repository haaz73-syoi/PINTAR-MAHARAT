/*
 * Madinah, Bab 1: "Hari Pertama Seorang Musafir" (the owner's brief, 17 Dec 2026).
 * The traveller arrives with nothing, earns a first wage carrying water for the caravan
 * horses, rents a room, buys a bag, a blank book and a pen, and records a first note.
 *
 * Pure game rules: every action takes the saved state and returns the next state, or a
 * reason it cannot happen. Nothing here touches the world, the screen or the network, so
 * every rule can be tested on its own (tests/bab1.state.test.ts). One saved document per
 * character holds all of it, so a wage and the step that earns it are written together:
 * a refresh can never pay twice.
 *
 * Prices are gameplay prices, not historical ones (the owner's brief).
 */

/** Things that can be bought and owned. The pen comes with a starter set of ink. */
export type ItemId = 'beg' | 'kitab' | 'pena'
export const ITEMS: ItemId[] = ['beg', 'kitab', 'pena']

/** Gameplay prices in dinar. */
export const PRICE = {
  sewa: 3, // one night in the guesthouse room
  beg: 3,
  kitab: 3,
  pena: 2, // reed pen with a starter set of ink
  dakwat: 1, // refill the inkwell
} as const

export const WAGE = {
  air: 12, // water for the caravan horses (the first job)
  karung: 4, // a sack of dates from the caravan to the date stall (any day, needs no money)
} as const

export const ENERGY_MAX = 100
/** The caravan bench lets a traveller rest without paying, up to this much. */
export const BENCH_ENERGY = 60
/** Filling, pouring or carrying a sack. */
export const WORK_ENERGY = 5
/** Charges of ink in a full inkwell: one new note uses one. */
export const INK_MAX = 5

/**
 * The water job, in order:
 * none → offered (the host asks) → borrowed (the empty container, from the store room)
 * → full (at the well) → poured (into the horses' trough) → returned (container back) → paid.
 */
export type WaterStep = 'none' | 'offered' | 'borrowed' | 'full' | 'poured' | 'returned' | 'paid'
export const WATER_STEPS: WaterStep[] = ['none', 'offered', 'borrowed', 'full', 'poured', 'returned', 'paid']

/** Things that happened once: the caravan's hint, a first rent and a first night's sleep. */
export type Flag = 'hint' | 'rented' | 'slept'

/** Where the traveller wakes after a reload: the caravan ground, or the rented room after sleeping there. */
export type Spawn = 'kafilah' | 'rumah'

export interface BabState {
  dinar: number
  /** 0..100: running and work use it; it never stops walking, working or learning. */
  energy: number
  /** The day number: it moves on only when the traveller chooses to sleep. */
  day: number
  /** The room is rented while day < rentUntil. */
  rentUntil: number
  items: ItemId[]
  ink: number
  water: WaterStep
  /** Carrying a sack of dates (the job that needs no money); sackDay: the day it was last paid. */
  sack: boolean
  sackDay: number
  flags: Flag[]
  /** Clues heard (no tools needed to hear them). */
  heard: string[]
  /** Halaqah questions answered correctly. */
  answered: string[]
  /** Notes recorded in the Kitab Jejak Sanad. */
  notes: string[]
  spawn: Spawn
}

export function newState(): BabState {
  return {
    dinar: 0,
    energy: ENERGY_MAX,
    day: 1,
    rentUntil: 0,
    items: [],
    ink: 0,
    water: 'none',
    sack: false,
    sackDay: 0,
    flags: [],
    heard: [],
    answered: [],
    notes: [],
    spawn: 'kafilah',
  }
}

/** Why an action cannot happen now (each has a message: bab1.why.* in the language files). */
export type Why =
  | 'noMoney'
  | 'owned'
  | 'emptyContainer'
  | 'notCarrying'
  | 'handsFull'
  | 'notDone'
  | 'alreadyPaid'
  | 'notRented'
  | 'alreadyRented'
  | 'noPen'
  | 'noBook'
  | 'noInk'
  | 'inkFull'
  | 'notReady'
  | 'doneToday'
  | 'rested'

export type Result = { ok: true; state: BabState } | { ok: false; why: Why }

const ok = (state: BabState): Result => ({ ok: true, state })
const no = (why: Why): Result => ({ ok: false, why })
const add = <T,>(list: T[], v: T) => (list.includes(v) ? list : [...list, v])

export const has = (s: BabState, item: ItemId) => s.items.includes(item)
export const rented = (s: BabState) => s.day < s.rentUntil
/** The water container is in the traveller's hands. */
export const carryingContainer = (s: BabState) => s.water === 'borrowed' || s.water === 'full' || s.water === 'poured'
export const handsFull = (s: BabState) => carryingContainer(s) || s.sack
/** Running is slower with a full container (no spilling, no timer: just a little slower). */
export const heavy = (s: BabState) => s.water === 'full' || s.sack

/* ---------------------------------------------------------------- arriving */

/** The caravan's keeper points the way to the guesthouse (free). */
export function askCaravan(s: BabState): Result {
  return ok({ ...s, flags: add(s.flags, 'hint') })
}

/** Rest on the caravan's bench: free, up to 60. */
export function restOnBench(s: BabState): Result {
  if (s.energy >= BENCH_ENERGY) return no('rested')
  return ok({ ...s, energy: BENCH_ENERGY })
}

/**
 * Coming into the world (after loading): the traveller starts with empty hands. A container
 * still in hand goes back to the guesthouse store room (after pouring, the work counts as done
 * and only the wage is left); a sack goes back to the caravan and can be taken again today.
 */
export function arrive(s: BabState): BabState {
  const container = carryingContainer(s)
  if (!container && !s.sack) return s
  return { ...s, water: container ? (s.water === 'poured' ? 'returned' : 'offered') : s.water, sack: false }
}

/* ---------------------------------------------------------------- the water job */

/** The host offers the job: no rent, no bag, no horse needed. */
export function acceptWaterJob(s: BabState): Result {
  if (s.water !== 'none') return no('notReady')
  return ok({ ...s, flags: add(s.flags, 'hint'), water: 'offered' })
}

/** Take the empty clay container from the store room (carried by hand, no bag needed). */
export function takeContainer(s: BabState): Result {
  if (s.water !== 'offered') return no('notReady')
  if (s.sack) return no('handsFull')
  return ok({ ...s, water: 'borrowed' })
}

/** Fill it at the well: the only water source. */
export function fillAtWell(s: BabState): Result {
  if (!carryingContainer(s)) return no('notCarrying')
  if (s.water === 'full') return no('notReady')
  return ok({ ...s, water: 'full', energy: Math.max(0, s.energy - WORK_ENERGY) })
}

/** Pour it into the horses' trough. Without water there is nothing to pour. */
export function pourIntoTrough(s: BabState): Result {
  if (!carryingContainer(s)) return no('notCarrying')
  if (s.water !== 'full') return no('emptyContainer')
  return ok({ ...s, water: 'poured', energy: Math.max(0, s.energy - WORK_ENERGY) })
}

/**
 * Put the container back in the store room. After pouring, the work is done; before
 * pouring, the job simply goes back to "offered" (it can be taken again).
 */
export function returnContainer(s: BabState): Result {
  if (!carryingContainer(s)) return no('notCarrying')
  return ok({ ...s, water: s.water === 'poured' ? 'returned' : 'offered' })
}

/** The wage, only once the container is back; never twice. */
export function claimWaterWage(s: BabState): Result {
  if (s.water === 'paid') return no('alreadyPaid')
  if (s.water !== 'returned') return no('notDone')
  return ok({ ...s, water: 'paid', dinar: s.dinar + WAGE.air })
}

/* ---------------------------------------------------------------- the job that needs no money */

/** Take a sack of dates at the caravan ground: once a day. */
export function takeSack(s: BabState): Result {
  if (s.sackDay === s.day) return no('doneToday')
  if (handsFull(s)) return no('handsFull')
  return ok({ ...s, sack: true })
}

/** Deliver it to the date stall: paid on delivery. */
export function deliverSack(s: BabState): Result {
  if (!s.sack) return no('notCarrying')
  return ok({ ...s, sack: false, sackDay: s.day, dinar: s.dinar + WAGE.karung, energy: Math.max(0, s.energy - WORK_ENERGY) })
}

/* ---------------------------------------------------------------- room and sleep */

/** One night's rent: the price and length are shown before the player confirms. */
export function rentRoom(s: BabState): Result {
  if (rented(s)) return no('alreadyRented')
  if (s.dinar < PRICE.sewa) return no('noMoney')
  return ok({ ...s, dinar: s.dinar - PRICE.sewa, rentUntil: s.day + 1, flags: add(s.flags, 'rented') })
}

/**
 * Sleep in the rented bed: full energy, the next day, and the room becomes the place to
 * wake after a reload. The rented night is used up; nothing owned or written is lost.
 */
export function sleep(s: BabState): Result {
  if (!rented(s)) return no('notRented')
  return ok({ ...s, energy: ENERGY_MAX, day: s.day + 1, flags: add(s.flags, 'slept'), spawn: 'rumah' })
}

/* ---------------------------------------------------------------- shops */

/** Buy a bag, a blank book, or a reed pen with a starter set of ink. A bag needs no bag. */
export function buy(s: BabState, item: ItemId): Result {
  if (has(s, item)) return no('owned')
  const price = PRICE[item]
  if (s.dinar < price) return no('noMoney')
  return ok({ ...s, dinar: s.dinar - price, items: [...s.items, item], ink: item === 'pena' ? INK_MAX : s.ink })
}

/** Refill the inkwell at the stationery stall. */
export function refillInk(s: BabState): Result {
  if (!has(s, 'pena')) return no('noPen')
  if (s.ink >= INK_MAX) return no('inkFull')
  if (s.dinar < PRICE.dakwat) return no('noMoney')
  return ok({ ...s, dinar: s.dinar - PRICE.dakwat, ink: INK_MAX })
}

/* ---------------------------------------------------------------- learning */

/** Hear a clue: anyone may listen, with or without a pen. */
export function hear(s: BabState, clue: string): Result {
  return ok({ ...s, heard: add(s.heard, clue) })
}

/** A correct answer in the halaqah (a wrong one changes nothing and costs nothing). */
export function confirmAnswer(s: BabState, question: string): Result {
  return ok({ ...s, answered: add(s.answered, question) })
}

/**
 * Record a note: needs the book, the pen and one charge of ink. Writing a note already in
 * the book again costs nothing; reading never does. Running out of ink loses nothing.
 */
export function record(s: BabState, note: string): Result {
  if (s.notes.includes(note)) return ok(s)
  if (!has(s, 'kitab')) return no('noBook')
  if (!has(s, 'pena')) return no('noPen')
  if (s.ink < 1) return no('noInk')
  return ok({ ...s, notes: [...s.notes, note], ink: s.ink - 1 })
}

/* ---------------------------------------------------------------- energy while moving */

/** Energy used per second of running. */
export const RUN_DRAIN = 1.2

/** Running for dt seconds: energy goes down, never below zero (0 only stops running). */
export function afterRunning(energy: number, dt: number) {
  return Math.max(0, energy - RUN_DRAIN * dt)
}

/** Energy won back per second of walking or standing (one point every two seconds). */
export const REST_GAIN = 0.5

/**
 * Walking or standing for dt seconds: energy comes back slowly, but only up to the bench's
 * level (owner, 21 Dec 2026). A full 100 still needs a night in the rented room.
 */
export function afterResting(energy: number, dt: number) {
  if (energy >= BENCH_ENERGY) return energy
  return Math.min(BENCH_ENERGY, energy + REST_GAIN * dt)
}

/** Out of breath at zero, the traveller walks until this much has come back (ten seconds). */
export const BREATH = 5

/**
 * Too tired to run? Yes at zero, and then until there is breath again: one step of walking already
 * wins a crumb of energy back, and that crumb must not start the running anew.
 */
export function outOfBreath(tired: boolean, energy: number) {
  return energy <= 0 || (tired && energy < BREATH)
}

/* ---------------------------------------------------------------- reading saved data */

const int = (v: unknown, lo: number, hi: number, d: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d
const strings = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : [])

/** A saved document, checked field by field (anything odd falls back to the start values). */
export function fromSaved(raw: Record<string, unknown> | null | undefined): BabState {
  const d = newState()
  if (!raw) return d
  return {
    dinar: int(raw.dinar, 0, 9999, d.dinar),
    energy: int(raw.energy, 0, ENERGY_MAX, d.energy),
    day: int(raw.day, 1, 9999, d.day),
    rentUntil: int(raw.rentUntil, 0, 9999, d.rentUntil),
    items: strings(raw.items, 16).filter((x): x is ItemId => (ITEMS as string[]).includes(x)),
    ink: int(raw.ink, 0, INK_MAX, d.ink),
    water: WATER_STEPS.includes(raw.water as WaterStep) ? (raw.water as WaterStep) : d.water,
    sack: raw.sack === true,
    sackDay: int(raw.sackDay, 0, 9999, d.sackDay),
    flags: strings(raw.flags, 16).filter((x): x is Flag => ['hint', 'rented', 'slept'].includes(x)),
    heard: strings(raw.heard, 20),
    answered: strings(raw.answered, 20),
    notes: strings(raw.notes, 50),
    spawn: raw.spawn === 'rumah' ? 'rumah' : 'kafilah',
  }
}
