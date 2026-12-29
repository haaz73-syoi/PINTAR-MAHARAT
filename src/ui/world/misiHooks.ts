import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { Language } from '../../i18n'
import { covered, useSettings } from '../../app/settings'
import { useSession } from '../../app/session'
import { usePlace } from '../../app/place'
import { useAppStore } from '../../app/store'
import { useBab1 } from '../../world/madinah/bab1/store'
import { muatKota } from '../../world/misi/muat'
import { mayGo, useMisi, type Panel } from '../../world/misi/store'
import { misiDahulu } from '../../world/misi/tanda'

/**
 * Loads the journey of the character being played, for the map of the cities and the world alike. On the
 * map the player chooses where to; a world opened without it takes them to the city they were in, and
 * until that is known none is opened, so nobody waits for Madinah on the way to Kufah.
 */
export function useMisiSession() {
  const uid = useSession((s) => s.account?.uid ?? null)
  const hero = useSession((s) => s.heroes?.[0]?.id ?? null)
  const place = usePlace((s) => s.place)
  const { i18n } = useTranslation()
  const bahasa = i18n.language as Language
  useEffect(() => {
    const who = hero ?? 'hamzah'
    let here = true
    void useMisi
      .getState()
      .start(hero ? uid : null, who)
      .then(() => {
        if (!here || !hero || useAppStore.getState().screen !== 'world') return
        const { state } = useMisi.getState()
        const to = mayGo(state, state.city, useSession.getState().status !== 'ready') ? state.city : 'madinah'
        if (usePlace.getState().place !== to) void usePlace.getState().travel(to)
      })
    return () => {
      here = false
      useMisi.getState().stop()
    }
  }, [uid, hero])
  // The missions of the city one is in, in the language chosen.
  const inWorld = useAppStore((s) => s.screen === 'world')
  useEffect(() => void (inWorld && muatKota(place, bahasa)), [inWorld, place, bahasa])
}

/** Keys that open something else in the world: they rest while a panel of the journey is read. */
const LAIN = /^(Key[BHKMT]|(Digit|Numpad)[1-5])$/

/** Bayyinah (H, T) and the journal (K) while the missions lead; Esc closes the panel that is open before it would open Tetapan. */
export function useMisiKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useMisi.getState()
      if (covered()) return
      const el = e.target as HTMLElement | null
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')
      const { panel } = st
      if (panel && e.key === 'Escape') {
        e.stopImmediatePropagation()
        return st.close()
      }
      if (typing || e.repeat) return
      if (panel) {
        if (!LAIN.test(e.code)) return
        e.stopImmediatePropagation()
        if (panel.kind === 'jurnal' && e.code === 'KeyK') st.close()
        if (panel.kind === 'bayyinah' && (e.code === 'KeyH' || e.code === 'KeyT')) st.close()
        return
      }
      if ((st.status !== 'ready' && st.status !== 'local') || useBab1.getState().panel || document.querySelector('.bigmap') || !misiDahulu()) return
      const buka: Panel | null = e.code === 'KeyK' ? { kind: 'jurnal' } : e.code === 'KeyT' || (e.code === 'KeyH' && useSettings.getState().now.hints) ? { kind: 'bayyinah' } : null
      if (!buka) return
      e.stopImmediatePropagation()
      st.open(buka)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
}
