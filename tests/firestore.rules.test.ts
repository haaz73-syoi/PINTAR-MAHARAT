import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, deleteDoc, Timestamp } from 'firebase/firestore'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-rawi',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  })
})

afterAll(async () => env.cleanup())
beforeEach(async () => env.clearFirestore())

// Members sign in with Google (always verified) or a verified email.
const member = (uid: string) =>
  env.authenticatedContext(uid, { email_verified: true, firebase: { sign_in_provider: 'google.com' } }).firestore()
const aisyah = () => member('aisyah')
const bilal = () => member('bilal')
// A guest playing without an account (Firebase anonymous sign-in).
const guest = () => env.authenticatedContext('tetamu', { firebase: { sign_in_provider: 'anonymous' } }).firestore()
// Registered with email but has not clicked the verification link yet.
const unverified = () =>
  env.authenticatedContext('chempaka', { email_verified: false, firebase: { sign_in_provider: 'password' } }).firestore()
const stranger = () => env.unauthenticatedContext().firestore()

const profile = () => ({
  name: 'Aisyah binti Ahmad',
  form: 1,
  className: 'Ibnu Sina',
  language: 'ms',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
})

const attempt = () => ({
  quizId: 'madinah-qalun',
  level: 'easy',
  score: 4,
  total: 5,
  durationSec: 90,
  at: serverTimestamp(),
})

const progress = () => ({
  records: ['qalun-1', 'qalun-2'],
  quizzesPassed: [],
  sanad: false,
  updatedAt: serverTimestamp(),
})

describe('profile', () => {
  it('a student can create and read their own profile', async () => {
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah'), profile()))
    await assertSucceeds(getDoc(doc(aisyah(), 'users/aisyah')))
  })

  it("a student cannot read another student's profile", async () => {
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah'), profile()))
    await assertFails(getDoc(doc(bilal(), 'users/aisyah')))
  })

  it('a visitor who is not signed in can read or write nothing', async () => {
    await assertFails(setDoc(doc(stranger(), 'users/aisyah'), profile()))
    await assertFails(getDoc(doc(stranger(), 'users/aisyah')))
  })

  it('extra fields such as a role are refused', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), role: 'teacher' }))
  })

  it('an over-long name or unknown language is refused', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), name: 'x'.repeat(61) }))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), language: 'fr' }))
  })

  it('createdAt cannot be back-dated or changed later', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), createdAt: Timestamp.fromMillis(0) }))
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah'), profile()))
    await assertFails(updateDoc(doc(aisyah(), 'users/aisyah'), { createdAt: Timestamp.fromMillis(0), updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(aisyah(), 'users/aisyah'), { form: 2, updatedAt: serverTimestamp() }))
  })

  it('the form must be Tingkatan 1 to 5, and the class name 2 to 40 letters', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), form: 0 }))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), form: 6 }))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), form: '1' }))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), className: 'A' }))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah'), { ...profile(), className: 'x'.repeat(41) }))
  })

  it('a guest or an unverified email cannot create a profile', async () => {
    await assertFails(setDoc(doc(guest(), 'users/tetamu'), profile()))
    await assertFails(setDoc(doc(unverified(), 'users/chempaka'), profile()))
  })

  it('a profile cannot be deleted from the app', async () => {
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah'), profile()))
    await assertFails(deleteDoc(doc(aisyah(), 'users/aisyah')))
  })
})

const hero = () => ({
  startedAt: serverTimestamp(),
  lastPlayedAt: serverTimestamp(),
  outfit: 'biasa',
  unlocked: ['biasa'],
})

// Starts a journey as Asiah for the given student, so progress has a hero to belong to.
async function startAsiah(db: ReturnType<typeof aisyah>, uid: string) {
  await assertSucceeds(setDoc(doc(db, `users/${uid}/heroes/asiah`), hero()))
}

