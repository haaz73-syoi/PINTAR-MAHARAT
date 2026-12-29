/*
 * A browser makes a click only of a finger that is alone on the screen. While the left thumb walks, the
 * right one could therefore press nothing: not Lari, not a door, not the bag. Here a tap that shared the
 * screen with another finger is a click as well. A tap that was alone stays the browser's own.
 */
const BUTTON = 'button, summary, a[href], [role="button"], [role="option"], [role="switch"]'
/** A finger that slid further than this (CSS pixels) was not a tap. */
const SLID = 18
/** How long the browser may take to bring a click of its own after all. */
const LATE = 500

interface Tap {
  button: HTMLElement | null
  x: number
  y: number
  alone: boolean
  /** It has pressed its button already, on the way down (`actOnTouch`). */
  done: boolean
}
const taps = new Map<number, Tap>()
/** The press made here, whose click by the browser must not count. `at`: when its finger left; Infinity until then. */
let made: { x: number; y: number; at: number } | null = null
let atOnce = ''
/** From now on these buttons act the moment a finger lands on them, not when it leaves. Only the Twilax edition asks for it. */
export const actOnTouch = (selector: string) => void (atOnce = selector)

const near = (e: MouseEvent, p: { x: number; y: number }) => Math.hypot(e.clientX - p.x, e.clientY - p.y) <= SLID

window.addEventListener(
  'pointerdown',
  (e) => {
    // A finger that pressed at once and was never told to have left: this is another one.
    if (e.isPrimary && made?.at === Infinity) made = null
    if (e.pointerType !== 'touch') return
    // The primary finger is by definition the first one down: whatever is still written here was lost.
    if (e.isPrimary) taps.clear()
    for (const other of taps.values()) other.alone = false
    const button = e.target instanceof Element ? e.target.closest<HTMLElement>(BUTTON) : null
    const done = !!button && atOnce !== '' && button.matches(atOnce)
    taps.set(e.pointerId, { button, x: e.clientX, y: e.clientY, alone: taps.size === 0, done })
    if (!done) return
    // Written down at once: should the press take its own button away (the card of the task does), the
    // browser may skip `pointerup` and still click whatever stands there now.
    made = { x: e.clientX, y: e.clientY, at: Infinity }
    button.click()
  },
  true,
)
window.addEventListener('pointercancel', (e) => void taps.delete(e.pointerId), true)
window.addEventListener(
  'pointerup',
  (e) => {
    const tap = taps.get(e.pointerId)
    taps.delete(e.pointerId)
    if (!tap?.button) return
    if (!tap.done) {
      if (tap.alone || !near(e, tap)) return
      tap.button.click()
    }
    made = { x: e.clientX, y: e.clientY, at: e.timeStamp }
  },
  true,
)
// Should the browser make that click by itself after all, it is not a second one: not on the same button,
// nor on whatever the first one opened under the finger.
window.addEventListener(
  'click',
  (e) => {
    if (!e.isTrusted || !made) return
    // When the finger left, not when a slow phone comes round to telling us.
    const same = e.timeStamp - made.at < LATE && near(e, made)
    made = null
    if (!same) return
    e.stopImmediatePropagation()
    e.preventDefault()
  },
  true,
)
