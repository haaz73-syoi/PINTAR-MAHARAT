/*
 * Looking about with the mouse alone (the owner, 28 Dec 2026: "tak perlu click, just geser"). While one
 * walks, the browser holds the pointer (Pointer Lock) and every move of the mouse turns the view. As soon
 * as something is open over the world (a talk, a map, the settings) the pointer is there again, for the
 * buttons; it is there too for as long as Alt is held. A browser gives the pointer away only after a key
 * or a click, so until then, or where it refuses, moving over the world turns the view all the same.
 * Only for a mouse: fingers stay as they were (input.ts).
 */
import { input, turnView } from './input'
import { useWorldReady } from './ready'

/** Radians for each pixel the mouse moves; less than a drag, which has the width of the window only. */
const GESER = 0.0026
/** Some mice send a wild jump now and then (px). */
const LOMPAT = 160
/** Taking hold of the pointer moves it, and that is no movement of the hand (ms). */
const PEGANGAN = 120
/** After Esc a browser gives the pointer back only a while later (ms). */
const REHAT = 1300

/** The pointer is held, so nothing on the screen can be clicked. */
const dipegang = () => document.pointerLockElement !== null

export function attachTetikus(el: HTMLElement) {
  /** A mouse has been moved here: on a phone the pointer is never asked for. */
  let ada = false
  let alt = false
  /** The pointer was let go by us, not by the player's Esc. */
  let sengaja = false
  let cubaLagi = 0
  /** When it was last asked for, or given. */
  let pegangPada = -Infinity
  let escPada = 0
  /** A finger or button that is down turns the view itself (input.ts). */
  let tekan = false

  const main = () => useWorldReady.getState().opened && !input.paused && !alt && !document.querySelector('.world__problem, dialog[open]')
  const pegang = () => {
    if (!ada || !main() || dipegang() || performance.now() < cubaLagi || !document.hasFocus()) return
    pegangPada = performance.now()
    cubaLagi = pegangPada + REHAT
    // Refused (no key or click yet, or a page that may not): the view turns without it.
    try {
      void Promise.resolve(el.requestPointerLock?.() as unknown).catch(() => {})
    } catch {
      /* an old browser */
    }
  }
  const lepas = () => {
    if (document.pointerLockElement !== el) return
    sengaja = true
    document.exitPointerLock()
  }
  const segar = () => {
    if (main()) {
      cubaLagi = Math.min(cubaLagi, performance.now())
      pegang()
    } else lepas()
  }

  const geser = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    ada = true
    if (tekan && !dipegang()) return
    // Not held: only over the world itself, never over a button on the way to it.
    // Something may have opened without telling: the pointer is given back at the first move.
    if (!main()) return lepas()
    if (!dipegang() && !el.contains(e.target as Node)) return
    if (performance.now() - pegangPada < PEGANGAN) return
    const had = (v: number) => Math.max(-LOMPAT, Math.min(LOMPAT, v))
    turnView(had(e.movementX), had(e.movementY), GESER)
  }
  const turun = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    ada = true
    tekan = true
    if (el.contains(e.target as Node)) pegang()
  }
  const naik = () => void (tekan = false)
  const kekunci = (e: KeyboardEvent) => {
    if (e.key === 'Escape') escPada = performance.now()
    else if (e.key === 'Alt') {
      if (!useWorldReady.getState().opened || input.paused) return
      // Else the browser's own menu takes the keys.
      e.preventDefault()
      alt = true
      lepas()
    } else pegang()
  }
  const lepasKekunci = (e: KeyboardEvent) => {
    if (e.key !== 'Alt' || !alt) return
    e.preventDefault()
    alt = false
    segar()
  }
  const pergi = () => {
    alt = false
    tekan = false
  }
  const berubah = () => {
    if (dipegang()) {
      sengaja = false
      pegangPada = performance.now()
      // Something opened while the browser was still thinking.
      if (!main()) lepas()
      return
    }
    const kita = sengaja
    sengaja = false
    tekan = false
    if (kita) return
    cubaLagi = performance.now() + REHAT
    // Esc: many browsers take the key for themselves, but in the game it opens Tetapan.
    window.setTimeout(() => {
      if (!document.hasFocus() || !main() || performance.now() - escPada < 400) return
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    }, 60)
  }

  window.addEventListener('pointermove', geser)
  window.addEventListener('pointerdown', turun, true)
  window.addEventListener('pointerup', naik, true)
  window.addEventListener('keydown', kekunci, true)
  window.addEventListener('keyup', lepasKekunci, true)
  window.addEventListener('blur', pergi)
  document.addEventListener('pointerlockchange', berubah)
  input.onPause = segar
  const senyap = useWorldReady.subscribe((s, was) => void (s.opened !== was.opened && segar()))
  return () => {
    senyap()
    input.onPause = null
    lepas()
    window.removeEventListener('pointermove', geser)
    window.removeEventListener('pointerdown', turun, true)
    window.removeEventListener('pointerup', naik, true)
    window.removeEventListener('keydown', kekunci, true)
    window.removeEventListener('keyup', lepasKekunci, true)
    window.removeEventListener('blur', pergi)
    document.removeEventListener('pointerlockchange', berubah)
  }
}