describe('heroes', () => {
  it('a student can start a journey with one of the four characters', async () => {
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah'), hero()))
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/heroes/hamzah'), hero()))
    await assertSucceeds(getDoc(doc(aisyah(), 'users/aisyah/heroes/asiah')))
    await assertFails(getDoc(doc(bilal(), 'users/aisyah/heroes/asiah')))
  })

  it('an unknown character is refused', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/heroes/khalid'), hero()))
  })

  it('a guest can start a journey too', async () => {
    await assertSucceeds(setDoc(doc(guest(), 'users/tetamu/heroes/idris'), hero()))
  })

  it('a journey starts in everyday clothes only', async () => {
    await assertFails(
      setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah'), { ...hero(), outfit: 'guru', unlocked: ['biasa', 'guru'] }),
    )
  })

  it('the outfit worn must be unlocked, and unlocked outfits are never lost', async () => {
    await startAsiah(aisyah(), 'aisyah')
    const ref = doc(aisyah(), 'users/aisyah/heroes/asiah')
    await assertFails(updateDoc(ref, { outfit: 'pelajar', lastPlayedAt: serverTimestamp() }))
    await assertSucceeds(
      updateDoc(ref, { unlocked: ['biasa', 'pelajar'], outfit: 'pelajar', lastPlayedAt: serverTimestamp() }),
    )
    await assertFails(updateDoc(ref, { unlocked: ['pelajar'], lastPlayedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { unlocked: ['biasa', 'pelajar', 'sutera'], lastPlayedAt: serverTimestamp() }))
  })

  it('the start date cannot be changed and a journey cannot be deleted', async () => {
    await startAsiah(aisyah(), 'aisyah')
    const ref = doc(aisyah(), 'users/aisyah/heroes/asiah')
    await assertFails(updateDoc(ref, { startedAt: Timestamp.fromMillis(0), lastPlayedAt: serverTimestamp() }))
    await assertFails(deleteDoc(ref))
  })
})

describe('quiz attempts', () => {
  it('a student can record an attempt for themselves only', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/attempts/a1'), attempt()))
    await assertFails(setDoc(doc(bilal(), 'users/aisyah/heroes/asiah/attempts/a2'), attempt()))
  })

  it('an attempt needs a started journey', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/heroes/umar/attempts/a1'), attempt()))
  })

  it('an attempt cannot be changed or deleted once written', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/attempts/a1'), attempt()))
    await assertFails(updateDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/attempts/a1'), { score: 5 }))
    await assertFails(deleteDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/attempts/a1')))
  })

  it('a score above the total or an unknown level is refused', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/attempts/a1'), { ...attempt(), score: 6 }))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/attempts/a1'), { ...attempt(), level: 'legendary' }))
  })
})

describe('progress', () => {
  it('a student can save and read their own city progress', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/progress/madinah'), progress()))
    await assertSucceeds(getDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/progress/madinah')))
    await assertFails(getDoc(doc(bilal(), 'users/aisyah/heroes/asiah/progress/madinah')))
  })

  it('progress needs a started journey', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/heroes/umar/progress/madinah'), progress()))
  })

  it('a guest can save Madinah progress, but no other city', async () => {
    await startAsiah(guest(), 'tetamu')
    await assertSucceeds(setDoc(doc(guest(), 'users/tetamu/heroes/asiah/progress/madinah'), progress()))
    await assertSucceeds(getDoc(doc(guest(), 'users/tetamu/heroes/asiah/progress/madinah')))
    await assertFails(setDoc(doc(guest(), 'users/tetamu/heroes/asiah/progress/kufah'), progress()))
    await startAsiah(aisyah(), 'aisyah')
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/progress/kufah'), progress()))
  })

  it('a guest can record quiz attempts', async () => {
    await startAsiah(guest(), 'tetamu')
    await assertSucceeds(setDoc(doc(guest(), 'users/tetamu/heroes/asiah/attempts/a1'), attempt()))
  })

  it('the sanad needs a member with a profile', async () => {
    await startAsiah(guest(), 'tetamu')
    await startAsiah(aisyah(), 'aisyah')
    await assertFails(setDoc(doc(guest(), 'users/tetamu/heroes/asiah/progress/madinah'), { ...progress(), sanad: true }))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/progress/madinah'), { ...progress(), sanad: true }))
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah'), profile()))
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/progress/madinah'), { ...progress(), sanad: true }))
  })

  it('more records than a city holds are refused', async () => {
    await startAsiah(aisyah(), 'aisyah')
    const tooMany = Array.from({ length: 9 }, (_, i) => `r${i}`)
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/progress/madinah'), { ...progress(), records: tooMany }))
  })

  it('the old places outside a hero are closed', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/progress/madinah'), progress()))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/attempts/a1'), attempt()))
  })
})

describe('everything else', () => {
  it('collections outside /users are closed', async () => {
    await assertFails(setDoc(doc(aisyah(), 'teachers/aisyah'), { name: 'x' }))
    await assertFails(getDoc(doc(aisyah(), 'teachers/aisyah')))
  })
})

// ---------- Madinah, Bab 1: one document per character ----------
const bab = (over: Record<string, unknown> = {}) => ({
  rev: 1,
  dinar: 0,
  energy: 100,
  day: 1,
  rentUntil: 0,
  items: [],
  ink: 0,
  water: 'none',
  sack: false,
  sackDay: 0,
  flags: [],
  heard: [],
  answered: [],
  notes: [],
  spawn: 'kafilah',
  updatedAt: serverTimestamp(),
  ...over,
})
const BAB = 'users/aisyah/heroes/asiah/bab/madinah1'

