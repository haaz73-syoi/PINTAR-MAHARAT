/*
 * The music of the journey, and the player of the Audio page.
 *
 * In the world it plays by itself: it swells in when the city can be seen, and dies away in the calm
 * places, while someone is spoken to and during a recitation (src/world/madinah/WorldSound.tsx says
 * when). A piece is heard once its `src` is filled in; until then the player says plainly that the
 * piece is not there yet (docs/TETAPAN-spesifikasi.md). How they are made: tools/muzik.
 */
import { create } from 'zustand'
import { useSettings } from '../app/settings'
import { into } from './mixer'

export interface Track {
  /** Its title is settings.track.<id> in the language files. */
  id: 'senja' | 'kafilah' | 'kebun' | 'pasar' | 'malam'
  /** Seconds; for a piece still to come, the length it is meant to have. */
  length: number
  src?: string
}

export const TRACKS: Track[] = [
  { id: 'senja', length: 222, src: '/audio/senja.mp3' },
  { id: 'kafilah', length: 198 },
  { id: 'kebun', length: 246 },
  { id: 'pasar', length: 184 },
  { id: 'malam', length: 271 },
]

/** With "Muzik Mengikut Kota" each city brings its own piece. */
const CITY: Record<'madinah', Track['id']> = { madinah: 'senja' }

/** What the music waits for: a calm place, someone speaking, a recitation. */
type Wait = 'calm' | 'talk' | 'quran'

/** Seconds of quiet between two pieces: music that never rests is soon not heard any more. */
const REST = 28
/** Swelled in fully: with every fader up, the loudest moment of a piece just stays clean. */
const FULL = 1.2

const STORE = 'rawi-music'

interface MusicStore {
  id: Track['id']
  /** Seconds into the piece. */
  at: number
  length: number
  playing: boolean
  shuffle: boolean
  repeat: boolean
  /** The piece chosen has no file yet. */
  missing: boolean
  choose: (id: Track['id']) => void
  step: (by: 1 | -1) => void
  toggle: () => void
  seek: (at: number) => void
  setShuffle: (on: boolean) => void
  setRepeat: (on: boolean) => void
  enterCity: (city: keyof typeof CITY) => void
  /** The traveller is in the world (music plays by itself), or has left it. */
  travel: (on: boolean) => void
  hold: (why: Wait, on: boolean) => void
}

const trackOf = (id: Track['id']) => TRACKS.find((t) => t.id === id)!

function load(): Pick<MusicStore, 'id' | 'shuffle' | 'repeat'> {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? '{}')
    return { id: TRACKS.some((t) => t.id === s.id) ? s.id : 'senja', shuffle: s.shuffle === true, repeat: s.repeat !== false }
  } catch {
    return { id: 'senja', shuffle: false, repeat: true }
  }
}

let player: HTMLAudioElement | null = null
/** Between the player and the music fader: how far the music has swelled in. */
let swell: GainNode | null = null

/** The player has not stopped it by hand. */
let wanted = true
let travelling = false
/** Play was pressed in Tetapan: heard there, wherever the traveller stands. */
let asked = false
const waits = new Set<Wait>()
let pausing = 0
let resting = 0
/** Another piece was chosen since the player last ran: it starts from its own beginning. */
let fresh = false

