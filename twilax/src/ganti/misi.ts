/* In place of src/firebase/misi.ts: the journey through the seven cities, kept by Twilax. */
import type * as Asal from '../../../src/firebase/misi'
import { fromSaved, toSaved } from '../../../src/world/misi/keadaan'
import { boleh, rekodOf, tulis } from '../simpanan'

export const loadMisi: typeof Asal.loadMisi = async (_uid, hero) => {
  // The game then says that progress is not being saved, and plays on.
  if (!boleh(hero)) throw new Error('This save cannot be opened')
  const { misi } = rekodOf(hero)
  return misi ? { state: fromSaved(misi), rev: typeof misi.rev === 'number' ? misi.rev : 1 } : null
}

export const saveMisi: typeof Asal.saveMisi = (_uid, hero, state, rev) => tulis(hero, { misi: { ...toSaved(state), rev } })
