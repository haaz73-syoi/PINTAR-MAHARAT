import { create } from 'zustand'
import type { ZoneId } from './layout'

export type TimeMode = 'auto' | 'day' | 'dusk' | 'night'
export type Phase = Exclude<TimeMode, 'auto'>
export type Quality = 'auto' | 'high' | 'low'

const SETTINGS_KEY = 'rawi-world-settings'

function load(): { time: TimeMode; quality: Quality } {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')
    return {
      time: ['auto', 'day', 'dusk', 'night'].includes(s.time) ? s.time : 'auto',
      quality: ['auto', 'high', 'low'].includes(s.quality) ? s.quality : 'auto',
    }
  } catch {
    return { time: 'auto', quality: 'auto' }
  }
}

function save(time: TimeMode, quality: Quality) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ time, quality }))
  } catch {
    // Private mode: settings simply are not remembered.
  }
}

/** Day 7:00–18:00, dusk 18:00–19:30, night otherwise (the device's own clock). */
export function phaseFromClock(date = new Date()): Phase {
  const h = date.getHours() + date.getMinutes() / 60
  if (h >= 7 && h < 18) return 'day'
  if (h >= 18 && h < 19.5) return 'dusk'
  return 'night'
}

interface WorldState {
  zone: ZoneId | null
  nearPortal: boolean
  /** The door within reach, if any, and whether it stands open. */
  door: 'open' | 'closed' | null
  /** The character model failed to load (message for the error panel). */
  assetError: string | null
  time: TimeMode
  quality: Quality
  setZone: (zone: ZoneId | null) => void
  setNearPortal: (near: boolean) => void
  setDoor: (door: 'open' | 'closed' | null) => void
  setAssetError: (message: string | null) => void
  setTime: (time: TimeMode) => void
  setQuality: (quality: Quality) => void
}

const initial = load()

export const useWorld = create<WorldState>((set, get) => ({
  zone: null,
  nearPortal: false,
  door: null,
  assetError: null,
  time: initial.time,
  quality: initial.quality,
  setZone: (zone) => {
    if (get().zone !== zone) set({ zone })
  },
  setNearPortal: (nearPortal) => {
    if (get().nearPortal !== nearPortal) set({ nearPortal })
  },
  setDoor: (door) => {
    if (get().door !== door) set({ door })
  },
  setAssetError: (assetError) => set({ assetError }),
  setTime: (time) => {
    set({ time })
    save(time, get().quality)
  },
  setQuality: (quality) => {
    set({ quality })
    save(get().time, quality)
  },
}))

// Test builds only: lets the screenshot script switch day/dusk/night and quality.
if (import.meta.env.VITE_USE_EMULATORS === '1') {
  ;(window as unknown as { __rawiWorld?: typeof useWorld }).__rawiWorld = useWorld
}

/** A device is treated as modest when it is a phone/tablet or reports few cores. */
function lowByDefault() {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const cores = navigator.hardwareConcurrency ?? 8
  return coarse || cores <= 4
}

/** True when the world should be drawn on the low setting (chosen, or "auto" on a phone or small machine). */
export function useLowQuality() {
  const quality = useWorld((s) => s.quality)
  return quality === 'low' || (quality === 'auto' && lowByDefault())
}