export const useMusic = create<MusicStore>((set, get) => {
  const keep = () => {
    const { id, shuffle, repeat } = get()
    try {
      localStorage.setItem(STORE, JSON.stringify({ id, shuffle, repeat }))
    } catch {
      // Private mode: chosen again next time.
    }
  }

  /** The one audio element, wired to the music fader the first time something can be played. */
  function deck() {
    if (player) return player
    const el = new Audio()
    const { ctx, out } = into('music')
    swell = ctx.createGain()
    swell.gain.value = 0
    ctx.createMediaElementSource(el).connect(swell).connect(out)
    // What the element still says of the last piece is not for the one just chosen.
    el.addEventListener('timeupdate', () => !fresh && set({ at: el.currentTime }))
    el.addEventListener('loadedmetadata', () => !fresh && Number.isFinite(el.duration) && set({ length: el.duration }))
    el.addEventListener('pause', () => set({ playing: false }))
    el.addEventListener('ended', () => {
      set({ playing: false })
      const ready = TRACKS.filter((t) => t.src)
      const i = ready.findIndex((t) => t.id === get().id)
      const { repeat, shuffle } = get()
      if (!repeat && !shuffle && i === ready.length - 1) {
        wanted = false
        return
      }
      const others = ready.length - 1
      const to = shuffle && others ? i + 1 + Math.floor(Math.random() * others) : i + 1
      put(ready[to % ready.length].id)
      resting = window.setTimeout(() => {
        resting = 0
        settle()
      }, (asked ? 1.5 : REST) * 1000)
    })
    player = el
    return el
  }

  /** Let it die away, then stop. */
  function hush(seconds: number) {
    set({ playing: false })
    if (!player || !swell || player.paused || pausing) return
    const { currentTime } = swell.context
    swell.gain.cancelScheduledValues(currentTime)
    swell.gain.setTargetAtTime(0, currentTime, seconds / 4)
    pausing = window.setTimeout(() => {
      pausing = 0
      player?.pause()
    }, seconds * 1000)
  }

  /** Play, or fall silent, as things stand now. */
  function settle() {
    const s = useSettings.getState().now
    const { src } = trackOf(get().id)
    const waiting = waits.has('calm') || (waits.has('talk') && !s.musicInTalk) || (waits.has('quran') && s.hushForQuran)
    const may = asked || (travelling && !waiting)
    if (!wanted || !may || !src || !s.music || s.silent || resting || document.visibilityState === 'hidden') {
      hush(asked || !travelling || !wanted ? 0.5 : 2.6)
      return
    }
    const el = deck()
    window.clearTimeout(pausing)
    pausing = 0
    if (fresh || !el.src.endsWith(src)) {
      if (!el.src.endsWith(src)) el.src = src
      el.currentTime = get().at
      fresh = false
      swell!.gain.cancelScheduledValues(0)
      swell!.gain.value = 0
    }
    const { currentTime } = swell!.context
    swell!.gain.cancelScheduledValues(currentTime)
    swell!.gain.setTargetAtTime(FULL, currentTime, asked ? 0.12 : 1.4)
    set({ playing: true })
    if (!el.paused) return
    void el.play().catch((e: unknown) => {
      set({ playing: false })
      // Some phones let music start only from a touch: the next one will do.
      if (e instanceof DOMException && e.name === 'NotAllowedError') {
        const again = () => {
          window.removeEventListener('pointerup', again)
          window.removeEventListener('keydown', again)
          settle()
        }
        window.addEventListener('pointerup', again)
        window.addEventListener('keydown', again)
      }
    })
  }

  function put(id: Track['id']) {
    window.clearTimeout(resting)
    resting = 0
    fresh = true
    set({ id, at: 0, length: trackOf(id).length, missing: !trackOf(id).src })
    keep()
  }

  useSettings.subscribe((s, was) => {
    if (s.page === null && was.page !== null) asked = false
    if (s.now !== was.now || s.page !== was.page) settle()
  })
  document.addEventListener('visibilitychange', settle)

  const saved = load()
  return {
    ...saved,
    at: 0,
    length: trackOf(saved.id).length,
    playing: false,
    missing: !trackOf(saved.id).src,
    choose: (id) => {
      const on = get().playing
      if (id === get().id) return
      put(id)
      if (on) settle()
    },
    step: (by) => {
      const { id, shuffle, choose } = get()
      const i = TRACKS.findIndex((t) => t.id === id)
      // Shuffled: any piece but this one.
      const to = shuffle ? i + 1 + Math.floor(Math.random() * (TRACKS.length - 1)) : i + by
      choose(TRACKS[(to + TRACKS.length) % TRACKS.length].id)
    },
    toggle: () => {
      wanted = !get().playing
      if (wanted) {
        const { page, now, change } = useSettings.getState()
        asked = page !== null
        window.clearTimeout(resting)
        resting = 0
        // Whoever presses play wants to hear it.
        if (!now.music) change({ music: true })
      }
      settle()
    },
    seek: (at) => {
      set({ at })
      if (player && !fresh && trackOf(get().id).src) player.currentTime = at
    },
    setShuffle: (shuffle) => {
      set({ shuffle })
      keep()
    },
    setRepeat: (repeat) => {
      set({ repeat })
      keep()
    },
    enterCity: (city) => {
      if (useSettings.getState().now.cityMusic) get().choose(CITY[city])
    },
    travel: (on) => {
      travelling = on
      if (on) wanted = true
      else waits.clear()
      settle()
    },
    hold: (why, on) => {
      if (waits.has(why) === on) return
      if (on) waits.add(why)
      else waits.delete(why)
      settle()
    },
  }
})
