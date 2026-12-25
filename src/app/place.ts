import { create } from 'zustand'
import type { City } from '../world/kota/masuk'
import { KOTA_IDS, type KotaId, type PlaceId } from '../world/kota/kota'
import { useAppStore } from './store'

/*
 * Which place of the game the traveller is in: Madinah, or one of the six other cities. Each is a world
 * of its own, fetched only when somebody goes there; the one left behind is put away first.
 */
interface PlaceState {
  place: PlaceId
  /** The way there is done: its world may be drawn. */
  open: boolean
  city: City | null
  /** Counts the journeys, so every arrival starts a fresh world and loading screen. */
  visit: number
  /** The city's plan could not be fetched (no network). */
  failed: boolean
  travel: (to: PlaceId) => Promise<void>
}

const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()))

export const usePlace = create<PlaceState>((set, get) => ({
  place: 'madinah',
  open: true,
  city: null,
  visit: 0,
  failed: false,
  travel: async (to) => {
    const visit = get().visit + 1
    set({ place: to, open: false, city: null, visit, failed: false })
    // The world left behind is taken down before the ground changes under it.
    await nextFrame()
    await nextFrame()
    try {
      const city = await (await import('../world/kota/masuk')).enter(to)
      if (get().visit === visit) set({ open: true, city })
    } catch (e) {
      console.warn('Kota tidak dapat dimuat', e)
      if (get().visit === visit) set({ failed: true })
    }
  },
}))

// Test builds only (emulators): straight into a city with #kota=kufah, for screenshots.
if (import.meta.env.VITE_USE_EMULATORS === '1') {
  ;(window as unknown as { __rawiPlace?: typeof usePlace }).__rawiPlace = usePlace
  const to = /^#kota=([a-z]+)/.exec(window.location.hash)?.[1]
  if (to && (KOTA_IDS as readonly string[]).includes(to)) {
    void usePlace.getState().travel(to as KotaId)
    useAppStore.getState().showWorld()
  }
}
