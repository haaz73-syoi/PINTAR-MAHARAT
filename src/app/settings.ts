/*
 * Everything the Tetapan screen can change (docs/TETAPAN-spesifikasi.md), and the screen being open.
 *
 * `now` is what the game obeys at this moment; `kept` is what was last saved on this device. While the
 * screen is open a change shows at once, is kept by "Simpan Perubahan" and undone by "Batal". The hour,
 * the picture quality and the language live in stores of their own: they are read from there when the
 * screen opens and put back there, so nothing else has to know of this file.
 */
import { create } from 'zustand'
import i18n, { LANGUAGES, type Language } from '../i18n'
import { lookFeel } from '../world/madinah/input'
import { useWorld, type Quality, type TimeMode } from '../world/madinah/worldStore'

export const CATEGORIES = ['audio', 'graphics', 'controls', 'hud', 'game', 'learning', 'language', 'access', 'data'] as const
export type Category = (typeof CATEGORIES)[number]

/** One slider each; `main` lies over all the others. */
export const VOLUMES = ['main', 'music', 'npc', 'nature', 'effects', 'ui', 'quran'] as const
export type VolumeId = (typeof VOLUMES)[number]

export interface Settings {
  volume: Record<VolumeId, number>
  muted: Record<VolumeId, boolean>
  music: boolean
  natureSound: boolean
  steps: boolean
  animals: boolean
  musicInTalk: boolean
  hushForQuran: boolean
  silent: boolean
  cityMusic: boolean

  quality: Quality
  /** auto drops to plain pixels when the game slows down; plain and fine stay as chosen. */
  sharp: 'auto' | 'plain' | 'fine'
  glow: boolean
  time: TimeMode

  /** Camera speed, percent. */
  look: number
  invertY: boolean

  compass: boolean
  map: boolean
  quest: boolean
  quick: boolean
  /** Percent. */
  hudSize: number
  hudAlpha: number
  northUp: boolean

  areaNames: boolean
  controlHint: boolean

  hints: boolean
  pointer: boolean

  language: Language

  calm: boolean
  bigText: boolean
  contrast: boolean
}

export const RANGE = { look: [50, 200], hudSize: [80, 110], hudAlpha: [40, 100] } as const

const DEFAULTS: Settings = {
  volume: { main: 100, music: 40, npc: 90, nature: 80, effects: 75, ui: 60, quran: 100 },
  muted: { main: false, music: false, npc: false, nature: false, effects: false, ui: false, quran: false },
  music: true,
  natureSound: true,
  steps: true,
  animals: true,
  musicInTalk: false,
  hushForQuran: true,
  silent: false,
  cityMusic: true,
  quality: 'auto',
  sharp: 'auto',
  glow: true,
  time: 'auto',
  look: 100,
  invertY: false,
  compass: true,
  map: true,
  quest: true,
  quick: true,
  hudSize: 100,
  hudAlpha: 100,
  northUp: false,
  areaNames: true,
  controlHint: true,
  hints: true,
  pointer: true,
  language: 'ms',
  calm: false,
  bigText: false,
  contrast: false,
}

type Key = keyof Settings

/** What "Tetapan Asal" puts back on each page. The language is a choice, not a default. */
const PAGE: Record<Category, Key[]> = {
  audio: ['volume', 'muted', 'music', 'natureSound', 'steps', 'animals', 'musicInTalk', 'hushForQuran', 'silent', 'cityMusic'],
  graphics: ['quality', 'sharp', 'glow', 'time'],
  controls: ['look', 'invertY'],
  hud: ['compass', 'map', 'quest', 'quick', 'hudSize', 'hudAlpha', 'northUp'],
  game: ['areaNames', 'controlHint'],
  learning: ['hints', 'pointer'],
  language: [],
  access: ['calm', 'bigText', 'contrast'],
  data: [],
}

export const hasDefaults = (page: Category) => PAGE[page].length > 0

function pick(from: Settings, keys: Key[]): Partial<Settings> {
  return Object.fromEntries(keys.map((k) => [k, from[k]]))
}

/* ---------------------------------------------------------------- kept on this device */

const STORE = 'rawi-settings'
/** Kept by their own stores. */
const ELSEWHERE: Key[] = ['quality', 'time', 'language']

const percent = (v: unknown, fallback: number, [lo, hi]: readonly [number, number] = [0, 100]) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v))) : fallback
const yes = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)

