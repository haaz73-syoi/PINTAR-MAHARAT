/*
 * Player input shared by the keyboard, the touch joystick and the camera drag.
 * Plain module state read every frame: no React re-renders while moving.
 */

export const input = {
  /** Joystick or keys: x = right, y = forward, each -1..1. */
  moveX: 0,
  moveY: 0,
  run: false,
  /** Camera orbit, radians. */
  yaw: 0,
  pitch: 0.32,
  /** Set by the touch joystick; keys are added on top. */
  stickX: 0,
  stickY: 0,
  stickRun: false,
  /** Interaction requested (E key or the tap button); consumed by the world. */
  interact: false,
}

const keys = new Set<string>()

function sync() {
  const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
  const ky = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
  const x = kx + input.stickX
  const y = ky + input.stickY
  const len = Math.hypot(x, y)
  input.moveX = len > 1 ? x / len : x
  input.moveY = len > 1 ? y / len : y
  input.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || input.stickRun
}

export function setStick(x: number, y: number) {
  input.stickX = x
  input.stickY = y
  sync()
}

export function setStickRun(on: boolean) {
  input.stickRun = on
  sync()
}

const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
}

function down(e: KeyboardEvent) {
  if (isTyping(e)) return
  if (MOVE_KEYS.has(e.code)) {
    keys.add(e.code)
    if (e.code.startsWith('Arrow')) e.preventDefault()
    sync()
  }
  if (e.code === 'KeyE' || e.code === 'Enter') input.interact = true
}

function up(e: KeyboardEvent) {
  keys.delete(e.code)
  sync()
}

function clear() {
  keys.clear()
  sync()
}

export function attachKeyboard() {
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', clear)
  return () => {
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', clear)
    clear()
  }
}

/** Drag anywhere on the world to look around (mouse or a finger off the joystick). */
export function attachLook(el: HTMLElement) {
  let id: number | null = null
  let lx = 0
  let ly = 0
  const start = (e: PointerEvent) => {
    if (id !== null) return
    id = e.pointerId
    lx = e.clientX
    ly = e.clientY
    el.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return
    const k = 0.0055
    input.yaw -= (e.clientX - lx) * k
    input.pitch = Math.min(1.05, Math.max(0.08, input.pitch + (e.clientY - ly) * k * 0.7))
    lx = e.clientX
    ly = e.clientY
  }
  const end = (e: PointerEvent) => {
    if (e.pointerId === id) id = null
  }
  el.addEventListener('pointerdown', start)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', end)
  el.addEventListener('pointercancel', end)
  return () => {
    el.removeEventListener('pointerdown', start)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', end)
    el.removeEventListener('pointercancel', end)
  }
}
