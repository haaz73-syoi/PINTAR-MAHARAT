/* In place of src/firebase/bab1.ts: Madinah, Bab 1, kept by Twilax. */
import type * as Asal from '../../../src/firebase/bab1'
import { fromSaved } from '../../../src/world/madinah/bab1/state'
import { boleh, rekodOf, tulis } from '../simpanan'

export const loadBab: typeof Asal.loadBab = async (_uid, hero) => {
  // The game then says that progress is not being saved, and plays on.
  if (!boleh(hero)) throw new Error('This save cannot be opened')
  const { bab } = rekodOf(hero)
  return bab ? { state: fromSaved(bab), rev: typeof bab.rev === 'number' ? bab.rev : 1 } : null
}

export const saveBab: typeof Asal.saveBab = (_uid, hero, state, rev) => tulis(hero, { bab: { ...state, rev } })