/** The saved settings, each one checked: a damaged or older entry falls back to its default. */
export function readSettings(raw: string | null): Settings {
  let s: Record<string, unknown> = {}
  try {
    s = (JSON.parse(raw ?? '{}') as Record<string, unknown> | null) ?? {}
  } catch {
    // Not ours, or cut short: start from the defaults.
  }
  const volume = (s.volume ?? {}) as Record<string, unknown>
  const muted = (s.muted ?? {}) as Record<string, unknown>
  const out = { ...DEFAULTS } as Settings
  for (const k of Object.keys(DEFAULTS) as Key[]) if (typeof DEFAULTS[k] === 'boolean') (out as unknown as Record<string, boolean>)[k] = yes(s[k], DEFAULTS[k] as boolean)
  out.volume = Object.fromEntries(VOLUMES.map((v) => [v, percent(volume[v], DEFAULTS.volume[v])])) as Settings['volume']
  out.muted = Object.fromEntries(VOLUMES.map((v) => [v, yes(muted[v], false)])) as Settings['muted']
  out.look = percent(s.look, DEFAULTS.look, RANGE.look)
  out.hudSize = percent(s.hudSize, DEFAULTS.hudSize, RANGE.hudSize)
  out.hudAlpha = percent(s.hudAlpha, DEFAULTS.hudAlpha, RANGE.hudAlpha)
  out.sharp = s.sharp === 'plain' || s.sharp === 'fine' ? s.sharp : 'auto'
  return out
}

function elsewhere(): Pick<Settings, 'quality' | 'time' | 'language'> {
  const { quality, time } = useWorld.getState()
  const language = (LANGUAGES as readonly string[]).includes(i18n.language) ? (i18n.language as Language) : 'ms'
  return { quality, time, language }
}

function fromDevice(): Settings {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORE)
  } catch {
    // Private mode: nothing is remembered, the defaults serve.
  }
  return { ...readSettings(raw), ...elsewhere() }
}

function toDevice(s: Settings) {
  try {
    localStorage.setItem(STORE, JSON.stringify(s, (k, v) => ((ELSEWHERE as string[]).includes(k) ? undefined : v)))
  } catch {
    // Private mode: the settings hold until the page is closed.
  }
}

/** Puts settings to work where React does not look. */
function apply(s: Settings) {
  const world = useWorld.getState()
  if (world.time !== s.time || world.quality !== s.quality) useWorld.setState({ time: s.time, quality: s.quality })
  if (i18n.language !== s.language) void i18n.changeLanguage(s.language)
  lookFeel.speed = s.look / 100
  lookFeel.invert = s.invertY
  const root = document.documentElement.dataset
  root.calm = String(s.calm)
  root.text = s.bigText ? 'big' : 'plain'
  root.contrast = s.contrast ? 'high' : 'plain'
}

/* ---------------------------------------------------------------- the store */

interface SettingsStore {
  /** The page being read, or null while the screen is closed. */
  page: Category | null
  now: Settings
  kept: Settings
  open: (page?: Category) => void
  turnTo: (page: Category) => void
  /** Leaves the screen; what was not kept is undone. */
  close: () => void
  change: (patch: Partial<Settings>) => void
  keep: () => void
  undo: () => void
  /** The defaults of one page, or of all of them. */
  reset: (page?: Category) => void
}

const first = fromDevice()
apply(first)

/** The button the screen was opened from with the keys, to be given the focus back. */
let opener: HTMLElement | null = null
export const toOpener = () => opener?.focus({ preventScroll: true })

export const useSettings = create<SettingsStore>((set, get) => ({
  page: null,
  now: first,
  kept: first,
  open: (page = 'audio') => {
    const at = document.activeElement
    opener = at instanceof HTMLElement && at.matches(':focus-visible') ? at : null
    const fresh = { ...get().kept, ...elsewhere() }
    set({ page, now: fresh, kept: fresh })
  },
  turnTo: (page) => set({ page }),
  close: () => {
    get().undo()
    set({ page: null })
  },
  change: (patch) => {
    const now = { ...get().now, ...patch }
    set({ now })
    apply(now)
  },
  keep: () => {
    const { now } = get()
    toDevice(now)
    useWorld.getState().setTime(now.time)
    useWorld.getState().setQuality(now.quality)
    set({ kept: now })
  },
  undo: () => {
    const { kept } = get()
    set({ now: kept })
    apply(kept)
  },
  reset: (page) => get().change(pick(DEFAULTS, page ? PAGE[page] : CATEGORIES.flatMap((c) => PAGE[c]))),
}))

const same = (a: Settings, b: Settings) => a === b || JSON.stringify(a) === JSON.stringify(b)
/** Something was changed and not kept yet. */
export const isDirty = (s: Pick<SettingsStore, 'now' | 'kept'>) => !same(s.now, s.kept)

/** For the keys of the game, which must rest while the screen is open. */
export const settingsOpen = () => useSettings.getState().page !== null

/** One setting, followed. */
export const useSetting = <K extends Key>(key: K): Settings[K] => useSettings((s) => s.now[key])

const wantsLess = window.matchMedia('(prefers-reduced-motion: reduce)')
/** True when things should keep still: asked for in Tetapan, or by the device itself. */
export const lessMotion = () => wantsLess.matches || useSettings.getState().now.calm
export const useLessMotion = () => useSettings((s) => s.now.calm) || wantsLess.matches

// Test builds only: lets the picture scripts open the screen and read what it holds.
if (import.meta.env.VITE_USE_EMULATORS === '1') {
  ;(window as unknown as { __rawiSettings?: typeof useSettings }).__rawiSettings = useSettings
}