describe('bab 1', () => {
  it('a new journey starts empty; only the owner reads it', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertSucceeds(setDoc(doc(aisyah(), BAB), bab()))
    await assertSucceeds(getDoc(doc(aisyah(), BAB)))
    await assertFails(getDoc(doc(bilal(), BAB)))
  })

  it('needs a started character and the one known document', async () => {
    await assertFails(setDoc(doc(aisyah(), BAB), bab()))
    await startAsiah(aisyah(), 'aisyah')
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/heroes/asiah/bab/madinah9'), bab()))
  })

  it('guests may play Bab 1 too (Madinah)', async () => {
    await startAsiah(guest(), 'tetamu')
    await assertSucceeds(setDoc(doc(guest(), 'users/tetamu/heroes/asiah/bab/madinah1'), bab()))
  })

  it('each write moves the revision by exactly one: a stale write is refused', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertSucceeds(setDoc(doc(aisyah(), BAB), bab()))
    await assertSucceeds(setDoc(doc(aisyah(), BAB), bab({ rev: 2, water: 'offered' })))
    // A second tab still at rev 1 tries to write rev 2 again.
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ rev: 2, dinar: 12, water: 'paid' })))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ rev: 5 })))
  })

  it('no write earns more than one wage, and money never goes below zero', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertSucceeds(setDoc(doc(aisyah(), BAB), bab()))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ rev: 2, dinar: 24 })))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ rev: 2, dinar: -1 })))
    await assertSucceeds(setDoc(doc(aisyah(), BAB), bab({ rev: 2, dinar: 12, water: 'paid' })))
  })

  it('odd values and unknown fields are refused', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ energy: 150 })))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ ink: 6 })))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ items: ['pedang'] })))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ water: 'curi' })))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ secret: 1 })))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ dinar: 13 })))
  })

  it('one new note per write, and the document is never deleted', async () => {
    await startAsiah(aisyah(), 'aisyah')
    await assertSucceeds(setDoc(doc(aisyah(), BAB), bab()))
    await assertFails(setDoc(doc(aisyah(), BAB), bab({ rev: 2, notes: ['a', 'b'] })))
    await assertSucceeds(setDoc(doc(aisyah(), BAB), bab({ rev: 2, notes: ['a'] })))
    await assertFails(deleteDoc(doc(aisyah(), BAB)))
  })
})

// ------------------------------------------------------------------ the journey through seven cities
const misi = (over: Record<string, unknown> = {}) => ({
  rev: 1,
  city: 'madinah',
  steps: [],
  done: [],
  stories: [],
  draft: '{}',
  works: '{}',
  updatedAt: serverTimestamp(),
  ...over,
})
const three = (...codes: string[]) => codes.flatMap((c) => [`${c}-1`, `${c}-2`, `${c}-3`])

