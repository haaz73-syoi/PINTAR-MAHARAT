import { create } from 'zustand'

export type Screen = 'menu'
export type Dialog = 'none' | 'howTo' | 'comingSoon' | 'auth' | 'verify' | 'profile'

interface AppState {
  screen: Screen
  dialog: Dialog
  openDialog: (dialog: Dialog) => void
  closeDialog: () => void
}

export const useAppStore = create<AppState>((set) => ({
  screen: 'menu',
  dialog: 'none',
  openDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: 'none' }),
}))
