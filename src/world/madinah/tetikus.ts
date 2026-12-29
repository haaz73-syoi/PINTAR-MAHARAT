/*
 * Looking about with the mouse alone (the owner, 28 Dec 2026: "tak perlu click, just geser" and "bukan
 * hilangkan cursor"). Moving the mouse over the world turns the view, and the pointer stays where it is
 * seen. At the very edge of the window, where it can go no further, the view goes on turning that way.
 * Over a button nothing turns, nor while something is open over the world. Never the browser's Pointer
 * Lock: it hides the pointer, and takes Esc for itself. Only for a mouse: fingers stay as they were
 * (input.ts), and so does a drag with a button held.
 */
import { input, turnView } from './input'
import { useWorldReady } from './ready'

/** Radians for each pixel the mouse moves: from the middle of the window to its side is a quarter turn. */
const GESER = 0.0026
/** How wide the edge is, as a share of the window, and never more than so many pixels. */
const TEPI = 0.05
const TEPI_PX = 64
/** At the very edge: as many pixels of movement each second. */
const LAJU_X = 620
const LAJU_Y = 300

/** How far into the edge (0 to 1, softly), to the left or up below zero. */
export function tepi(at: number, size: number) {
  const lebar = Math.min(TEPI_PX, size * TEPI)
  const k = at < lebar ? (at - lebar) / lebar : at > size - 1 - lebar ? (at - (size - 1 - lebar)) / lebar : 0
  return Math.sign(k) * Math.min(1, Math.abs(k)) ** 1.6
}

export function attachTetikus(el: HTMLElement) {
  /** Where the mouse is, or null when it is not over the world. */
  let di: { x: number; y: number } | null = null
  let bingkai = 0
  let dahulu = 0

  const main = () => useWorldReady.getState().opened && !input.paused && !document.querySelector('.world__problem, dialog[open]')
  const henti = () => {
    cancelAnimationFrame(bingkai)
    bingkai = 0
  }
  const pusing = (kini: number) => {
    bingkai = 0
    if (!di || !main()) return
    const x = tepi(di.x, window.innerWidth)
    const y = tepi(di.y, window.innerHeight)
    if (!x && !y) return
    const dt = Math.min(0.05, Math.max(0, kini - dahulu) / 1000)
    dahulu = kini
    turnView(x * LAJU_X * dt, y * LAJU_Y * dt, GESER)
    bingkai = requestAnimationFrame(pusing)
  }

  const geser = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const lepas = di
    // A button held is a drag (input.ts); over the buttons and maps the mouse is only a pointer.
    di = !e.buttons && el.contains(e.target as Node) ? { x: e.clientX, y: e.clientY } : null
    if (!di || !main()) return henti()
    if (lepas) turnView(di.x - lepas.x, di.y - lepas.y, GESER)
    if (bingkai || (!tepi(di.x, window.innerWidth) && !tepi(di.y, window.innerHeight))) return
    dahulu = performance.now()
    bingkai = requestAnimationFrame(pusing)
  }
  /** Gone from the window, or a button is down: the edge pulls no more. */
  const pergi = () => {
    di = null
    henti()
  }

  window.addEventListener('pointermove', geser)
  window.addEventListener('pointerdown', pergi, true)
  window.addEventListener('blur', pergi)
  document.documentElement.addEventListener('pointerleave', pergi)
  return () => {
    pergi()
    window.removeEventListener('pointermove', geser)
    window.removeEventListener('pointerdown', pergi, true)
    window.removeEventListener('blur', pergi)
    document.documentElement.removeEventListener('pointerleave', pergi)
  }
}
