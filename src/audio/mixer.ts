/*
 * The game's sound desk: one fader for each kind of sound, all of them running into the main one.
 * Whatever makes a sound asks for its fader with `into(kind)`, so every slider and switch of the
 * Audio page already holds for it. The browser allows sound only after a touch or a key, so the
 * desk is set up then.
 */
import { VOLUMES, useSettings, type Settings, type VolumeId } from '../app/settings'

type Kind = Exclude<VolumeId, 'main'>

/** How far each fader is up, 0 to 1. Loudness is heard as a curve: half way up should sound half as loud. */
export function levels(s: Settings): Record<VolumeId, number> {
  const up = (id: VolumeId, on = true) => (s.muted[id] || !on ? 0 : (s.volume[id] / 100) ** 2)
  return {
    main: up('main', !s.silent),
    // The music is heard alone, before the world: at the owner's 40% it is a soft voice, not a whisper (-24 LUFS).
    music: up('music', s.music) ** 0.7,
    npc: up('npc'),
    nature: up('nature', s.natureSound),
    effects: up('effects'),
    ui: up('ui'),
    quran: up('quran'),
  }
}

/** Whether the browser lets the page make sound yet: only after a touch, a click or a key. */
export function whenAllowed() {
  if (ctx) {
    if (ctx.state === 'suspended' && document.visibilityState === 'visible') void ctx.resume()
    return ctx.state === 'running' || navigator.userActivation?.hasBeenActive !== false
  }
  return navigator.userActivation?.hasBeenActive ?? true
}

/** Sounds that were asked for before the page may make any. */
const waiting = new Set<() => void>()
function touched() {
  const all = [...waiting]
  waiting.clear()
  for (const begin of all) begin()
}
for (const e of ['pointerup', 'click', 'keydown']) window.addEventListener(e, touched)

/** Runs `begin` at the next touch, click or key. */
export const atNextTouch = (begin: () => void) => void waiting.add(begin)

let ctx: AudioContext | null = null
let faders: Record<VolumeId, GainNode> | null = null

function desk() {
  if (!ctx || !faders) {
    ctx = new AudioContext({ latencyHint: 'interactive' })
    faders = Object.fromEntries(VOLUMES.map((v) => [v, ctx!.createGain()])) as Record<VolumeId, GainNode>
    for (const v of VOLUMES) faders[v].connect(v === 'main' ? ctx.destination : faders.main)
    const set = levels(useSettings.getState().now)
    for (const v of VOLUMES) faders[v].gain.value = set[v]
    useSettings.subscribe((s, was) => {
      if (s.now === was.now) return
      const to = levels(s.now)
      // A short glide: a fader that jumps is heard as a click.
      for (const v of VOLUMES) faders![v].gain.setTargetAtTime(to[v], ctx!.currentTime, 0.03)
    })
    // Another app or tab in front: the game falls silent, and picks up when it is back.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void ctx!.suspend()
      else void ctx!.resume()
    })
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return { ctx, faders }
}

/** Where a sound of this kind goes. Call it from a touch or a key press. */
export function into(kind: Kind): { ctx: AudioContext; out: AudioNode } {
  const d = desk()
  return { ctx: d.ctx, out: d.faders[kind] }
}

let touch: AudioBuffer | null = null

/**
 * The sound of the interface: a fingertip laid on felt. Low, round and quiet; it swells for a few
 * thousandths of a second instead of striking, which is what made the first one sound like a knock.
 */
export function tap(kind: Kind = 'ui', pitch = 1) {
  try {
    const { ctx: c, out } = into(kind)
    if (!touch) {
      touch = c.createBuffer(1, Math.round(c.sampleRate * 0.14), c.sampleRate)
      const d = touch.getChannelData(0)
      let [one, two] = [0, 0]
      for (let i = 0; i < d.length; i++) {
        const t = i / c.sampleRate
        const rise = t < 0.007 ? 0.5 - 0.5 * Math.cos((Math.PI * t) / 0.007) : 1
        // The skin's soft brush: noise with everything above about 700 Hz taken off, twice.
        one += (Math.random() * 2 - 1 - one) * 0.09
        two += (one - two) * 0.09
        d[i] =
          rise *
          (Math.sin(2 * Math.PI * 392 * t) * Math.exp(-t * 44) * 0.17 +
            Math.sin(2 * Math.PI * 587 * t) * Math.exp(-t * 62) * 0.055 +
            two * Math.exp(-t * 90) * 0.6) *
          Math.min(1, (0.14 - t) * 60)
      }
    }
    const from = c.createBufferSource()
    from.buffer = touch
    from.playbackRate.value = pitch
    from.connect(out)
    from.start()
  } catch {
    // No sound on this device: the game goes on without it.
  }
}

/** Every button of the main menu, the HUD and the settings answers with that tap. */
export function attachTaps() {
  const onClick = (e: MouseEvent) => {
    const el = (e.target as Element | null)?.closest?.('.menu button, .kit button:not(:disabled), .kit [role="option"]')
    if (el) tap('ui', el.getAttribute('aria-checked') === 'false' ? 1.12 : el.getAttribute('aria-checked') === 'true' ? 0.9 : 1)
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
