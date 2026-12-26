/*
 * A browser makes a click only of the first finger on the screen. While the left thumb walks, the right
 * one could therefore press nothing: not Lari, not a door, not the bag. Here a tap of any later finger
 * on a button is a click as well.
 */
const BUTTON = 'button, [role="button"], [role="option"], [role="switch"]'
/** A finger that slid further than this (CSS pixels) was not a tap. */
const SLID = 18

const down = new Map<number, { button: HTMLElement; x: number; y: number }>()
let made: { button: HTMLElement; at: number } | null = null

window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.isPrimary || e.pointerType !== 'touch') return
    const button = e.target instanceof Element ? e.target.closest<HTMLElement>(BUTTON) : null
    if (button) down.set(e.pointerId, { button, x: e.clientX, y: e.clientY })
  },
  true,
)
window.addEventListener('pointercancel', (e) => void down.delete(e.pointerId), true)
window.addEventListener(
  'pointerup',
  (e) => {
    const d = down.get(e.pointerId)
    down.delete(e.pointerId)
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > SLID) return
    d.button.click()
    made = { button: d.button, at: performance.now() }
  },
  true,
)
// Should a browser make that click by itself after all, it is not a second one.
window.addEventListener(
  'click',
  (e) => {
    if (!e.isTrusted || !made || performance.now() - made.at > 500 || !(e.target instanceof Node) || !made.button.contains(e.target)) return
    e.stopImmediatePropagation()
    e.preventDefault()
  },
  true,
)
