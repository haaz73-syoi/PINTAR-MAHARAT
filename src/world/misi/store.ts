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

export type Panel =
  | { kind: 'rantau' }
  /** Talk with a resident; on a topic straight away when one is given. */
  | { kind: 'bual'; siapa: string }
  /** The table: a discovery, the teacher's request, or an order at a stall. */
  | { kind: 'meja'; misi: string; langkah: 'a' | 'b' | 'bantu'; siapa: string }
  /** What was found: just handed over (`baru`), or read again. */
  | { kind: 'nota'; misi: string; langkah: 'a' | 'b'; baru: boolean }
  | { kind: 'guru'; kata?: string }
  | { kind: 'ajar'; misi: string }
  | { kind: 'tasmi'; misi: string; latih?: boolean }
  /** The teacher has accepted a mission. */
  | { kind: 'hasil'; misi: string }
  | { kind: 'sejarah'; id: string }
  | { kind: 'jurnal'; tab?: string }
  | { kind: 'bayyinah' }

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
  /** The way to the next step shows on the compass and the maps ("Jejak di Peta"). */
  jejak: boolean
  /** Steps of help asked for since the last thing done: the lead again, its place, the very person. */
  bantuan: number
  /** Which story the card follows in Madinah while both are unfinished: the player's choice, if any. */
  kad: 'bab1' | 'misi' | null
  /** A guest is being walked home: marked points passed, and whether they wait for the traveller. */
  iring: { n: number; semua: number; tunggu: boolean } | null
  start: (uid: string | null, hero: HeroId) => Promise<void>
  stop: () => void
  /** Changes the journey by a rule; written at once, or `later` (when the hands have been still). */
  act: (rule: (s: MisiState) => MisiState, later?: boolean) => void
  setPrompt: (id: string | null) => void
  /** E, or a tap, on what is within reach. */
  use: (id: string) => void
  open: (panel: Panel) => void
  close: () => void
  setJejak: (on: boolean) => void
  mintaBantuan: () => void
  setKad: (kad: 'bab1' | 'misi') => void
  setIring: (iring: MisiStore['iring']) => void
}

/** Hands still for this long: what lies on the table is written. */
const STILL_MS = 2500

/** Bumped on every start and stop, so a load or a write that finishes late is ignored. */
let session = 0
let saving = false
let dirty = false
let timer = 0
/** The write on its way, and the journey as it was when the world last closed. */
let writing: Promise<void> = Promise.resolve()
let closed = newState()
const misiModule = () => import('../../firebase/misi')

export const useMisi = create<MisiStore>((set, get) => {
  /** Only a journey that was read may be kept for a write still on its way: never the blank one shown while loading. */
  function keepClosed() {
    if (get().status === 'ready') closed = get().state
  }

  function flush() {
    window.clearTimeout(timer)
    timer = 0
    const { uid, hero, status } = get()
    if (!uid || !hero || status !== 'ready') return
    if (saving) {
      dirty = true
      return
    }
    saving = true
    writing = write(uid, hero, session)
  }

  /** Writes what there is, and again for as long as more has changed meanwhile; also when the world has closed since. */
  async function write(uid: string, hero: HeroId, mine: number) {
    let rev = get().rev
    try {
      const m = await misiModule()
      do {
        dirty = false
        await m.saveMisi(uid, hero, mine === session ? get().state : closed, ++rev)
        if (mine === session) set({ rev })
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
    jejak: true,
    bantuan: 0,
    kad: null,
    iring: null,

    start: async (uid, hero) => {
      keepClosed()
      const mine = ++session
      set({ status: 'loading', uid, hero, state: newState(), rev: 0, prompt: null, panel: null, bantuan: 0, kad: null })
      if (!uid || PREVIEW) {
        set({ status: 'local' })
        return
      }
      // The last write of the journey before (this character's own, perhaps) lands first.
      await writing
      if (mine !== session) return
      saving = false
      dirty = false
      try {
        const saved = await (await misiModule()).loadMisi(uid, hero)
        if (mine === session) set({ status: 'ready', state: saved?.state ?? newState(), rev: saved?.rev ?? 0 })
      } catch {
        // Could not read the save: play on without writing, so nothing saved is overwritten.
        if (mine === session) set({ status: 'local' })
      }
    },

    stop: () => {
      if (timer) flush()
      keepClosed()
      session++
      if (get().panel) setPaused(false, 'misi')
      set({ status: 'off', panel: null, prompt: null })
    },

    act: (rule, later = false) => {
      const { status, state } = get()
      if (status !== 'ready' && status !== 'local') return
      const next = rule(state)
      if (next === state) return
      set({ state: next, ...(next.steps.length !== state.steps.length && { bantuan: 0, jejak: true }) })
      if (!later) return flush()
      window.clearTimeout(timer)
      timer = window.setTimeout(flush, STILL_MS)
    },

    setPrompt: (prompt) => {
      if (get().prompt !== prompt) set({ prompt })
    },
    use: (id) => {
      const [jenis, siapa] = id.split(':')
      if (jenis === 'papan') get().open({ kind: 'rantau' })
      else if (jenis === 'guru') get().open({ kind: 'guru' })
      else if (jenis === 'orang') get().open({ kind: 'bual', siapa })
      else if (jenis === 'sejarah') get().open({ kind: 'sejarah', id: siapa })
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
    setJejak: (jejak) => set({ jejak }),
    mintaBantuan: () => set((s) => ({ bantuan: Math.min(3, s.bantuan + 1) })),
    setKad: (kad) => set({ kad }),
    setIring: (iring) => set({ iring }),
  }
})

/** Whether the traveller may set out for a city now. */
export const mayGo = (s: MisiState, city: PlaceId, guest: boolean) => PREVIEW || (cityOpen(s, city) && (!guest || city === 'madinah'))

// Test builds only: read and drive the journey from the browser tests.
if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiMisi?: typeof useMisi }).__rawiMisi = useMisi
