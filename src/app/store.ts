import { create } from 'zustand'
import type { HeroId } from '../firebase/heroes'

/** menu: the main menu; heroes: choosing a character; prologue: a character's opening story;
 *  peta: the map of the seven cities; world: the city chosen on it. */
export type Screen = 'menu' | 'heroes' | 'prologue' | 'peta' | 'world'
export type Dialog = 'none' | 'howTo' | 'comingSoon' | 'auth' | 'verify' | 'profile'

interface AppState {
  screen: Screen
  dialog: Dialog
  /** The world has been seen since the last menu: from here on its own sounds are heard, not the song. */
  entered: boolean
  /** The character whose prologue is showing. */
  prologueHero: HeroId | null
  openDialog: (dialog: Dialog) => void
  closeDialog: () => void
  showHeroes: () => void
  showPrologue: (hero: HeroId) => void
  showMenu: () => void
  showPeta: () => void
  showWorld: () => void
  enter: () => void
}

export const useAppStore = create<AppState>((set) => ({
  screen: 'menu',
  dialog: 'none',
  entered: false,
  prologueHero: null,
  openDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: 'none' }),
  showHeroes: () => set({ screen: 'heroes', dialog: 'none' }),
  showPrologue: (hero) => set({ screen: 'prologue', prologueHero: hero, dialog: 'none' }),
  showMenu: () => set({ screen: 'menu', prologueHero: null, entered: false }),
  showPeta: () => set({ screen: 'peta', prologueHero: null, dialog: 'none', entered: false }),
  showWorld: () => set({ screen: 'world', prologueHero: null, dialog: 'none' }),
  enter: () => set({ entered: true }),
}))
