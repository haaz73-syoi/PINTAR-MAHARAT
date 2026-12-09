import { Suspense, lazy } from 'react'
import { MainMenu } from '../ui/MainMenu'
import { Dialogs } from '../ui/Dialogs'
import './App.css'

// The 3D world is heavy; load it after the interface so the menu appears at once.
const DesertBackdrop = lazy(() => import('../world/DesertBackdrop'))

export function App() {
  return (
    <div className="app">
      <div className="app__world" aria-hidden="true">
        <Suspense fallback={null}>
          <DesertBackdrop />
        </Suspense>
      </div>
      <MainMenu />
      <Dialogs />
    </div>
  )
}
