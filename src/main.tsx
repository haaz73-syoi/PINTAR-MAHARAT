import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app/jari'
import './i18n'
import './styles/global.css'
import { App } from './app/App'
import { startSession } from './app/session'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

startSession()
