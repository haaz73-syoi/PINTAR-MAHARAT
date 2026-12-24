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
    music: up('music', s.music),
    npc: up('npc'),
    nature: up('nature', s.natureSound),
    effects: up('effects'),
    ui: up('ui'),
    quran: up('quran'),
  }
}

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
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return { ctx, faders }
}

/** Where a sound of this kind goes. Call it from a touch or a key press. */
export function into(kind: Kind): { ctx: AudioContext; out: AudioNode } {
  const d = desk()
  return { ctx: d.ctx, out: d.faders[kind] }
}

let knock: AudioBuffer | null = null

/** The sound of the interface: a fingertip on a wooden lid, a little higher when something is switched on. */
export function tap(kind: Kind = 'ui', pitch = 1) {
  try {
    const { ctx: c, out } = into(kind)
    if (!knock) {
      knock = c.createBuffer(1, Math.round(c.sampleRate * 0.09), c.sampleRate)
      const d = knock.getChannelData(0)
      let low = 0
      for (let i = 0; i < d.length; i++) {
        const t = i / c.sampleRate
        low += (Math.random() * 2 - 1 - low) * 0.32
        d[i] =
          (Math.sin(2 * Math.PI * 610 * t) * Math.exp(-t * 95) * 0.5 +
            Math.sin(2 * Math.PI * 1490 * t) * Math.exp(-t * 170) * 0.22 +
            low * Math.exp(-t * 260) * 0.7) *
          Math.min(1, t * 1800)
      }
    }
    const from = c.createBufferSource()
    from.buffer = knock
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
