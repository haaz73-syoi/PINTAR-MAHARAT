// Madinah, Bab 1: one document per character, users/{uid}/heroes/{heroId}/bab/madinah1.
// Every write carries rev + 1 (firestore.rules), so a stale tab cannot overwrite newer work.
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from './services'
import { fromSaved, type BabState } from '../world/madinah/bab1/state'
import type { HeroId } from './heroes'

const babRef = (uid: string, hero: HeroId) => doc(db, 'users', uid, 'heroes', hero, 'bab', 'madinah1')

export interface SavedBab {
  state: BabState
  rev: number
}

/** The saved state, or null for a journey that has not reached Bab 1 yet (old saves too). */
export async function loadBab(uid: string, hero: HeroId): Promise<SavedBab | null> {
  const snap = await getDoc(babRef(uid, hero))
  if (!snap.exists()) return null
  const data = snap.data() as Record<string, unknown>
  return { state: fromSaved(data), rev: typeof data.rev === 'number' ? data.rev : 1 }
}

/** Writes the whole state as revision `rev` (1 creates the document). */
export async function saveBab(uid: string, hero: HeroId, state: BabState, rev: number) {
  await setDoc(babRef(uid, hero), { ...state, rev, updatedAt: serverTimestamp() })
}

/**
 * A guest signing in to an account that already exists: the account keeps its own Bab 1;
 * if it has none, the guest's carries over (a single starting write holds at most one wage).
 */
export async function adoptGuestBab(uid: string, hero: HeroId, guest: BabState | null) {
  if (!guest) return
  const mine = await getDoc(babRef(uid, hero))
  if (mine.exists()) return
  await saveBab(uid, hero, { ...guest, dinar: Math.min(guest.dinar, 12) }, 1)
}
