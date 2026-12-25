/*
 * The journey while playing: the character's saved state, what is within reach, and the panel open.
 *
 * Saving works as in Bab 1: one Firestore document per character (src/firebase/misi.ts), one write at
 * a time, each with rev + 1. A step taken is written at once; work lying on a table is written when the
 * hands have been still for a moment, or as the table is left. A write that fails (another tab, no
 * connection) takes what is saved.
 */
import { create } from 'zustand'
import type { HeroId } from '../../firebase/heroes'
import type { PlaceId } from '../kota/kota'
import { input, setPaused } from '../madinah/input'
import { cityOpen, newState, type MisiState } from './keadaan'

/**
 * For looking round before the missions are done (?buka=semua): every city may be visited, and nothing
 * is written, so no save is touched. It opens no locked lesson and gives nothing away.
 */
export const PREVIEW = new URLSearchParams(window.location.search).get('buka') === 'semua'

export type Panel = { kind: 'rantau' }

interface MisiStore {
  /** local: played without saving (no account, no connection, or a preview). */
  status: 'off' | 'loading' | 'ready' | 'local'
  uid: string | null
  hero: HeroId | null
  state: MisiState
  rev: number
  /** What E would do here: a target's id, or null. */
  prompt: string | null
  panel: Panel | null
  start: (uid: string | null, hero: HeroId) => Promise<void>
  stop: () => void
  /** Changes the journey by a rule; written at once, or `later` (when the hands have been still). */
  act: (rule: (s: MisiState) => MisiState, later?: boolean) => void
  setPrompt: (id: string | null) => void
  /** E, or a tap, on what is within reach. */
  use: (id: string) => void
  open: (panel: Panel) => void
  close: () => void
}

/** Hands still for this long: what lies on the table is written. */
const STILL_MS = 2500

/** Bumped on every start and stop, so a load or a write that finishes late is ignored. */
let session = 0
let saving = false
let dirty = false
let timer = 0
const misiModule = () => import('../../firebase/misi')

export const useMisi = create<MisiStore>((set, get) => {
  async function flush() {
    window.clearTimeout(timer)
    timer = 0
    const { uid, hero, status } = get()
    if (!uid || !hero || status !== 'ready') return
    if (saving) {
      dirty = true
      return
    }
    saving = true
    const mine = session
    try {
      const m = await misiModule()
      do {
        dirty = false
        const rev = get().rev + 1
        await m.saveMisi(uid, hero, get().state, rev)
        if (mine !== session) return
        set({ rev })
      } while (dirty)
    } catch {
      if (mine !== session) return
      const saved = await misiModule()
        .then((m) => m.loadMisi(uid, hero))
        .catch(() => null)
      if (mine === session && saved && saved.rev > get().rev) set({ state: saved.state, rev: saved.rev })
    } finally {
      if (mine === session) saving = false
    }
  }

  return {
    status: 'off',
    uid: null,
    hero: null,
    state: newState(),
    rev: 0,
    prompt: null,
    panel: null,

    start: async (uid, hero) => {
      const mine = ++session
      saving = false
      dirty = false
      set({ status: 'loading', uid, hero, state: newState(), rev: 0, prompt: null, panel: null })
      if (!uid || PREVIEW) {
        set({ status: 'local' })
        return
      }
      try {
        const saved = await (await misiModule()).loadMisi(uid, hero)
        if (mine === session) set({ status: 'ready', state: saved?.state ?? newState(), rev: saved?.rev ?? 0 })
      } catch {
        // Could not read the save: play on without writing, so nothing saved is overwritten.
        if (mine === session) set({ status: 'local' })
      }
    },

    stop: () => {
      if (timer) void flush()
      session++
      if (get().panel) setPaused(false, 'misi')
      set({ status: 'off', panel: null, prompt: null })
    },

    act: (rule, later = false) => {
      const { status, state } = get()
      if (status !== 'ready' && status !== 'local') return
      const next = rule(state)
      if (next === state) return
      set({ state: next })
      if (!later) return void flush()
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void flush(), STILL_MS)
    },

    setPrompt: (prompt) => {
      if (get().prompt !== prompt) set({ prompt })
    },
    use: (id) => {
      if (id === 'papan') get().open({ kind: 'rantau' })
    },
    open: (panel) => {
      setPaused(true, 'misi')
      input.interact = false
      set({ panel, prompt: null })
    },
    close: () => {
      setPaused(false, 'misi')
      input.interact = false
      if (timer) void flush()
      set({ panel: null })
    },
  }
})

/** Whether the traveller may set out for a city now. */
export const mayGo = (s: MisiState, city: PlaceId, guest: boolean) => PREVIEW || (cityOpen(s, city) && (!guest || city === 'madinah'))

// Test builds only: read and drive the journey from the browser tests.
if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiMisi?: typeof useMisi }).__rawiMisi = useMisi
