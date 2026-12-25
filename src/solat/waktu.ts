/*
 * The five daily prayers, as plain times: nothing here fetches, stores or shows anything
 * (tests/solat.test.ts). Where the times come from: public/waktu/SUMBER.md.
 */

export const PRAYERS = ['subuh', 'zohor', 'asar', 'maghrib', 'isyak'] as const
export type Prayer = (typeof PRAYERS)[number]

/** A prayer coming in, at a moment (milliseconds since 1970, as Date.now()). */
export interface Entry {
  prayer: Prayer
  at: number
}

const MINUTE = 60_000
const DAY = 86_400_000
/** Malaysia keeps UTC+8 all year. */
const MALAYSIA = 8 * 60 * MINUTE

/* ---------------------------------------------------------------- JAKIM's timetable */

/** public/waktu/<zone>.json: "subuh zohor asar maghrib isyak" in Malaysian time, a line for each day from `from`. */
export interface Table {
  from: string
  days: string[]
}

export function isTable(v: unknown): v is Table {
  const t = v as Table | null
  return !!t && /^\d{4}-\d\d-\d\d$/.test(t.from) && Array.isArray(t.days) && t.days.length > 0 && t.days.every((d) => /^\d\d:\d\d( \d\d:\d\d){4}$/.test(d))
}

/** The prayers of the Malaysian day in which `now` lies, or null when the timetable does not reach that day. */
export function fromTable(table: Table, now: number): Entry[] | null {
  const day = Math.floor((now + MALAYSIA) / DAY)
  const line = table.days[day - Date.parse(table.from) / DAY]
  if (!line) return null
  return line.split(' ').map((hm, i) => ({
    prayer: PRAYERS[i],
    at: day * DAY - MALAYSIA + (Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3))) * MINUTE,
  }))
}

/* ---------------------------------------------------------------- which zone of Malaysia */

export interface Zone {
  id: string
  state: string
  name: string
  /** Its middle, for the days the timetable does not reach. */
  at?: [number, number]
}

/** public/waktu/zon.json: a map of 0.01 degree squares, each row "length.zone length.zone …" from the west. */
export interface ZoneMap {
  west: number
  south: number
  step: number
  zones: Zone[]
  rows: string[]
}

export function isZoneMap(v: unknown): v is ZoneMap {
  const m = v as ZoneMap | null
  return !!m && [m.west, m.south, m.step].every(Number.isFinite) && Array.isArray(m.zones) && Array.isArray(m.rows) && m.rows.every((r) => typeof r === 'string')
}

/** The zone of one square, 1-based; 0 is the sea or another country. */
function square(map: ZoneMap, row: number, col: number): number {
  if (col < 0) return 0
  let end = 0
  for (const run of (map.rows[row] ?? '').split(' ')) {
    const [length, zone] = run.split('.')
    end += parseInt(length, 36)
    if (col < end) return parseInt(zone, 36)
  }
  return 0
}

/**
 * The zone a place lies in. `reach` looks that many squares (about a kilometre each) around it as well:
 * a beach, a jetty or a rounded reading may fall just off the coast.
 */
export function zoneAt(map: ZoneMap, lat: number, lon: number, reach = 0): Zone | null {
  const row = Math.floor((lat - map.south) / map.step)
  const col = Math.floor((lon - map.west) / map.step)
  let found = square(map, row, col)
  let nearest = reach * reach + 1
  if (!found)
    for (let dr = -reach; dr <= reach; dr++)
      for (let dc = -reach; dc <= reach; dc++) {
        const far = dr * dr + dc * dc
        if (far >= nearest) continue
        const zone = square(map, row + dr, col + dc)
        if (!zone) continue
        found = zone
        nearest = far
      }
  return map.zones[found - 1] ?? null
}

/* ---------------------------------------------------------------- what to say now */

/** The azan is heard from the moment the time comes in until this long after it. */
export const HEARD = 3 * MINUTE
/** A traveller who comes later than that is still told, without a sound. */
export const TOLD = 15 * MINUTE

/** The prayer that came in last, if it is recent enough to speak of. */
export function justCame(entries: Entry[], now: number): Entry | null {
  let last: Entry | null = null
  for (const e of entries) if (e.at <= now && now - e.at < TOLD && (!last || e.at > last.at)) last = e
  return last
}

/** The next prayer still to come. */
export function comesNext(entries: Entry[], now: number): Entry | null {
  let next: Entry | null = null
  for (const e of entries) if (e.at > now && (!next || e.at < next.at)) next = e
  return next
}
