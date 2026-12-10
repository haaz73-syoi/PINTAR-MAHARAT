// The Firebase services RAWI uses, created once. Loaded lazily with the account code.
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { firebaseApp } from './app'

export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)

// Local test runs talk to the Firebase emulators instead of the real project.
if (import.meta.env.VITE_USE_EMULATORS === '1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}
