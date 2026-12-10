// Sambungan ke projek Firebase RAWI.
// Konfigurasi ini bukan rahsia: ia "alamat" projek dan memang dihantar ke pelayar.
// Data murid dilindungi oleh firestore.rules, bukan oleh konfigurasi ini.
// Google Analytics sengaja tidak digunakan (privasi murid bawah umur).
import { initializeApp } from 'firebase/app'

const firebaseConfig = {
  apiKey: 'AIzaSyCll8f57Kx7uVSkanSEkKlMFTSt-cSZ6VA',
  authDomain: 'rawi-d6fde.firebaseapp.com',
  projectId: 'rawi-d6fde',
  storageBucket: 'rawi-d6fde.firebasestorage.app',
  messagingSenderId: '548801974262',
  appId: '1:548801974262:web:4c97910ec03d220beb01d7',
}

export const firebaseApp = initializeApp(firebaseConfig)
