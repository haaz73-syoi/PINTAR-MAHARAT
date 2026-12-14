import { create } from 'zustand'
import type { HeroId } from '../firebase/heroes'

/** menu: the main menu; heroes: choosing a character; prologue: a character's opening story; world: Madinah. */
export type Screen = 'menu' | 'heroes' | 'prologue' | 'world'
export type Dialog = 'none' | 'howTo' | 'comingSoon' | 'auth' | 'verify' | 'profile'

interface AppState {
  screen: Screen
  dialog: Dialog
  /** The character whose prologue is showing. */
  prologueHero: HeroId | null
  openDialog: (dialog: Dialog) => void
  closeDialog: () => void
  showHeroes: () => void
  showPrologue: (hero: HeroId) => void
  showMenu: () => void
  showWorld: () => void
}

export const useAppStore = create<AppState>((set) => ({
  screen: 'menu',
  dialog: 'none',
  prologueHero: null,
  openDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: 'none' }),
  showHeroes: () => set({ screen: 'heroes', dialog: 'none' }),
  showPrologue: (hero) => set({ screen: 'prologue', prologueHero: hero, dialog: 'none' }),
  showMenu: () => set({ screen: 'menu', prologueHero: null }),
  showWorld: () => set({ screen: 'world', prologueHero: null, dialog: 'none' }),
}))