describe('misi', () => {
  const at = (db: ReturnType<typeof aisyah>, uid: string, hero = 'hamzah', id = 'qiraat') => doc(db, 'users', uid, 'heroes', hero, 'misi', id)
  /** A journey already under way, put there past the rules. */
  const under = (uid: string, over: Record<string, unknown>) =>
    env.withSecurityRulesDisabled((c) => setDoc(at(c.firestore() as never, uid), { ...misi(over), updatedAt: Timestamp.now() }))

  it('a journey begins in Madinah; only its owner reads it', async () => {
    const db = aisyah()
    await assertSucceeds(setDoc(doc(db, 'users/aisyah/heroes/hamzah'), hero()))
    await assertSucceeds(setDoc(at(db, 'aisyah'), misi()))
    await assertSucceeds(getDoc(at(db, 'aisyah')))
    await assertFails(getDoc(at(bilal(), 'aisyah')))
    await assertFails(getDoc(at(stranger() as never, 'aisyah')))
  })

  it('needs a started character and the one known document', async () => {
    const db = aisyah()
    await assertFails(setDoc(at(db, 'aisyah'), misi()))
    await setDoc(doc(db, 'users/aisyah/heroes/hamzah'), hero())
    await assertFails(setDoc(at(db, 'aisyah', 'hamzah', 'lain'), misi()))
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 2 })))
    await assertFails(setDoc(at(db, 'aisyah'), misi({ city: 'kufah' })))
  })

  it('discoveries may be gathered early, step by step', async () => {
    const db = aisyah()
    await setDoc(doc(db, 'users/aisyah/heroes/hamzah'), hero())
    await setDoc(at(db, 'aisyah'), misi())
    await assertSucceeds(setDoc(at(db, 'aisyah'), misi({ rev: 2, steps: ['MD-3.a', 'MD-1.b'], stories: ['H02'], draft: '{"MD-1.a":[1,2]}' })))
    await assertSucceeds(setDoc(at(db, 'aisyah'), misi({ rev: 3, steps: ['MD-3.a', 'MD-1.b', 'MD-1.a', 'MD-1.bantu', 'MD-1.ajar', 'MD-1.1', 'MD-1.2'], done: ['MD-1'], stories: ['H02'] })))
  })

  it('a stale write, and one that forgets what was done, are refused', async () => {
    const db = aisyah()
    await under('aisyah', { rev: 5, steps: ['MD-1.a', 'MD-1.b'], done: ['MD-1'], stories: ['H01'] })
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 5, steps: ['MD-1.a', 'MD-1.b'], done: ['MD-1'], stories: ['H01'] })))
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 6, steps: ['MD-1.a'], done: ['MD-1'], stories: ['H01'] })))
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 6, steps: ['MD-1.a', 'MD-1.b'], stories: ['H01'] })))
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 6, steps: ['MD-1.a', 'MD-1.b'], done: ['MD-1'] })))
    await assertSucceeds(setDoc(at(db, 'aisyah'), misi({ rev: 6, steps: ['MD-1.a', 'MD-1.b'], done: ['MD-1'], stories: ['H01'] })))
  })

  it('a city opens only when the one before it is complete', async () => {
    const db = aisyah()
    await under('aisyah', { done: ['MD-1', 'MD-2'] })
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 2, city: 'kufah', done: ['MD-1', 'MD-2'] })))
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 2, done: ['MD-1', 'MD-2', 'KF-1'] })))
    await assertSucceeds(setDoc(at(db, 'aisyah'), misi({ rev: 2, city: 'kufah', done: three('MD') })))
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 3, city: 'makkah', done: three('MD') })))
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 3, city: 'kufah', done: [...three('MD'), 'MK-1'] })))
    await assertSucceeds(setDoc(at(db, 'aisyah'), misi({ rev: 3, city: 'makkah', done: three('MD', 'KF') })))
    // No more than one city's work in a single write.
    await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 4, city: 'damsyik', done: three('MD', 'KF', 'MK', 'BS') })))
  })

  it('the whole road can be walked to its end, and back', async () => {
    const db = aisyah()
    const road = [['MD', 'kufah'], ['KF', 'makkah'], ['MK', 'basrah'], ['BS', 'damsyik'], ['DS', 'fustat'], ['FS', 'baghdad'], ['BG', 'madinah']]
    await under('aisyah', {})
    const steps: string[] = []
    const codes: string[] = []
    for (const [i, [code, next]] of road.entries()) {
      codes.push(code)
      for (const m of three(code)) for (const s of ['a', 'b', 'bantu', 'ajar', '1', '2']) steps.push(`${m}.${s}`)
      await assertSucceeds(setDoc(at(db, 'aisyah'), misi({ rev: i + 2, city: next, steps: [...steps], done: three(...codes) })))
    }
  })

  it('guests stay in Madinah', async () => {
    const db = guest()
    await setDoc(doc(db, 'users/tetamu/heroes/hamzah'), hero())
    await assertSucceeds(setDoc(at(db, 'tetamu'), misi()))
    await assertSucceeds(setDoc(at(db, 'tetamu'), misi({ rev: 2, steps: ['MD-1.a'], done: three('MD') })))
    await assertFails(setDoc(at(db, 'tetamu'), misi({ rev: 3, steps: ['MD-1.a'], done: three('MD'), city: 'kufah' })))
    await assertFails(setDoc(at(db, 'tetamu'), misi({ rev: 3, steps: ['MD-1.a', 'KF-1.a'], done: three('MD') })))
  })

  it("a guest's Madinah may be carried into an account", async () => {
    const db = aisyah()
    await setDoc(doc(db, 'users/aisyah/heroes/hamzah'), hero())
    await assertSucceeds(setDoc(at(db, 'aisyah'), misi({ done: three('MD'), steps: ['MD-1.a'], works: '{"MD-1":[2,1]}' })))
  })

  it('unknown fields, odd ids and over-long drafts are refused; nothing is deleted', async () => {
    const db = aisyah()
    await under('aisyah', {})
    const odd: Record<string, unknown>[] = [
      { hint: 'x' },
      { steps: ['MD-4.a'] },
      { steps: ['MD-1.a.b'] },
      { steps: ['MD-1.z'] },
      { done: ['XX-1'] },
      { stories: ['H99'] },
      { stories: ['bebas'] },
      { draft: 'x'.repeat(4001) },
      { works: 'x'.repeat(12001) },
      { draft: { a: 1 } },
      { city: 'sanaa' },
      { steps: 'MD-1.a' },
    ]
    for (const o of odd) await assertFails(setDoc(at(db, 'aisyah'), misi({ rev: 2, ...o })))
    await assertFails(deleteDoc(at(db, 'aisyah')))
  })
})
