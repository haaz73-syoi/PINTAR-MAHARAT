/*
 * Player input shared by the keyboard, the touch joystick and the camera drag.
 * Plain module state read every frame: no React re-renders while moving.
 */

/** Lowest pitch: dragging down past level looks up, to about 60 degrees above the horizon. */
export const LOOK_UP_MIN = -0.75

export const input = {
  /** Joystick or keys: x = right, y = forward, each -1..1. */
  moveX: 0,
  moveY: 0,
  run: false,
  /** Camera orbit, radians. */
  yaw: 0,
  pitch: 0.32,
  /** Camera distance as a share of the normal distance: ZOOM_MIN (face close-up) .. ZOOM_MAX. */
  zoom: 1,
  /** Set by the touch joystick; keys are added on top. */
  stickX: 0,
  stickY: 0,
  stickRun: false,
  /** Interaction requested (E key or the tap button); consumed by the world. */
  interact: false,
  /** True while something is open over the world: the traveller stands still. */
  paused: false,
  /** Told when `paused` may have changed (tetikus.ts gives the pointer back, or takes it). */
  onPause: null as (() => void) | null,
}

/** How the camera answers a drag (Tetapan, Kawalan): 1 is the usual speed. */
export const lookFeel = { speed: 1, invert: false }

export const ZOOM_MIN = 0.13
export const ZOOM_MAX = 1.35

/** Multiply the camera distance by f (below 1 = closer), within the limits. */
export function zoomBy(f: number) {
  input.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, input.zoom * f))
}

const keys = new Set<string>()

function sync() {
  const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
  const ky = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
  const x = kx + input.stickX
  const y = ky + input.stickY
  const len = Math.hypot(x, y)
  const k = input.paused ? 0 : len > 1 ? 1 / len : 1
  input.moveX = x * k
  input.moveY = y * k
  input.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || input.stickRun
}

export function setStick(x: number, y: number) {
  input.stickX = x
  input.stickY = y
  sync()
}

/** What the traveller waits for. Each may come while another is still open. */
type Wait = 'panel' | 'misi' | 'settings' | 'prayer' | 'ask'
const waits = new Set<Wait>()

export function setPaused(on: boolean, why: Wait = 'panel') {
  if (on) waits.add(why)
  else waits.delete(why)
  input.paused = waits.size > 0
  sync()
  input.onPause?.()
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
    // While something is open over the world, the arrows scroll that.
    if (e.code.startsWith('Arrow') && !input.paused) e.preventDefault()
    sync()
  }
  // While a map or panel is open, E / Enter belong to it (never to a door behind it).
  if ((e.code === 'KeyE' || e.code === 'Enter') && !input.paused) input.interact = true
  if (input.paused) return
  if (e.code === 'Equal' || e.code === 'NumpadAdd') zoomBy(0.8)
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoomBy(1.25)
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

/** Turns the view by so many pixels, k radians each. */
export function turnView(dx: number, dy: number, k: number) {
  k *= lookFeel.speed
  input.yaw -= dx * k
  // Below zero the player looks up (sky, domes, minarets); see Player.tsx.
  input.pitch = Math.min(1.05, Math.max(LOOK_UP_MIN, input.pitch + dy * k * (lookFeel.invert ? -0.7 : 0.7)))
}

/**
 * Drag anywhere on the world to look around (a finger off the joystick, or a mouse button held; a mouse
 * alone does it too: tetikus.ts).
 * Mouse wheel / two-finger trackpad scroll, or pinching with two fingers, zooms in and
 * out, right up to the character's face.
 */
export function attachLook(el: HTMLElement) {
  const pts = new Map<number, { x: number; y: number }>()
  let pinch = 0
  const spread = () => {
    const [a, b] = [...pts.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const start = (e: PointerEvent) => {
    // The pointer is held (tetikus.ts): a button pressed is no drag.
    if (pts.size >= 2 || document.pointerLockElement) return
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    el.setPointerCapture(e.pointerId)
    if (pts.size === 2) pinch = spread()
  }
  const move = (e: PointerEvent) => {
    const p = pts.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    if (pts.size === 2) {
      const d = spread()
      if (pinch > 0 && d > 0) zoomBy(pinch / d)
      pinch = d
      return
    }
    turnView(dx, dy, 0.0055)
  }
  const end = (e: PointerEvent) => {
    pts.delete(e.pointerId)
    pinch = 0
  }
  const wheel = (e: WheelEvent) => {
    e.preventDefault()
    // pixels, lines or pages; a trackpad pinch arrives as a wheel event with ctrlKey
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
    const k = e.ctrlKey ? 0.01 : 0.0015
    zoomBy(Math.exp(Math.max(-80, Math.min(80, e.deltaY * unit)) * k))
  }
  el.addEventListener('pointerdown', start)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', end)
  el.addEventListener('pointercancel', end)
  el.addEventListener('wheel', wheel, { passive: false })
  return () => {
    el.removeEventListener('pointerdown', start)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', end)
    el.removeEventListener('pointercancel', end)
    el.removeEventListener('wheel', wheel)
  }
}
