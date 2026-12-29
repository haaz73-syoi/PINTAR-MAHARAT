/*
 * Bab 1 while playing: the saved state of the active character, the panel that is open,
 * the thing within reach, the hint level and short messages.
 *
 * Saving: one Firestore document per character (src/firebase/bab1.ts). Every action that
 * changes the state is written at once, one write at a time, each with rev + 1. Energy
 * changes every frame while running, so it is written only with the next action, every
 * 45 seconds if it changed, and when the tab is hidden or the world closes: never every frame.
 * A write that fails (another tab, no connection) reloads the saved state.
 */
import { create } from 'zustand'
import { useSettings } from '../../../app/settings'
import type { HeroId } from '../../../firebase/heroes'
import { kini } from '../../kota/kini'
import { questNear } from '../mounts'
import { input, setPaused } from '../input'
import { teleport } from '../playerState'
import { live } from './live'
import { LAYOUT, type TownZone } from '../layout'
import { useWorldReady } from '../ready'
import { GUESTHOUSE, PLACES, placeOf, wakeSpot } from './places'
import { TARGET_ZONE, objective, type TargetId } from './plan'
import * as R from './state'

type Status = 'off' | 'loading' | 'ready' | 'local'
export type Panel = null | 'timeline' | 'kitab' | 'barang' | 'talk'

export interface Toast {
  /** A key under bab1.* in the language files (done.*, why.*, save.*). */
  key: string
  params?: Record<string, string | number>
  tone: 'good' | 'bad'
  at: number
}

interface Bab1Store {
  status: Status
  uid: string | null
  hero: HeroId | null
  state: R.BabState
  rev: number
  /** The person or thing within reach (the E / tap prompt). */
  prompt: TargetId | null
  panel: Panel
  /** Who the talk panel is with. */
  target: TargetId | null
  /** 0 none, 1 the area is marked, 2 the person or thing is marked. For the objective `hintFor`. */
  hint: 0 | 1 | 2
  hintFor: string | null
  toast: Toast | null
  /** When the traveller last went to sleep (the screen fades). */
  sleptAt: number
  start: (uid: string | null, hero: HeroId) => Promise<void>
  stop: () => void
  /** Runs one rule; on success the new state is shown and saved, otherwise the reason is shown. */
  act: (rule: (s: R.BabState) => R.Result, done?: string, params?: Toast['params']) => boolean
  interact: (id: TargetId) => void
  setPrompt: (id: TargetId | null) => void
  open: (panel: Exclude<Panel, null>, target?: TargetId) => void
  close: () => void
  nextHint: () => void
  say: (key: string, tone?: Toast['tone'], params?: Toast['params']) => void
}

type BabModule = typeof import('../../../firebase/bab1')
let mod: Promise<BabModule> | null = null
const babModule = () => (mod ??= import('../../../firebase/bab1'))

/** Bumped on every start/stop, so a load that finishes late is ignored. */
let session = 0
let saving = false
let dirty = false
let savedEnergy = -1

/** The running values (energy, the load in hand) follow the state. */
function syncLive(s: R.BabState, active: boolean) {
  live.active = active
  live.energy = s.energy
  live.heavy = R.heavy(s)
  questNear.handsFull = R.handsFull(s)
}

/** Run once the world is on screen (now, if it already is). */
function whenWorldReady(fn: () => void) {
  if (useWorldReady.getState().ready) return fn()
  const stop = useWorldReady.subscribe((w) => {
    if (!w.ready) return
    stop()
    fn()
  })
}

