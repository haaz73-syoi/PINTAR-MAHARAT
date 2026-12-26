/* In place of src/firebase/heroes.ts: the four characters' journeys, kept by Twilax. */
import type * as Asal from '../../../src/firebase/heroes'
import { bermula, boleh, rekodOf, tulis } from '../simpanan'

export type { HeroId, HeroSave, Outfit } from '../../../src/firebase/heroes'

export const HERO_IDS: typeof Asal.HERO_IDS = ['hamzah', 'idris', 'umar', 'asiah']
export const OUTFITS: typeof Asal.OUTFITS = ['biasa', 'pelajar', 'pengembara', 'pedagang', 'guru', 'ihram']
export const GUEST_CITY: typeof Asal.GUEST_CITY = 'madinah'
export const MADINAH_RECORDS: typeof Asal.MADINAH_RECORDS = 8

/** Every journey this player has started, most recently played first. */
export const listHeroes: typeof Asal.listHeroes = async () =>
  bermula()
    .map((id) => {
      const h = rekodOf(id).hero!
      return { ...h, id, startedAt: new Date(h.startedAt), lastPlayedAt: new Date(h.lastPlayedAt) }
    })
    .sort((a, b) => b.lastPlayedAt.getTime() - a.lastPlayedAt.getTime())

export const startHero: typeof Asal.startHero = async (_uid, id) => {
  const now = Date.now()
  await tulis(id, { hero: { startedAt: now, lastPlayedAt: now, outfit: 'biasa', unlocked: ['biasa'], madinahRecords: 0 } })
}

export const playHero: typeof Asal.playHero = async (_uid, id) => {
  const { hero } = rekodOf(id)
  // The time alone is no reason to stop a player whose save cannot be written just now.
  if (hero) await tulis(id, { hero: { ...hero, lastPlayedAt: Date.now() } }).catch(() => undefined)
}

export const wearOutfit: typeof Asal.wearOutfit = async (_uid, id, outfit) => {
  const { hero } = rekodOf(id)
  if (hero && boleh(id)) await tulis(id, { hero: { ...hero, outfit, lastPlayedAt: Date.now() } })
}
