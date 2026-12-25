import type { PlaceId } from '../kota/kota'

/*
 * The journey through the seven cities, as plain rules (no screen, no network): what has been found,
 * what the teacher has accepted, and which city that opens. The order is the owner's (RAWI-Prompt):
 * three missions to a city, taken one after another: easy, medium, hard. What a resident tells may be
 * gathered early, in any order; a mission's lesson waits for the one before it.
 */
export const JOURNEY = ['madinah', 'kufah', 'makkah', 'basrah', 'damsyik', 'fustat', 'baghdad'] as const satisfies readonly PlaceId[]
/** The main road ends at Fustat; Baghdad is a chapter for those who want it. */
export const OPTIONAL: PlaceId = 'baghdad'

const CODES: Record<PlaceId, string> = { madinah: 'MD', kufah: 'KF', makkah: 'MK', basrah: 'BS', damsyik: 'DS', fustat: 'FS', baghdad: 'BG' }
export const missionsOf = (city: PlaceId) => [1, 2, 3].map((n) => `${CODES[city]}-${n}`)
export const cityOf = (mission: string) => JOURNEY.find((c) => mission.startsWith(CODES[c]))!
/** 1 easy, 2 medium, 3 hard: a property of the mission, never something to choose. */
export const tierOf = (mission: string) => Number(mission.slice(-1)) as 1 | 2 | 3
export const MISSIONS = JOURNEY.flatMap(missionsOf)

/** a, b: the two discoveries. bantu: the teacher's request. ajar: the lesson. 1, 2: the two games of Tasmi'. */
export const STEPS = ['a', 'b', 'bantu', 'ajar', '1', '2'] as const
export type Step = (typeof STEPS)[number]

export interface MisiState {
  /** Where the traveller last was. */
  city: PlaceId
  /** Steps taken: "MD-1.a". */
  steps: string[]
  /** Missions whose work the teacher has accepted. */
  done: string[]
  /** Place histories read (H01 to H48); they never count towards anything. */
  stories: string[]
  /** Things half done: what a search has turned up, what lies on the teacher's table. By step. */
  draft: Record<string, unknown>
  /** What the traveller made, as the teacher accepted it. By mission. */
  works: Record<string, unknown>
}

export const newState = (): MisiState => ({ city: 'madinah', steps: [], done: [], stories: [], draft: {}, works: {} })

const strings = (v: unknown, known: (s: string) => boolean) => (Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && known(s)))] : [])
const packed = (v: unknown): Record<string, unknown> => {
  try {
    const o: unknown = JSON.parse(String(v))
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
const isStep = (s: string) => {
  const [m, step] = s.split('.')
  return MISSIONS.includes(m) && (STEPS as readonly string[]).includes(step)
}

/** A save as read: anything unknown or damaged in it is left out, never fatal. */
export function fromSaved(data: Record<string, unknown>): MisiState {
  const done = strings(data.done, (s) => MISSIONS.includes(s))
  const city = JOURNEY.find((c) => c === data.city) ?? 'madinah'
  const state = { city, steps: strings(data.steps, isStep), done, stories: strings(data.stories, (s) => /^H\d\d$/.test(s)), draft: packed(data.draft), works: packed(data.works) }
  return cityOpen(state, city) ? state : { ...state, city: 'madinah' }
}
/** The database takes no more than this (firestore.rules). */
const DRAFT_ROOM = 4000
/** As written: the two loose records travel as text, so the database can limit their length. */
export function toSaved(s: MisiState) {
  // Half-done things are dropped, oldest first, rather than ever have the whole save refused.
  let draft = Object.entries(s.draft)
  while (JSON.stringify(Object.fromEntries(draft)).length > DRAFT_ROOM) draft = draft.slice(1)
  return { ...s, draft: JSON.stringify(Object.fromEntries(draft)), works: JSON.stringify(s.works) }
}

export const has = (s: MisiState, mission: string, step: Step) => s.done.includes(mission) || s.steps.includes(`${mission}.${step}`)
/** The mission under way in a city: the first the teacher has not accepted yet. */
export const missionIn = (s: MisiState, city: PlaceId) => missionsOf(city).find((m) => !s.done.includes(m)) ?? null
export const cityDone = (s: MisiState, city: PlaceId) => missionIn(s, city) === null
/** A city opens when the one before it is complete, and stays open. */
export function cityOpen(s: MisiState, city: PlaceId) {
  const i = JOURNEY.indexOf(city)
  return i <= 0 || cityDone(s, JOURNEY[i - 1])
}
/** The mission before this one in the same city is done. */
export const active = (s: MisiState, mission: string) => missionIn(s, cityOf(mission)) === mission

/** What a mission is waiting for. */
export function nextStep(s: MisiState, mission: string): Step | null {
  if (s.done.includes(mission)) return null
  return STEPS.find((step) => !has(s, mission, step)) ?? null
}

/** Whether a step may be taken now. Discoveries: always. The rest: in their order, in the mission under way. */
export function may(s: MisiState, mission: string, step: Step) {
  if (has(s, mission, step)) return false
  if (step === 'a' || step === 'b') return true
  return active(s, mission) && STEPS.slice(0, STEPS.indexOf(step)).every((before) => has(s, mission, before))
}

/** Takes a step. The second game accepted completes the mission; `work` is what was made. */
export function take(s: MisiState, mission: string, step: Step, work?: unknown): MisiState {
  if (!may(s, mission, step)) return s
  const key = `${mission}.${step}`
  const draft = { ...s.draft }
  delete draft[key]
  if (step === 'b') delete draft[`${mission}.iring`]
  const steps = [...s.steps, key]
  const works = work === undefined ? s.works : { ...s.works, [mission]: work }
  return { ...s, steps, draft, works, done: step === '2' ? [...s.done, mission] : s.done }
}

export const keep = (s: MisiState, key: string, value: unknown): MisiState => {
  const draft = { ...s.draft }
  if (value === undefined) delete draft[key]
  else draft[key] = value
  return { ...s, draft }
}

export const read = (s: MisiState, story: string): MisiState => (s.stories.includes(story) ? s : { ...s, stories: [...s.stories, story] })
