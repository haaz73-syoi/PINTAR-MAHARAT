/*
 * Twilax's pause menu lies over the game while the page itself stays in front, so the game has to be
 * told. It already knows what to do when another tab covers it (the sound rests, the energy is saved,
 * the prayer watch waits): a pause is told to it as exactly that. Besides, no picture is drawn, and
 * every key and finger that was down is let go, because its release will never be heard.
 *
 * Loaded before the game, so that the game asks for its frames here.
 */
import { twilax } from '@twilax/sdk'
import { semuaDitulis } from './simpanan'

let paused = false
export const dijeda = () => paused

/* ---------------------------------------------------------------- frames */

const ask = window.requestAnimationFrame.bind(window)
const drop = window.cancelAnimationFrame.bind(window)
/** Asked for during a pause, under a number below zero; `given` has the real number once it runs. */
const held = new Map<number, FrameRequestCallback>()
const given = new Map<number, number>()
let last = 0

window.requestAnimationFrame = (draw) => {
  if (!paused) return ask(draw)
  held.set(--last, draw)
  return last
}
window.cancelAnimationFrame = (id) => {
  if (id >= 0) return drop(id)
  held.delete(id)
  const real = given.get(id)
  if (real !== undefined) drop(real)
  given.delete(id)
}

function drawAgain() {
  const all = [...held]
  held.clear()
  for (const [id, draw] of all)
    given.set(
      id,
      ask((t) => {
        given.delete(id)
        draw(t)
      }),
    )
}

/* ---------------------------------------------------------------- keys and fingers */

const fingers = new Map<number, { at: EventTarget; kind: string }>()
window.addEventListener('pointerdown', (e) => e.target && fingers.set(e.pointerId, { at: e.target, kind: e.pointerType }), true)
for (const end of ['pointerup', 'pointercancel'] as const) window.addEventListener(end, (e) => void fingers.delete(e.pointerId), true)

function letGo() {
  for (const [pointerId, { at, kind }] of [...fingers]) at.dispatchEvent(new PointerEvent('pointercancel', { pointerId, pointerType: kind, bubbles: true }))
  fingers.clear()
  window.dispatchEvent(new Event('blur'))
}

/* ---------------------------------------------------------------- the pause */

function cover(on: boolean) {
  const page = document as unknown as Record<string, unknown>
  if (on) {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
  } else {
    delete page.visibilityState
    delete page.hidden
  }
  document.documentElement.toggleAttribute('data-dijeda', on)
  document.dispatchEvent(new Event('visibilitychange'))
}

twilax.onPause(async () => {
  if (paused) return
  letGo()
  paused = true
  cover(true)
  // What the game wants to save because of this is asked for a few steps from here; then wait for it.
  for (let i = 0; i < 20; i++) await null
  await semuaDitulis()
})

twilax.onResume(() => {
  if (!paused) return
  paused = false
  cover(false)
  drawAgain()
})
