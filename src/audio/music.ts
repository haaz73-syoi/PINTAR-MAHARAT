/*
 * The music of the game, and the player of the Audio page.
 *
 * It belongs to the screens before the world: the main menu, choosing a character, the opening story
 * and the loading screen. As the city opens it dies away, and from then on only the place itself is
 * heard (the owner, 25 December 2026). How it is made: tools/muzik.
 */
import { create } from 'zustand'
import { useSettings } from '../app/settings'
import { atNextTouch, into, whenAllowed } from './mixer'

export interface Track {
  /** Its title is settings.track.<id> in the language files. */
  id: 'menuju'
  /** Seconds. */
  length: number
  src: string
}

export const TRACKS: Track[] = [{ id: 'menuju', length: 126, src: '/audio/menuju.mp3' }]

/** Seconds of quiet before a piece begins again. */
const REST = 5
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
  choose: (id: Track['id']) => void
  step: (by: 1 | -1) => void
  toggle: () => void
  seek: (at: number) => void
  setShuffle: (on: boolean) => void
  setRepeat: (on: boolean) => void
  /** A screen before the world is showing: music plays by itself. */
  atFront: (on: boolean) => void
  /** The azan is being heard: silence. */
  hold: (on: boolean) => void
}

const trackOf = (id: Track['id']) => TRACKS.find((t) => t.id === id)!

function load(): Pick<MusicStore, 'id' | 'shuffle' | 'repeat'> {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? '{}')
    return { id: TRACKS.some((t) => t.id === s.id) ? s.id : TRACKS[0].id, shuffle: s.shuffle === true, repeat: s.repeat !== false }
  } catch {
    return { id: TRACKS[0].id, shuffle: false, repeat: true }
  }
}

let player: HTMLAudioElement | null = null
/** Between the player and the music fader: how far the music has swelled in. */
let swell: GainNode | null = null

/** The player has not stopped it by hand. */
let wanted = true
let front = false
/** Play was pressed in Tetapan: heard for as long as Tetapan is open. */
let asked = false
let held = false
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
      const i = TRACKS.findIndex((t) => t.id === get().id)
      const { repeat, shuffle } = get()
      if (!repeat && !shuffle && i === TRACKS.length - 1) {
        wanted = false
        return
      }
      const others = TRACKS.length - 1
      const to = shuffle && others ? i + 1 + Math.floor(Math.random() * others) : i + 1
      put(TRACKS[to % TRACKS.length].id)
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
    if (!wanted || held || !(front || asked) || !s.music || s.silent || resting || document.visibilityState === 'hidden') {
      hush(asked || !wanted || held ? 0.5 : 4)
      return
    }
    if (!whenAllowed()) return atNextTouch(settle)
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
      if (e instanceof DOMException && e.name === 'NotAllowedError') atNextTouch(settle)
    })
  }

  function put(id: Track['id']) {
    window.clearTimeout(resting)
    resting = 0
    fresh = true
    set({ id, at: 0, length: trackOf(id).length })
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
      if (player && !fresh) player.currentTime = at
    },
    setShuffle: (shuffle) => {
      set({ shuffle })
      keep()
    },
    setRepeat: (repeat) => {
      set({ repeat })
      keep()
    },
    atFront: (on) => {
      if (on && !front) wanted = true
      front = on
      settle()
    },
    hold: (on) => {
      held = on
      settle()
    },
  }
})
