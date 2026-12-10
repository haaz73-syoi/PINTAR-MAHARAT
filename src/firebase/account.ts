// Accounts: guests, Google, and email with verification; plus the student profile.
// This module is loaded lazily (see src/app/session.ts) so the main menu appears at once.
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  linkWithCredential,
  linkWithPopup,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { FirebaseError } from 'firebase/app'
import { firebaseApp } from './app'

const auth = getAuth(firebaseApp)
const db = getFirestore(firebaseApp)

// Local test runs talk to the Firebase emulators instead of the real project.
if (import.meta.env.VITE_USE_EMULATORS === '1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

/** The only city a guest may explore. */
export const GUEST_CITY = 'madinah'

export type Form = 1 | 2 | 3 | 4 | 5

export interface Profile {
  name: string
  form: Form
  className: string
  language: 'ms' | 'en' | 'ar'
}

export interface Account {
  uid: string
  email: string | null
  isGuest: boolean
  /** Signed up with email and password but has not opened the verification link yet. */
  needsVerify: boolean
}

function toAccount(user: User): Account {
  const usesPassword = user.providerData.some((p) => p.providerId === 'password')
  return {
    uid: user.uid,
    email: user.email,
    isGuest: user.isAnonymous,
    needsVerify: !user.isAnonymous && usesPassword && !user.emailVerified,
  }
}

/** Emails from Firebase (verification, password reset) follow the game's language. */
export function setEmailLanguage(language: string) {
  auth.languageCode = language
}

export function watchAccount(callback: (account: Account | null) => void) {
  // Token changes also cover a guest joining an account (same uid, new sign-in method).
  return onIdTokenChanged(auth, (user) => callback(user ? toAccount(user) : null))
}

// ---------------------------------------------------------------- guest progress

interface Progress {
  records: string[]
  quizzesPassed: string[]
  sanad: boolean
}

async function readProgress(uid: string, city: string): Promise<Progress | null> {
  const snap = await getDoc(doc(db, 'users', uid, 'progress', city))
  return snap.exists() ? (snap.data() as Progress) : null
}

/** Adds a guest's Madinah records and passed quizzes to an existing account. */
async function mergeProgress(uid: string, guest: Progress | null) {
  if (!guest) return
  const mine = await readProgress(uid, GUEST_CITY)
  const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])]
  await setDoc(doc(db, 'users', uid, 'progress', GUEST_CITY), {
    records: union(mine?.records, guest.records),
    quizzesPassed: union(mine?.quizzesPassed, guest.quizzesPassed),
    sanad: mine?.sanad ?? false,
    updatedAt: serverTimestamp(),
  })
}

/** Reads what a guest has done, so it is not lost when they sign in to an older account. */
async function guestProgressBeforeSwitch(): Promise<Progress | null> {
  const user = auth.currentUser
  if (!user?.isAnonymous) return null
  try {
    return await readProgress(user.uid, GUEST_CITY)
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- sign-in

export async function playAsGuest() {
  await signInAnonymously(auth)
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const user = auth.currentUser
  if (!user?.isAnonymous) {
    await signInWithPopup(auth, provider)
    return
  }
  // A guest keeps everything: the Google account is joined to the same player.
  try {
    await linkWithPopup(user, provider)
  } catch (error) {
    if (!(error instanceof FirebaseError) || error.code !== 'auth/credential-already-in-use') throw error
    // This Google account already plays RAWI: switch to it and bring the guest's work along.
    const credential = GoogleAuthProvider.credentialFromError(error)
    if (!credential) throw error
    const guest = await guestProgressBeforeSwitch()
    const { user: existing } = await signInWithCredential(auth, credential)
    await mergeProgress(existing.uid, guest)
  }
}

export async function registerWithEmail(email: string, password: string) {
  const user = auth.currentUser
  const result = user?.isAnonymous
    ? await linkWithCredential(user, EmailAuthProvider.credential(email, password))
    : await createUserWithEmailAndPassword(auth, email, password)
  await sendEmailVerification(result.user)
}

export async function signInWithEmail(email: string, password: string) {
  const guest = await guestProgressBeforeSwitch()
  const { user } = await signInWithEmailAndPassword(auth, email, password)
  if (user.emailVerified) await mergeProgress(user.uid, guest)
}

export async function sendPasswordReset(email: string) {
  await sendPasswordResetEmail(auth, email)
}

export async function resendVerification() {
  if (auth.currentUser) await sendEmailVerification(auth.currentUser)
}

/** After the student opens the link in their email: true once Firebase agrees. */
export async function checkVerified(): Promise<boolean> {
  const user = auth.currentUser
  if (!user) return false
  await user.reload()
  if (!user.emailVerified) return false
  // A fresh token carries email_verified to the security rules.
  await user.getIdToken(true)
  return true
}

export async function signOut() {
  await firebaseSignOut(auth)
}

// ---------------------------------------------------------------- profile

export async function loadProfile(uid: string): Promise<Profile | null> {
  const snap = await getDoc(doc(db, 'users', uid))
  if (!snap.exists()) return null
  const { name, form, className, language } = snap.data()
  return { name, form, className, language }
}

/** Tidies what a student types: no edge spaces, no doubled spaces. */
export function tidy(text: string) {
  return text.trim().replace(/\s+/g, ' ')
}

export async function saveProfile(uid: string, profile: Profile, isNew: boolean) {
  const clean = { ...profile, name: tidy(profile.name), className: tidy(profile.className) }
  const ref = doc(db, 'users', uid)
  if (isNew) {
    await setDoc(ref, { ...clean, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  } else {
    await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() })
  }
  return clean
}

// ---------------------------------------------------------------- errors

/** Turns a Firebase error into an i18n key under `authError.`; null when nothing needs saying. */
export function errorKey(error: unknown): string | null {
  const code = error instanceof FirebaseError ? error.code : ''
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null
    case 'auth/invalid-email':
      return 'invalidEmail'
    case 'auth/missing-password':
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'weakPassword'
    case 'auth/email-already-in-use':
    case 'auth/credential-already-in-use':
      return 'emailInUse'
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'wrongCredentials'
    case 'auth/too-many-requests':
      return 'tooMany'
    case 'auth/popup-blocked':
      return 'popupBlocked'
    case 'auth/network-request-failed':
      return 'network'
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'notEnabled'
    default:
      return 'generic'
  }
}
