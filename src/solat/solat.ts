/*
 * Prayer times where the player is: which place, today's five times there, and the moment one of
 * them comes in. src/ui/solat shows what this says; src/audio/azan.ts lets it be heard.
 *
 * In Malaysia the times are JAKIM's own timetable, zone by zone (public/waktu); elsewhere they are
 * worked out from the sun and called an estimate. Where the player is stays on this device: the place
 * is looked up in a map that comes with the game, and neither it nor the zone is sent anywhere.
 */
import { create } from 'zustand'
import { useAppStore } from '../app/store'
import { callToPrayer, prepareCall, unlockCall } from '../audio/azan'
import { atNextTouch } from '../audio/mixer'
import { useWorldReady } from '../world/madinah/ready'
import { HEARD, comesNext, fromTable, isTable, isZoneMap, justCame, zoneAt, type Entry, type Table, type Zone, type ZoneMap } from './waktu'

/** A zone of JAKIM's timetable, or a rough point (0.1 degree, about ten kilometres) anywhere else. */
export type Place = { kind: 'zone'; zone: Zone } | { kind: 'point'; lat: number; lon: number }

interface Kept {
  /** Whether the player wants the azan; null until asked. */
  wanted: boolean | null
  place: Place | null
  /** The device told us the place: it is looked up again on each visit. False: chosen by hand. */
  found: boolean
  /** The prayer last spoken of, so that none is spoken of twice. */
  told: string
}

interface SolatStore extends Kept {
  /** The five prayers of today, once they are known. */
  today: Entry[]
  /** The next of them still to come. */
  next: Entry | null
  /** They come from JAKIM's timetable, not from a calculation. */
  official: boolean
  seeking: 'idle' | 'busy' | 'denied' | 'failed'
  /** Every zone of Malaysia, once a list of them is needed. */
  zones: Zone[]
  /** The prayer that has come in, until the player answers. */
  call: Entry | null
  /** "Solat dahulu": the game waits until the player is back. */
  praying: boolean

  want: (on: boolean) => void
  /** Asks the device where it is. */
  locate: () => Promise<void>
  choose: (id: string) => void
  loadZones: () => Promise<void>
  pray: () => void
  play: () => void
}

const STORE = 'rawi-solat'

function load(): Kept {
  const none: Kept = { wanted: null, place: null, found: false, told: '' }
  try {
    const k = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Partial<Kept>
    const p = k.place
    const place = p?.kind === 'zone' && /^[A-Z]{3}\d\d$/.test(p.zone?.id) ? p : p?.kind === 'point' && Number.isFinite(p.lat) && Number.isFinite(p.lon) ? p : null
    return { wanted: typeof k.wanted === 'boolean' ? k.wanted : null, place, found: k.found === true, told: String(k.told ?? '') }
  } catch {
    return none
  }
}

/** A file of public/waktu; null when it is not there or not what it should be. */
async function file<T>(name: string, right: (v: unknown) => v is T): Promise<T | null> {
  try {
    const v: unknown = await (await fetch(`/waktu/${name}.json`)).json()
    return right(v) ? v : null
  } catch {
    return null
  }
}

const files = new Map<string, Promise<unknown>>()
/** Fetched once; asked for again if it did not come. */
function once<T>(name: string, right: (v: unknown) => v is T): Promise<T | null> {
  let f = files.get(name) as Promise<T | null> | undefined
  if (!f) {
    f = file(name, right).then((v) => {
      if (!v) files.delete(name)
      return v
    })
    files.set(name, f)
  }
  return f
}
const zoneMap = () => once<ZoneMap>('zon', isZoneMap)
const tableOf = (id: string) => once<Table>(id, isTable)

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''

async function timesAt(place: Place, now: number): Promise<{ today: Entry[]; official: boolean }> {
  if (place.kind === 'zone') {
    const table = await tableOf(place.zone.id)
    const today = table && fromTable(table, now)
    if (today) return { today, official: true }
  }
  const at = place.kind === 'point' ? [place.lat, place.lon] : place.zone.at
  if (!at) return { today: [], official: false }
  const { fromSun } = await import('./kira')
  return { today: fromSun(at[0], at[1], now, place.kind === 'zone' ? 'Asia/Kuala_Lumpur' : timeZone()), official: false }
}

/** On a beach or a jetty the reading may fall off the coast: look about 12 km around, unless the device lives next door. */
const REACH = 12
const NEIGHBOUR = /^Asia\/(Singapore|Brunei|Bangkok|Jakarta|Pontianak|Makassar|Jayapura)$/

async function placeAt({ latitude, longitude }: GeolocationCoordinates): Promise<Place> {
  const m = await zoneMap()
  const zone = m && zoneAt(m, latitude, longitude, NEIGHBOUR.test(timeZone()) ? 0 : REACH)
  const rough = (v: number) => Math.round(v * 10) / 10
  return zone ? { kind: 'zone', zone } : { kind: 'point', lat: rough(latitude), lon: rough(longitude) }
}

