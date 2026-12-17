import { create } from 'zustand'

/*
 * When the world is ready to be seen. Its pieces load behind separate Suspense boundaries
 * (buildings and masjid; traveller and Bab 1; the animals), each of which marks itself here once
 * it is on screen. The loading screen stays up until all have, and the shaders are compiled, so
 * the player never sees a half-built city.
 */
export const WORLD_PARTS = ['city', 'traveller', 'animals'] as const
export type WorldPart = (typeof WORLD_PARTS)[number]

interface ReadyState {
  parts: WorldPart[]
  /** Every part is on screen and its shaders are compiled. */
  ready: boolean
  mark: (part: WorldPart) => void
  setReady: () => void
  reset: () => void
}

export const useWorldReady = create<ReadyState>((set) => ({
  parts: [],
  ready: false,
  mark: (part) => set((s) => (s.parts.includes(part) ? s : { parts: [...s.parts, part] })),
  setReady: () => set({ ready: true }),
  reset: () => set({ parts: [], ready: false }),
}))
