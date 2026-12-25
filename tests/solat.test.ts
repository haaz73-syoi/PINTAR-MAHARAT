import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fromSun } from '../src/solat/kira'
import { comesNext, fromTable, HEARD, isTable, isZoneMap, justCame, PRAYERS, TOLD, zoneAt, type Entry, type Table, type ZoneMap } from '../src/solat/waktu'

/* When the azan is due: JAKIM's timetables as the game holds them, which zone a place lies in, and what to say at a given moment. */

const read = (file: string): unknown => JSON.parse(readFileSync(new URL(`../public/waktu/${file}.json`, import.meta.url), 'utf8'))
const MINUTE = 60_000
/** A moment in Malaysian time. */
const my = (when: string) => Date.parse(`${when}:00+08:00`)
const clock = (at: number) => new Date(at + 8 * 60 * MINUTE).toISOString().slice(11, 16)

const map = read('zon') as ZoneMap
const tables = new Map<string, Table>()

describe('the timetables in public/waktu', () => {
  it('hold a readable table for every zone on the map', () => {
    expect(isZoneMap(map)).toBe(true)
    expect(map.zones).toHaveLength(60)
    for (const z of map.zones) {
      const t = read(z.id)
      expect(isTable(t), z.id).toBe(true)
      tables.set(z.id, t as Table)
    }
  })

  it('run without a gap to the end of 2027, the five prayers in order, never leaping from one day to the next', () => {
    for (const [id, t] of tables) {
      expect(new Date(Date.parse(t.from) + (t.days.length - 1) * 86_400_000).toISOString().slice(0, 10), id).toBe('2027-12-31')
      let before: number[] | null = null
      for (const line of t.days) {
        const m = line.split(' ').map((hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3)))
        for (let i = 1; i < 5; i++) expect(m[i], `${id} ${line}`).toBeGreaterThan(m[i - 1])
        if (before) for (let i = 0; i < 5; i++) expect(Math.abs(m[i] - before[i]), `${id} ${line}`).toBeLessThan(10)
        before = m
      }
    }
  })

  it('give the prayers of the Malaysian day, from its first minute to its last', () => {
    const t = tables.get('WLY01')!
    for (const now of ['2026-12-25T00:00', '2026-12-25T13:16', '2026-12-25T23:59']) {
      const day = fromTable(t, my(now))!
      expect(day.map((e) => e.prayer)).toEqual([...PRAYERS])
      expect(day.map((e) => clock(e.at))).toEqual(['06:03', '13:16', '16:39', '19:13', '20:28'])
      expect(day[1].at).toBe(my('2026-12-25T13:16'))
    }
    expect(fromTable(t, my('2026-12-26T00:00'))![0].at).toBe(my('2026-12-26T06:03'))
  })

  it('say nothing about days they do not reach', () => {
    const t = tables.get('WLY01')!
    expect(fromTable(t, my('2026-12-19T12:00'))).toBeNull()
    expect(fromTable(t, my('2027-12-31T23:59'))).not.toBeNull()
    expect(fromTable(t, my('2028-01-01T00:00'))).toBeNull()
  })
})

describe('the zone a place lies in', () => {
  it.each([
    ['Putrajaya', 2.926, 101.696, 'WLY01'],
    ['Kota Bharu', 6.125, 102.238, 'KTN01'],
    ['Kuala Terengganu', 5.33, 103.137, 'TRG01'],
    ['Johor Bahru', 1.492, 103.741, 'JHR02'],
    ['George Town', 5.414, 100.329, 'PNG01'],
    ['Kota Kinabalu', 5.98, 116.073, 'SBH07'],
    ['Kuching', 1.558, 110.344, 'SWK08'],
    ['Labuan', 5.283, 115.241, 'WLY02'],
  ])('%s', (_, lat, lon, id) => {
    expect(zoneAt(map, lat, lon, 3)?.id).toBe(id)
  })

  it('is none outside Malaysia', () => {
    for (const [lat, lon] of [[24.467, 39.611], [1.3, 103.85], [-6.2, 106.8], [51.5, -0.1], [4.9, 114.94]]) expect(zoneAt(map, lat, lon, 1), `${lat} ${lon}`).toBeNull()
  })

  it('reaches a little way out to sea, no further', () => {
    // Off the beach at Morib, in Kuala Langat.
    let lon = 101.44
    while (zoneAt(map, 2.75, lon)) lon -= 0.01
    expect(zoneAt(map, 2.75, lon, 2)?.id).toBe('SGR03')
    expect(zoneAt(map, 2.75, lon - 0.2, 2)).toBeNull()
  })
})

describe('what to say at a moment', () => {
  const day: Entry[] = [
    { prayer: 'subuh', at: my('2026-12-25T06:03') },
    { prayer: 'zohor', at: my('2026-12-25T13:16') },
    { prayer: 'asar', at: my('2026-12-25T16:39') },
  ]
  it('names a prayer from the very minute it comes in, for a quarter of an hour', () => {
    const zohor = day[1].at
    expect(justCame(day, zohor - 1)).toBeNull()
    expect(justCame(day, zohor)?.prayer).toBe('zohor')
    expect(justCame(day, zohor + TOLD - 1)?.prayer).toBe('zohor')
    expect(justCame(day, zohor + TOLD)).toBeNull()
    expect(HEARD).toBeLessThan(TOLD)
  })
  it('knows the next one', () => {
    expect(comesNext(day, day[0].at)?.prayer).toBe('zohor')
    expect(comesNext(day, day[1].at - 1)?.prayer).toBe('zohor')
    expect(comesNext(day, day[2].at)).toBeNull()
  })
})

describe('times worked out from the sun', () => {
  it('stay close to JAKIM for Kuala Lumpur through the year', () => {
    for (const date of ['2027-01-15', '2027-03-20', '2027-06-21', '2027-09-23', '2027-11-10']) {
      const real = fromTable(tables.get('WLY01')!, my(`${date}T12:00`))!
      const sun = fromSun(3.14, 101.69, my(`${date}T12:00`), 'Asia/Kuala_Lumpur')
      expect(sun.map((e) => e.prayer)).toEqual([...PRAYERS])
      for (let i = 0; i < 5; i++) expect(Math.abs(sun[i].at - real[i].at) / MINUTE, `${date} ${real[i].prayer}`).toBeLessThanOrEqual(3)
    }
  })
  it('are in order for Madinah and for a far northern summer', () => {
    for (const [lat, lon, zone] of [[24.467, 39.611, 'Asia/Riyadh'], [59.91, 10.75, 'Europe/Oslo']] as const) {
      const all = fromSun(lat, lon, Date.parse('2027-06-21T10:00:00Z'), zone)
      expect(all).toHaveLength(5)
      for (let i = 1; i < 5; i++) expect(all[i].at).toBeGreaterThan(all[i - 1].at)
    }
  })
})