export const useBab1 = create<Bab1Store>((set, get) => {
  async function flush() {
    const { uid, hero, status } = get()
    if (!uid || !hero || status !== 'ready') return
    if (saving) {
      dirty = true
      return
    }
    saving = true
    const mine = session
    try {
      do {
        dirty = false
        const state = { ...get().state, energy: Math.round(live.energy) }
        const rev = get().rev + 1
        const m = await babModule()
        await m.saveBab(uid, hero, state, rev)
        if (mine !== session) return
        savedEnergy = state.energy
        set({ rev, state: { ...get().state, energy: state.energy } })
      } while (dirty)
    } catch {
      if (mine !== session) return
      // Another tab moved on, or the connection dropped: take what is saved.
      try {
        const m = await babModule()
        const saved = await m.loadBab(uid, hero)
        if (mine !== session) return
        if (saved) {
          set({ state: saved.state, rev: saved.rev })
          syncLive(saved.state, true)
        }
      } catch {
        // Still offline: the next action tries again.
      }
      get().say('save.failed', 'bad')
    } finally {
      if (mine === session) saving = false
    }
  }

  return {
    status: 'off',
    uid: null,
    hero: null,
    state: R.newState(),
    rev: 0,
    prompt: null,
    panel: null,
    target: null,
    hint: 0,
    hintFor: null,
    toast: null,
    sleptAt: 0,

    start: async (uid, hero) => {
      const mine = ++session
      saving = false
      dirty = false
      set({ status: 'loading', uid, hero, panel: null, target: null, prompt: null, hint: 0, hintFor: null })
      if (!uid) {
        // Without an account nothing is saved (the world can still be walked).
        const state = R.newState()
        set({ status: 'local', state, rev: 0 })
        syncLive(state, true)
        return
      }
      try {
        const m = await babModule()
        const saved = await m.loadBab(uid, hero)
        if (mine !== session) return
        // A character that has not reached Bab 1 starts it now; older saves are left as they are.
        const loaded = saved?.state ?? R.newState()
        // Hands are empty on arrival: anything still carried goes back where it was taken.
        const state = R.arrive(loaded)
        set({ status: 'ready', state, rev: saved?.rev ?? 0 })
        savedEnergy = state.energy
        syncLive(state, true)
        if (state.spawn === 'rumah' && !kini.kota) teleport.to = wakeSpot()
        if (!saved || state !== loaded) void flush()
        if (state !== loaded) {
          const key = loaded.sack ? 'arrive.sack' : 'arrive.container'
          // Said once the loading screen is gone, so it is seen.
          whenWorldReady(() => {
            if (mine === session) get().say(key, 'good')
          })
        }
      } catch {
        if (mine !== session) return
        // Could not read the save: play on without writing, so nothing saved is overwritten.
        const state = R.newState()
        set({ status: 'local', state, rev: 0 })
        syncLive(state, true)
        get().say('save.offline', 'bad')
      }
    },

    stop: () => {
      if (get().status === 'ready' && Math.round(live.energy) !== savedEnergy) void flush()
      session++
      live.active = false
      live.heavy = false
      questNear.handsFull = false
      questNear.bab1 = Infinity
      if (get().panel) setPaused(false)
      set({ status: 'off', panel: null, target: null, prompt: null })
    },

    act: (rule, done, params) => {
      const { status } = get()
      if (status !== 'ready' && status !== 'local') return false
      const current = { ...get().state, energy: Math.round(live.energy) }
      const res = rule(current)
      if (!res.ok) {
        get().say(`why.${res.why}`, 'bad')
        return false
      }
      set({ state: res.state })
      syncLive(res.state, true)
      if (done) get().say(`done.${done}`, 'good', params)
      if (done === 'bought') live.soldBy = get().target
      void flush()
      return true
    },

    interact: (id) => {
      const { act, state, open } = get()
      switch (id) {
        case 'bangku':
          act(R.restOnBench, 'rest', { n: R.BENCH_ENERGY })
          return
        case 'karung':
          act(R.takeSack, 'sackTaken')
          return
        case 'telaga':
          act(R.fillAtWell, 'filled')
          return
        case 'palung':
          act(R.pourIntoTrough, 'poured')
          return
        case 'stor':
          if (state.water === 'offered') act(R.takeContainer, 'containerTaken')
          else if (R.carryingContainer(state)) act(R.returnContainer, state.water === 'poured' ? 'containerReturned' : 'containerBack')
          else get().say(state.water === 'none' ? 'why.askHost' : 'why.storEmpty', 'bad')
          return
        default:
          open('talk', id)
      }
    },

    setPrompt: (prompt) => {
      if (get().prompt !== prompt) set({ prompt })
    },

    open: (panel, target) => {
      setPaused(true)
      input.interact = false
      set({ panel, target: target ?? null })
    },

    close: () => {
      setPaused(false)
      input.interact = false
      set({ panel: null, target: null })
    },

    nextHint: () => {
      const goal = objective(get().state)
      if (!goal) return
      const key = `${goal.key}:${goal.target}`
      const level = get().hintFor === key ? get().hint : 0
      set({ hintFor: key, hint: level >= 2 ? 2 : ((level + 1) as 1 | 2) })
    },

    say: (key, tone = 'good', params) => set({ toast: { key, tone, params, at: performance.now() } }),
  }
})

