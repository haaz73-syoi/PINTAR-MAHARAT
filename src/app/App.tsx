import { Suspense, lazy, useEffect, useState } from 'react'
import { MainMenu } from '../ui/MainMenu'
import { Dialogs } from '../ui/Dialogs'
import { MENU_ART, MenuArt } from '../ui/MenuArt'
import './App.css'

// The 3D world is heavy; load it after the interface so the menu appears at once.
const DesertBackdrop = lazy(() => import('../world/DesertBackdrop'))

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

export function App() {
  const art = useMenuArt()
  return (
    <div className="app">
      <div className="app__world" aria-hidden="true">
        {art === 'ready' && <MenuArt />}
        {art === 'missing' && (
          <Suspense fallback={null}>
            <DesertBackdrop />
          </Suspense>
        )}
      </div>
      <MainMenu />
      <Dialogs />
    </div>
  )
}