const askDevice = () =>
  new Promise<GeolocationPosition>((found, failed) => {
    if (!__TWILAX__ && navigator.geolocation) navigator.geolocation.getCurrentPosition(found, failed, { enableHighAccuracy: false, timeout: 20_000, maximumAge: 3_600_000 })
    else failed()
  })

/** The same prayer on the same day, whatever minute it is given. */
const nameOf = (e: Entry) => `${new Date(e.at).toDateString()} ${e.prayer}`

export const useSolat = create<SolatStore>((set, get) => ({
  ...load(),
  today: [],
  next: null,
  official: false,
  seeking: 'idle',
  zones: [],
  call: null,
  praying: false,

  want: (wanted) => {
    keep({ wanted })
    if (!wanted) return
    unlockCall()
    if (get().place) void watch()
    else if (!__TWILAX__) void get().locate()
  },
  locate: async () => {
    if (get().seeking === 'busy') return
    unlockCall()
    set({ seeking: 'busy' })
    try {
      await find()
      set({ seeking: 'idle' })
    } catch (e) {
      // 1 is "no", from the player or from the device's own settings.
      set({ seeking: (e as GeolocationPositionError | undefined)?.code === 1 ? 'denied' : 'failed' })
    }
  },
  choose: (id) => {
    const zone = get().zones.find((z) => z.id === id)
    if (!zone) return
    unlockCall()
    set({ seeking: 'idle' })
    keep({ wanted: true, place: { kind: 'zone', zone }, found: false })
    void watch()
  },
  loadZones: async () => {
    const m = await zoneMap()
    if (m) set({ zones: m.zones })
  },
  pray: () => set({ praying: true }),
  play: () => {
    set({ call: null, praying: false })
    void watch()
  },
}))

function keep(patch: Partial<Kept>) {
  useSolat.setState(patch)
  const { wanted, place, found, told } = useSolat.getState()
  try {
    localStorage.setItem(STORE, JSON.stringify({ wanted, place, found, told }))
  } catch {
    // Private mode: asked again next time.
  }
}

/** Where the device says it is. */
async function find() {
  const { coords } = await askDevice()
  keep({ wanted: true, place: await placeAt(coords), found: true })
  await watch()
}

/* ---------------------------------------------------------------- the watch */

let worked = ''
/** Today's times, worked out anew when the day or the place changes. */
async function refresh(place: Place) {
  const now = Date.now()
  const key = `${new Date(now).toDateString()} ${new Date(now + 28_800_000).toISOString().slice(0, 10)} ${JSON.stringify(place)}`
  if (key === worked) return
  const times = await timesAt(place, now)
  if (useSolat.getState().place !== place) return
  if (times.today.length) worked = key
  useSolat.setState(times)
}

/** Not while the city is still loading, nor while the page lies behind another. */
const mayTell = () => document.visibilityState === 'visible' && (useAppStore.getState().screen !== 'world' || useWorldReady.getState().opened)

/** The recording is fetched this long before it is needed. */
const AHEAD = 120_000

/** The recording is an ordinary azan. That of Subuh has words of its own, so Subuh comes in without a sound. */
const heardAt = (e: Entry) => e.prayer !== 'subuh'

let timer = 0
/** Looks at the clock now, and again when the next prayer comes in; a device that slept is caught up with within 20 seconds. */
async function watch() {
  const { wanted, place } = useSolat.getState()
  if (wanted && place) await refresh(place)
  window.clearTimeout(timer)
  const s = useSolat.getState()
  if (!s.wanted || !s.place) return
  const now = Date.now()
  const next = comesNext(s.today, now)
  if (next !== s.next) useSolat.setState({ next })
  if (next && next.at - now < AHEAD && heardAt(next)) prepareCall()
  const came = justCame(s.today, now)
  if (came && !s.call && nameOf(came) !== s.told && mayTell()) {
    keep({ told: nameOf(came) })
    useSolat.setState({ call: came, praying: false })
    if (now - came.at < HEARD && heardAt(came)) callToPrayer()
  }
  timer = window.setTimeout(watch, Math.max(250, Math.min(20_000, (next?.at ?? Infinity) - now)))
}

/** Keeps the watch for as long as the game is open. */
export function startWatch() {
  const look = () => void watch()
  const stops = [useAppStore.subscribe(look), useWorldReady.subscribe((s, was) => s.opened !== was.opened && look())]
  document.addEventListener('visibilitychange', look)
  const { wanted, found } = useSolat.getState()
  if (wanted) atNextTouch(unlockCall)
  look()
  // People travel: whoever let the game know the place is looked for again, without a question.
  if (!__TWILAX__ && wanted && found) void navigator.permissions?.query({ name: 'geolocation' }).then((p) => (p.state === 'granted' ? find() : undefined)).catch(() => {})
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', look)
    for (const stop of stops) stop()
  }
}

// Test builds only.
if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiSolat?: typeof useSolat }).__rawiSolat = useSolat