/** Energy shown on screen follows running (once a second), and is saved now and then. */
export function watchEnergy() {
  let last = 0
  let toldTired = 0
  const tick = window.setInterval(() => {
    const st = useBab1.getState()
    if (st.status !== 'ready' && st.status !== 'local') return
    // Running is refused at zero energy: say why (not more than every ten seconds).
    if (live.tiredAt > toldTired + 10_000 && performance.now() - live.tiredAt < 1500) {
      toldTired = live.tiredAt
      st.say('why.tired', 'bad')
    }
    const e = Math.round(live.energy)
    if (e !== st.state.energy) useBab1.setState({ state: { ...st.state, energy: e } })
    last += 1
    if (last >= 45 && st.status === 'ready' && e !== savedEnergy) {
      last = 0
      void useBab1.getState().act((s) => ({ ok: true, state: s }))
    }
  }, 1000)
  const hide = () => {
    const st = useBab1.getState()
    if (document.visibilityState === 'hidden' && st.status === 'ready' && Math.round(live.energy) !== savedEnergy) {
      st.act((s) => ({ ok: true, state: s }))
    }
  }
  document.addEventListener('visibilitychange', hide)
  return () => {
    window.clearInterval(tick)
    document.removeEventListener('visibilitychange', hide)
  }
}

/** The active hint for the current objective (it resets when the objective moves on); none if Tetapan has them off. */
export function activeHint(s: Pick<Bab1Store, 'state' | 'hint' | 'hintFor'>) {
  const goal = objective(s.state)
  if (!goal || !useSettings.getState().now.hints || s.hintFor !== `${goal.key}:${goal.target}`) return { goal, level: 0 as const }
  return { goal, level: s.hint }
}

/**
 * What the map shows for the hint: the first hint a circle round the area, the second a pin
 * on the person or thing itself. Nothing else is marked.
 */
export function hintMark(s: Pick<Bab1Store, 'state' | 'hint' | 'hintFor'>): { x: number; z: number; r: number; pin: boolean } | null {
  const { goal, level } = activeHint(s)
  if (!goal || level === 0 || kini.kota) return null
  const p = placeOf(goal.target)
  if (level === 2) return { x: p.x, z: p.z, r: 0, pin: true }
  const zone = TARGET_ZONE[goal.target]
  if (zone === 'rumah') return { x: GUESTHOUSE.x, z: GUESTHOUSE.z, r: 14, pin: false }
  const r = LAYOUT.zones[zone as TownZone]
  return { x: r.x, z: r.z, r: Math.min(r.w, r.h) / 2, pin: false }
}

// Test builds only: read and drive Bab 1 from the browser tests.
if (import.meta.env.VITE_USE_EMULATORS === '1') {
  ;(window as unknown as { __rawiBab1?: typeof useBab1 }).__rawiBab1 = useBab1
  ;(window as unknown as { __rawiBab1Places?: unknown }).__rawiBab1Places = { places: PLACES, wake: wakeSpot() }
  ;(window as unknown as { __rawiBab1Sync?: () => void }).__rawiBab1Sync = () => syncLive(useBab1.getState().state, true)
}
