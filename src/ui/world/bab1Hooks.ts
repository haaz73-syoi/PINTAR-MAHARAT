import { useEffect } from 'react'
import { useSession } from '../../app/session'
import { settingsOpen, useSettings } from '../../app/settings'
import { useBab1, watchEnergy } from '../../world/madinah/bab1/store'

/** Loads Bab 1 for the character being played, and saves on the way out. */
export function useBab1Session() {
  const uid = useSession((s) => s.account?.uid ?? null)
  const hero = useSession((s) => s.heroes?.[0]?.id ?? null)
  useEffect(() => {
    if (!hero) return
    void useBab1.getState().start(uid, hero)
    return () => useBab1.getState().stop()
  }, [uid, hero])
  useEffect(() => watchEnergy(), [])
}

/** T, K, B, H and Esc while walking (not while typing, and not when the big map is open). */
export function useBab1Keys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (settingsOpen()) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      const st = useBab1.getState()
      if (st.status !== 'ready' && st.status !== 'local') return
      if (e.key === 'Escape' && st.panel) {
        // Capture: Esc closes the panel before it would leave the world.
        e.stopImmediatePropagation()
        st.close()
        return
      }
      if (document.querySelector('.bigmap')) return
      const want = ({ KeyT: 'timeline', KeyK: 'kitab', KeyB: 'barang' } as const)[e.code as 'KeyT']
      if (want) {
        if (st.panel === want) st.close()
        else st.open(want)
      }
      if (e.code === 'KeyH' && !st.panel && useSettings.getState().now.hints) st.nextHint()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
}

