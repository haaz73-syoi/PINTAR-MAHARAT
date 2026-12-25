// The journey through the seven cities: one document per character,
// users/{uid}/heroes/{heroId}/misi/qiraat. Every write carries rev + 1 (firestore.rules),
// so a stale tab cannot overwrite newer work. Bab 1 and older saves are other documents, untouched.
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from './services'
import { fromSaved, toSaved, type MisiState } from '../world/misi/keadaan'
import type { HeroId } from './heroes'

const misiRef = (uid: string, hero: HeroId) => doc(db, 'users', uid, 'heroes', hero, 'misi', 'qiraat')

export interface SavedMisi {
  state: MisiState
  rev: number
}

/** The saved journey, or null for a character who has not begun it (older saves too). */
export async function loadMisi(uid: string, hero: HeroId): Promise<SavedMisi | null> {
  const snap = await getDoc(misiRef(uid, hero))
  if (!snap.exists()) return null
  const data = snap.data() as Record<string, unknown>
  return { state: fromSaved(data), rev: typeof data.rev === 'number' ? data.rev : 1 }
}

/** Writes the whole journey as revision `rev` (1 creates the document). */
export async function saveMisi(uid: string, hero: HeroId, state: MisiState, rev: number) {
  await setDoc(misiRef(uid, hero), { ...toSaved(state), rev, updatedAt: serverTimestamp() })
}

/** A guest signing in to an account that already exists: its own journey stands; if it has none, the guest's carries over. */
export async function adoptGuestMisi(uid: string, hero: HeroId, guest: MisiState | null) {
  if (!guest) return
  const mine = await getDoc(misiRef(uid, hero))
  if (!mine.exists()) await saveMisi(uid, hero, guest, 1)
}
