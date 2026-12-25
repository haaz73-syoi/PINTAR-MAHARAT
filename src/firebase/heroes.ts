// The four characters' journeys. Each character keeps its own save:
// users/{uid}/heroes/{heroId}, with city progress and quiz attempts beneath it.
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore'
import { db } from './services'
import { adoptGuestBab, loadBab } from './bab1'
import { adoptGuestMisi, loadMisi } from './misi'
import type { BabState } from '../world/madinah/bab1/state'
import type { MisiState } from '../world/misi/keadaan'

export const HERO_IDS = ['hamzah', 'idris', 'umar', 'asiah'] as const
export type HeroId = (typeof HERO_IDS)[number]

export const OUTFITS = ['biasa', 'pelajar', 'pengembara', 'pedagang', 'guru', 'ihram'] as const
export type Outfit = (typeof OUTFITS)[number]

/** The only city a guest may explore. */
export const GUEST_CITY = 'madinah'
/** How many records Madinah holds. */
export const MADINAH_RECORDS = 8

export interface HeroSave {
  id: HeroId
  startedAt: Date | null
  lastPlayedAt: Date | null
  outfit: Outfit
  unlocked: Outfit[]
  /** Records collected in Madinah, for the "Madinah 3/8" badge. */
  madinahRecords: number
}

interface HeroDoc {
  startedAt: Timestamp | null
  lastPlayedAt: Timestamp | null
  outfit: Outfit
  unlocked: Outfit[]
}

interface Progress {
  records: string[]
  quizzesPassed: string[]
  sanad: boolean
}

const heroRef = (uid: string, id: HeroId) => doc(db, 'users', uid, 'heroes', id)
const progressRef = (uid: string, id: HeroId, city: string) => doc(db, 'users', uid, 'heroes', id, 'progress', city)

const isHero = (id: string): id is HeroId => (HERO_IDS as readonly string[]).includes(id)

async function readProgress(uid: string, id: HeroId, city: string): Promise<Progress | null> {
  const snap = await getDoc(progressRef(uid, id, city))
  return snap.exists() ? (snap.data() as Progress) : null
}

/** Every journey this player has started, most recently played first. */
export async function listHeroes(uid: string): Promise<HeroSave[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'heroes'))
  const saves = await Promise.all(
    snap.docs
      .filter((d) => isHero(d.id))
      .map(async (d) => {
        const data = d.data() as HeroDoc
        const id = d.id as HeroId
        const progress = await readProgress(uid, id, GUEST_CITY).catch(() => null)
        return {
          id,
          startedAt: data.startedAt?.toDate() ?? null,
          lastPlayedAt: data.lastPlayedAt?.toDate() ?? null,
          outfit: data.outfit,
          unlocked: data.unlocked,
          madinahRecords: progress?.records.length ?? 0,
        }
      }),
  )
  return saves.sort((a, b) => (b.lastPlayedAt?.getTime() ?? 0) - (a.lastPlayedAt?.getTime() ?? 0))
}

/** Begins a new journey: everyday clothes, nothing collected yet. */
export async function startHero(uid: string, id: HeroId) {
  await setDoc(heroRef(uid, id), {
    startedAt: serverTimestamp(),
    lastPlayedAt: serverTimestamp(),
    outfit: 'biasa',
    unlocked: ['biasa'],
  })
}

/** Continues a journey already started (it becomes the active one). */
export async function playHero(uid: string, id: HeroId) {
  await updateDoc(heroRef(uid, id), { lastPlayedAt: serverTimestamp() })
}

/** Wears an outfit already unlocked. */
export async function wearOutfit(uid: string, id: HeroId, outfit: Outfit) {
  await updateDoc(heroRef(uid, id), { outfit, lastPlayedAt: serverTimestamp() })
}

// ---------------------------------------------------------------- guests joining an older account

export interface GuestHero {
  id: HeroId
  unlocked: Outfit[]
  outfit: Outfit
  progress: Progress | null
  /** Madinah, Bab 1 (money, items, notes), if the guest reached it. */
  bab: BabState | null
  /** The journey's missions (a guest's are all in Madinah). */
  misi: MisiState | null
}

/** What a guest has done with each character, read before they switch accounts. */
export async function readGuestHeroes(uid: string): Promise<GuestHero[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'heroes'))
  return Promise.all(
    snap.docs
      .filter((d) => isHero(d.id))
      .map(async (d) => {
        const data = d.data() as HeroDoc
        const id = d.id as HeroId
        const [bab, misi, progress] = await Promise.all([loadBab(uid, id).catch(() => null), loadMisi(uid, id).catch(() => null), readProgress(uid, id, GUEST_CITY)])
        return { id, unlocked: data.unlocked, outfit: data.outfit, progress, bab: bab?.state ?? null, misi: misi?.state ?? null }
      }),
  )
}

const union = <T,>(a: T[] = [], b: T[] = []) => [...new Set([...a, ...b])]

/** Adds a guest's journeys to an existing account: outfits and Madinah work are kept. */
export async function mergeGuestHeroes(uid: string, guest: GuestHero[] | null) {
  for (const g of guest ?? []) {
    const mine = await getDoc(heroRef(uid, g.id))
    if (!mine.exists()) await startHero(uid, g.id)
    const current = mine.exists() ? (mine.data() as HeroDoc) : null
    await updateDoc(heroRef(uid, g.id), {
      unlocked: union(current?.unlocked ?? ['biasa'], g.unlocked),
      lastPlayedAt: serverTimestamp(),
    })
    await adoptGuestBab(uid, g.id, g.bab ?? null)
    await adoptGuestMisi(uid, g.id, g.misi ?? null)
    if (!g.progress) continue
    const have = await readProgress(uid, g.id, GUEST_CITY)
    await setDoc(progressRef(uid, g.id, GUEST_CITY), {
      records: union(have?.records, g.progress.records),
      quizzesPassed: union(have?.quizzesPassed, g.progress.quizzesPassed),
      sanad: have?.sanad ?? false,
      updatedAt: serverTimestamp(),
    })
  }
}
