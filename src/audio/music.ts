/*
 * The music player of the Audio page. The titles are placeholders until there is music to play
 * (docs/TETAPAN-spesifikasi.md): a track is heard once its `src` is filled in, and until then the
 * play button says plainly that the file is not there yet.
 */
import { create } from 'zustand'
import { useSettings } from '../app/settings'
import { into } from './mixer'

export interface Track {
  /** Its title is settings.track.<id> in the language files. */
  id: 'senja' | 'kafilah' | 'kebun' | 'pasar' | 'malam'
  /** Seconds; for a placeholder, the length the piece is meant to have. */
  length: number
  src?: string
}

export const TRACKS: Track[] = [
  { id: 'senja', length: 222 },
  { id: 'kafilah', length: 198 },
  { id: 'kebun', length: 246 },
  { id: 'pasar', length: 184 },
  { id: 'malam', length: 271 },
]

/** With "Muzik Mengikut Kota" each city brings its own piece. */
const CITY: Record<'madinah', Track['id']> = { madinah: 'senja' }

const STORE = 'rawi-music'

interface MusicStore {
  id: Track['id']
  /** Seconds into the piece. */
  at: number
  length: number
  playing: boolean
  shuffle: boolean
  repeat: boolean
  /** Play was pressed on a piece that has no file yet. */
  missing: boolean
  choose: (id: Track['id']) => void
  step: (by: 1 | -1) => void
  toggle: () => void
  seek: (at: number) => void
  setShuffle: (on: boolean) => void
  setRepeat: (on: boolean) => void
  enterCity: (city: keyof typeof CITY) => void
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
    ctx.createMediaElementSource(el).connect(out)
    el.addEventListener('timeupdate', () => set({ at: el.currentTime }))
    el.addEventListener('loadedmetadata', () => Number.isFinite(el.duration) && set({ length: el.duration }))
    el.addEventListener('play', () => set({ playing: true }))
    el.addEventListener('pause', () => set({ playing: false }))
    el.addEventListener('ended', () => {
      const last = TRACKS.findIndex((t) => t.id === get().id) === TRACKS.length - 1
      if (get().repeat || get().shuffle || !last) get().step(1)
    })
    player = el
    return el
  }

  function start(id: Track['id']) {
    const { src } = trackOf(id)
    if (!src) {
      player?.pause()
      set({ playing: false, missing: true })
      return
    }
    const el = deck()
    if (!el.src.endsWith(src)) {
      el.src = src
      el.currentTime = get().at
    }
    void el.play().catch(() => set({ playing: false }))
  }

  const saved = load()
  return {
    ...saved,
    at: 0,
    length: trackOf(saved.id).length,
    playing: false,
    missing: false,
    choose: (id) => {
      const on = get().playing
      set({ id, at: 0, length: trackOf(id).length, missing: false })
      keep()
      if (on) start(id)
    },
    step: (by) => {
      const { id, shuffle, choose } = get()
      const i = TRACKS.findIndex((t) => t.id === id)
      // Shuffled: any piece but this one.
      const to = shuffle ? i + 1 + Math.floor(Math.random() * (TRACKS.length - 1)) : i + by
      choose(TRACKS[(to + TRACKS.length) % TRACKS.length].id)
    },
    toggle: () => {
      if (get().playing) player?.pause()
      else start(get().id)
    },
    seek: (at) => {
      set({ at })
      if (player && trackOf(get().id).src) player.currentTime = at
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
      if (useSettings.getState().now.cityMusic && get().id !== CITY[city]) get().choose(CITY[city])
    },
  }
})
