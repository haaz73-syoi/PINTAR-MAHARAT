import { useEffect } from 'react'
import { covered } from '../../app/settings'
import { useSession } from '../../app/session'
import { usePlace } from '../../app/place'
import { mayGo, useMisi } from '../../world/misi/store'

/**
 * Loads the journey of the character being played, and takes them to the city they were in.
 * Until that is known no world is opened, so nobody waits for Madinah on the way to Kufah.
 */
export function useMisiSession() {
  const uid = useSession((s) => s.account?.uid ?? null)
  const hero = useSession((s) => s.heroes?.[0]?.id ?? null)
  useEffect(() => {
    const who = hero ?? 'hamzah'
    let here = true
    void useMisi
      .getState()
      .start(hero ? uid : null, who)
      .then(() => {
        if (!here || !hero) return
        const { state } = useMisi.getState()
        const to = mayGo(state, state.city, useSession.getState().status !== 'ready') ? state.city : 'madinah'
        if (usePlace.getState().place !== to) void usePlace.getState().travel(to)
      })
    return () => {
      here = false
      useMisi.getState().stop()
    }
  }, [uid, hero])
}

/** Esc closes the panel that is open before it would open Tetapan. */
export function useMisiKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useMisi.getState()
      if (e.key !== 'Escape' || !st.panel || covered()) return
      e.stopImmediatePropagation()
      st.close()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
}
