import { Suspense, lazy, useEffect, useState } from 'react'
import { MainMenu } from '../ui/MainMenu'
import { Dialogs } from '../ui/Dialogs'
import { MENU_ART, MenuArt } from '../ui/MenuArt'
import { RotateDevice } from '../ui/RotateDevice'
import { attachTaps } from '../audio/mixer'
import { useMusic } from '../audio/music'
import { startWatch } from '../solat/solat'
import { CallToPrayer } from '../ui/solat/CallToPrayer'
import { useSettings } from './settings'
import { useAppStore } from './store'
import './place'
import './App.css'

// The 3D world is heavy; load it after the interface so the menu appears at once.
const DesertBackdrop = lazy(() => import('../world/DesertBackdrop'))
const HeroSelect = lazy(() => import('../ui/heroes/HeroSelect').then((m) => ({ default: m.HeroSelect })))
const Perjalanan = lazy(() => import('../ui/peta/Perjalanan').then((m) => ({ default: m.Perjalanan })))
const Settings = lazy(() => import('../ui/settings/Settings').then((m) => ({ default: m.Settings })))
const Prologue = lazy(() => import('../ui/heroes/Prologue').then((m) => ({ default: m.Prologue })))

/** Shows the menu painting when it exists, and the 3D desert when it does not. */
function useMenuArt() {
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')
  useEffect(() => {
    const img = new Image()
    img.onload = () => setState('ready')
    img.onerror = () => setState('missing')
    img.src = MENU_ART
  }, [])
  return state
}

// Test builds only (emulators): open straight into Madinah with #dunia, or at the map with #peta, for screenshots.
if (import.meta.env.VITE_USE_EMULATORS === '1') {
  if (window.location.hash === '#dunia') useAppStore.getState().showWorld()
  if (window.location.hash === '#peta') useAppStore.getState().showPeta()
}

export function App() {
  const art = useMenuArt()
  const screen = useAppStore((s) => s.screen)
  const prologueHero = useAppStore((s) => s.prologueHero)
  const settings = useSettings((s) => s.page !== null)
  // The song belongs to the screens before the world; as it opens the song dies away, and no journey brings it back.
  const front = useAppStore((s) => !s.entered)
  useEffect(() => attachTaps(), [])
  useEffect(() => startWatch(), [])
  useEffect(() => useMusic.getState().atFront(front), [front])
  return (
    <div className="app">
      {/* Under Tetapan nothing can be reached, by pointer, key or screen reader. */}
      <div className="app__screens" inert={settings}>
        {screen === 'menu' && (
          <>
            <div className="app__world" aria-hidden="true">
              {art === 'ready' && <MenuArt />}
              {art === 'missing' && (
                <Suspense fallback={null}>
                  <DesertBackdrop />
                </Suspense>
              )}
            </div>
            <MainMenu />
          </>
        )}
        <Suspense fallback={null}>
          {screen === 'heroes' && <HeroSelect />}
          {screen === 'prologue' && prologueHero && <Prologue hero={prologueHero} />}
          {(screen === 'peta' || screen === 'world') && <Perjalanan />}
        </Suspense>
      </div>
      <Suspense fallback={null}>{settings && <Settings />}</Suspense>
      <Dialogs />
      <CallToPrayer />
      <RotateDevice />
    </div>
  )
}
