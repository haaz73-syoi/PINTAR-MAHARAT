/*
 * Playing the sounds of the world: short ones cut from a sheet (a footstep, a door, a bird) and loops
 * that lie under everything (wind, water, the market). Which sound is heard where is decided in
 * src/world/madinah/bunyi.ts; the files are made by tools/bunyi/dunia.py (public/audio/SUMBER.md).
 *
 * Files are fetched the first time they are wanted. Everything goes through the faders of the Audio
 * page, and through one more gate per fader that is shut while the world stands still (Tetapan).
 */
import clips from './klip.json'
import { into, whenAllowed } from './mixer'

type Group = 'nature' | 'effects' | 'npc'
type SheetId = keyof typeof clips.sheets
export type LoopId = keyof typeof clips.loops
export type SoundId = { [K in SheetId]: keyof (typeof clips.sheets)[K] }[SheetId]

interface Sheet {
  buffer: AudioBuffer
  /** Seconds by which this browser's mp3 decoder moves the sound (found from the mark at the start). */
  shift: number
}

const file = (name: string) => `/audio/${name}.mp3`
const SHEETS = Object.keys(clips.sheets) as SheetId[]
const sheetOf = (id: SoundId): SheetId => SHEETS.find((s) => id in clips.sheets[s])!
const cuts = (id: SoundId) => (clips.sheets[sheetOf(id)] as Record<string, number[][]>)[id]

const loading = new Map<string, Promise<AudioBuffer | null>>()
/** The sound of a file, fetched and unpacked once; null if that fails (the game goes on without it). */
function fetchSound(name: string, ctx: AudioContext) {
  let job = loading.get(name)
  if (!job) {
    job = fetch(file(name))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => {
        // Asked for again the next time, but not at once.
        window.setTimeout(() => loading.delete(name), 20_000)
        return null
      })
    loading.set(name, job)
  }
  return job
}

const sheets: Partial<Record<SheetId, Sheet>> = {}
function sheet(id: SheetId, ctx: AudioContext) {
  if (sheets[id]) return sheets[id]
  void fetchSound(id, ctx).then((buffer) => {
    if (!buffer) return
    const d = buffer.getChannelData(0)
    let at = 0
    for (let i = 0; i < 0.2 * buffer.sampleRate; i++) if (Math.abs(d[i]) > Math.abs(d[at])) at = i
    const shift = at / buffer.sampleRate - clips.mark
    sheets[id] = { buffer, shift: Math.abs(d[at]) > 0.2 && Math.abs(shift) < 0.09 ? shift : 0 }
  })
  return undefined
}

/* ------------------------------------------------------------------ the gate */

const gates: Partial<Record<Group, GainNode>> = {}
let open = false
/** The clips are cut with room to spare; this brings the world up to where it is heard over a room's own noise. */
const LEVEL = 2

function gate(group: Group) {
  const { ctx, out } = into(group)
  let g = gates[group]
  if (!g) {
    g = gates[group] = ctx.createGain()
    g.gain.value = open ? LEVEL : 0
    g.connect(out)
  }
  return { ctx, out: g }
}

/** Let the world be heard, or not (Tetapan is open, the traveller has left it). */
export function openWorld(on: boolean) {
  open = on
  for (const g of Object.values(gates)) g.gain.setTargetAtTime(on ? LEVEL : 0, g.context.currentTime, on ? 0.4 : 0.09)
  if (!on) for (const l of Object.values(loops)) l.want = 0
}

/* ------------------------------------------------------------------ short sounds */

const last = new Map<SoundId, number>()
let sounding = 0
/** More than this at once is a muddle, and work for a phone. */
const MOST = 20

interface How {
  group: Group
  gain?: number
  /** -1 left … 1 right. */
  pan?: number
  /** Pitch and speed; a little chance is always added so no two are alike. */
  rate?: number
}

/** Play one of the cuts of a sound; whether it was. The first time only fetches it. */
export function play(id: SoundId, { group, gain = 1, pan = 0, rate = 1 }: How): boolean {
  if (!open || gain < 0.004 || sounding >= MOST || !whenAllowed()) return false
  const { ctx, out } = gate(group)
  const s = sheet(sheetOf(id), ctx)
  if (!s) return false
  const list = cuts(id)
  let k = Math.floor(Math.random() * list.length)
  if (list.length > 1 && k === last.get(id)) k = (k + 1) % list.length
  last.set(id, k)
  const [from, long] = list[k]
  const src = ctx.createBufferSource()
  src.buffer = s.buffer
  src.playbackRate.value = rate * (0.95 + Math.random() * 0.1)
  const g = ctx.createGain()
  g.gain.value = gain * (0.85 + Math.random() * 0.25)
  src.connect(g)
  if (Math.abs(pan) > 0.03) {
    const p = ctx.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, pan))
    g.connect(p).connect(out)
  } else g.connect(out)
  sounding++
  src.onended = () => {
    sounding--
    g.disconnect()
  }
  src.start(0, Math.max(0, from + s.shift), long)
  return true
}

/* ------------------------------------------------------------------ loops */

interface Loop {
  want: number
  /** Seconds it has not been wanted. */
  idle: number
  gain?: GainNode
  pan?: StereoPannerNode
  src?: AudioBufferSourceNode
}
const loops = {} as Record<LoopId, Loop>
const SILENT = 0.003

/** How loud a loop is to be from now on (0 stops it), and from which side. */
export function hum(id: LoopId, group: Group, want: number, pan = 0) {
  const l = (loops[id] ??= { want: 0, idle: 0 })
  l.want = open && want > SILENT ? want : 0
  if (!l.src) {
    if (!l.want || !whenAllowed()) return
    const { ctx, out } = gate(group)
    void fetchSound(id, ctx).then((buffer) => {
      if (!buffer || l.src || !l.want) return
      l.src = ctx.createBufferSource()
      l.src.buffer = buffer
      l.src.loop = true
      // The file holds the loop and a little more at both ends, so a small shift by the decoder is not heard.
      const at = clips.extra / 2
      l.src.loopStart = at
      l.src.loopEnd = at + clips.loops[id]
      l.gain = ctx.createGain()
      l.gain.gain.value = 0
      l.pan = ctx.createStereoPanner()
      l.src.connect(l.gain).connect(l.pan).connect(out)
      l.src.start(0, at + Math.random() * clips.loops[id])
      l.gain.gain.setTargetAtTime(l.want, ctx.currentTime, 0.8)
    })
    return
  }
  const now = l.gain!.context.currentTime
  l.gain!.gain.setTargetAtTime(l.want, now, 0.5)
  l.pan!.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.3)
}

/** Loops not wanted for a few seconds are put away (called a few times a second). */
export function tidyLoops(dt: number) {
  for (const l of Object.values(loops)) {
    l.idle = l.want ? 0 : l.idle + dt
    if (l.idle < 4 || !l.src) continue
    l.src.stop()
    l.pan?.disconnect()
    l.src = l.gain = l.pan = undefined
  }
}

/** Fetch what will be needed first, before it is needed. */
export function prepareWorld() {
  if (whenAllowed()) sheet('kesan', gate('effects').ctx)
}

/** Tests: what is loaded and how loud each loop is meant to be. */
export const worldSoundState = () => ({
  open,
  sheets: Object.fromEntries(Object.entries(sheets).map(([k, s]) => [k, s && { seconds: s.buffer.duration, shift: s.shift }])),
  loops: Object.fromEntries(Object.entries(loops).map(([k, l]) => [k, { want: +l.want.toFixed(3), on: !!l.src }])),
  sounding,
})
