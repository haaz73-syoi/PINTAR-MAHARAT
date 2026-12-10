import { create } from 'zustand'
import i18n from '../i18n'
import type { Account, Profile } from '../firebase/account'
import type { HeroSave } from '../firebase/heroes'

/**
 * Where the player stands:
 * - signedOut: no account yet
 * - guest: playing without an account (Madinah only, no certificate)
 * - needsVerify: signed up with email, verification link not opened yet
 * - needsProfile: signed in, but no name and class yet
 * - ready: a full member with a profile
 */
export type SessionStatus = 'loading' | 'signedOut' | 'guest' | 'needsVerify' | 'needsProfile' | 'ready'

export type Journey = 'none' | 'start' | 'setup'

type AccountModule = typeof import('../firebase/account')
type HeroesModule = typeof import('../firebase/heroes')

let modulePromise: Promise<AccountModule> | null = null
/** The Firebase account code, loaded once and only when first needed. */
export function accountModule() {
  modulePromise ??= import('../firebase/account')
  return modulePromise
}

let heroesPromise: Promise<HeroesModule> | null = null
/** The characters' saves, loaded with the account code. */
export function heroesModule() {
  heroesPromise ??= import('../firebase/heroes')
  return heroesPromise
}

interface SessionState {
  status: SessionStatus
  account: Account | null
  profile: Profile | null
  /** Journeys started, most recently played first; null until loaded. */
  heroes: HeroSave[] | null
  /** Reads the player's journeys again (after starting or continuing one). */
  refreshHeroes: () => Promise<HeroSave[]>
  /**
   * What the player is on their way to, so each step opens the next by itself:
   * 'start' ends in the game, 'setup' (from the account chip) ends back at the menu.
   */
  journey: Journey
  setJourney: (journey: Journey) => void
  setProfile: (profile: Profile) => void
  /** Re-reads the account (after verifying the email). */
  refresh: () => Promise<void>
}

function statusOf(account: Account | null, profile: Profile | null): SessionStatus {
  if (!account) return 'signedOut'
  if (account.isGuest) return 'guest'
  if (account.needsVerify) return 'needsVerify'
  return profile ? 'ready' : 'needsProfile'
}

export const useSession = create<SessionState>((set, get) => ({
  status: 'loading',
  account: null,
  profile: null,
  heroes: null,
  refreshHeroes: async () => {
    const uid = get().account?.uid
    if (!uid) {
      set({ heroes: null })
      return []
    }
    const heroes = await (await heroesModule()).listHeroes(uid)
    set({ heroes })
    return heroes
  },
  journey: 'none',
  setJourney: (journey) => set({ journey }),
  setProfile: (profile) => set({ profile, status: statusOf(get().account, profile) }),
  refresh: async () => {
    const mod = await accountModule()
    const verified = await mod.checkVerified()
    const account = get().account
    if (!account || !verified) return
    const next = { ...account, needsVerify: false }
    const profile = await mod.loadProfile(next.uid).catch(() => null)
    set({ account: next, profile, status: statusOf(next, profile) })
    void get().refreshHeroes().catch(() => undefined)
  },
}))

/** Starts listening to Firebase once the menu has painted. */
export function startSession() {
  const begin = async () => {
    const mod = await accountModule()
    mod.setEmailLanguage(i18n.language)
    i18n.on('languageChanged', (lang) => mod.setEmailLanguage(lang))
    mod.watchAccount(async (account) => {
      let profile: Profile | null = null
      if (account && !account.isGuest && !account.needsVerify) {
        profile = await mod.loadProfile(account.uid).catch(() => null)
      }
      useSession.setState({ account, profile, heroes: null, status: statusOf(account, profile) })
      if (account && !account.needsVerify) void useSession.getState().refreshHeroes().catch(() => undefined)
    })
  }
  if ('requestIdleCallback' in window) requestIdleCallback(() => void begin(), { timeout: 1500 })
  else setTimeout(() => void begin(), 300)
}
