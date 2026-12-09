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

const aisyah = () => env.authenticatedContext('aisyah').firestore()
const bilal = () => env.authenticatedContext('bilal').firestore()
const stranger = () => env.unauthenticatedContext().firestore()

const profile = () => ({
  name: 'Aisyah',
  className: '1 Ibnu Sina',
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
    await assertSucceeds(updateDoc(doc(aisyah(), 'users/aisyah'), { className: '2 Ibnu Sina', updatedAt: serverTimestamp() }))
  })

  it('a profile cannot be deleted from the app', async () => {
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah'), profile()))
    await assertFails(deleteDoc(doc(aisyah(), 'users/aisyah')))
  })
})

describe('quiz attempts', () => {
  it('a student can record an attempt for themselves only', async () => {
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/attempts/a1'), attempt()))
    await assertFails(setDoc(doc(bilal(), 'users/aisyah/attempts/a2'), attempt()))
  })

  it('an attempt cannot be changed or deleted once written', async () => {
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/attempts/a1'), attempt()))
    await assertFails(updateDoc(doc(aisyah(), 'users/aisyah/attempts/a1'), { score: 5 }))
    await assertFails(deleteDoc(doc(aisyah(), 'users/aisyah/attempts/a1')))
  })

  it('a score above the total or an unknown level is refused', async () => {
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/attempts/a1'), { ...attempt(), score: 6 }))
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/attempts/a1'), { ...attempt(), level: 'legendary' }))
  })
})

describe('progress', () => {
  it('a student can save and read their own city progress', async () => {
    await assertSucceeds(setDoc(doc(aisyah(), 'users/aisyah/progress/madinah'), progress()))
    await assertSucceeds(getDoc(doc(aisyah(), 'users/aisyah/progress/madinah')))
    await assertFails(getDoc(doc(bilal(), 'users/aisyah/progress/madinah')))
  })

  it('more records than a city holds are refused', async () => {
    const tooMany = Array.from({ length: 9 }, (_, i) => `r${i}`)
    await assertFails(setDoc(doc(aisyah(), 'users/aisyah/progress/madinah'), { ...progress(), records: tooMany }))
  })
})

describe('everything else', () => {
  it('collections outside /users are closed', async () => {
    await assertFails(setDoc(doc(aisyah(), 'teachers/aisyah'), { name: 'x' }))
    await assertFails(getDoc(doc(aisyah(), 'teachers/aisyah')))
  })
})
