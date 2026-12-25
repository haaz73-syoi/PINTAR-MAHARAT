/*
 * Prayer times worked out from the sun, for places and days JAKIM's timetable does not reach. An
 * estimate, and the game says so: the angles for Subuh and Isyak differ from country to country,
 * and the nearest mosque has the last word. (The library is fetched only when it is needed.)
 */
import { CalculationMethod, CalculationParameters, Coordinates, HighLatitudeRule, PrayerTimes, Rounding } from 'adhan'
import type { Entry } from './waktu'

/** JAKIM's own angles (18 degrees for both since 2019), rounded up as it does. */
function jakim() {
  const p = new CalculationParameters('Other', 18, 18)
  p.methodAdjustments.dhuhr = 1
  p.rounding = Rounding.Up
  return p
}

/** The custom of the country, told by the time zone the device is set to. */
const CUSTOMS: [RegExp, () => CalculationParameters][] = [
  [/^Asia\/(Kuala_Lumpur|Kuching)$/, jakim],
  [/^Asia\/(Singapore|Brunei|Jakarta|Pontianak|Makassar|Jayapura|Bangkok|Manila)$/, CalculationMethod.Singapore],
  [/^Asia\/(Riyadh|Aden)$/, CalculationMethod.UmmAlQura],
  [/^Asia\/(Dubai|Muscat)$/, CalculationMethod.Dubai],
  [/^Asia\/(Qatar|Bahrain)$/, CalculationMethod.Qatar],
  [/^Asia\/Kuwait$/, CalculationMethod.Kuwait],
  [/^Asia\/Tehran$/, CalculationMethod.Tehran],
  [/^Asia\/(Karachi|Kolkata|Calcutta|Dhaka|Kabul|Colombo|Kathmandu|Katmandu)$/, CalculationMethod.Karachi],
  [/^Africa\/(Cairo|Tripoli|Khartoum)$/, CalculationMethod.Egyptian],
  [/^(Europe|Asia)\/Istanbul$/, CalculationMethod.Turkey],
  [/^America\//, CalculationMethod.NorthAmerica],
]

/** The five prayers of the day in which `now` lies on this device's calendar. */
export function fromSun(lat: number, lon: number, now: number, timeZone: string): Entry[] {
  const here = new Coordinates(lat, lon)
  const custom = (CUSTOMS.find(([zone]) => zone.test(timeZone))?.[1] ?? CalculationMethod.MuslimWorldLeague)()
  // Far north and south the sky never grows quite dark in summer.
  custom.highLatitudeRule = HighLatitudeRule.recommended(here)
  const t = new PrayerTimes(here, new Date(now), custom)
  const all: Entry[] = [
    { prayer: 'subuh', at: t.fajr.getTime() },
    { prayer: 'zohor', at: t.dhuhr.getTime() },
    { prayer: 'asar', at: t.asr.getTime() },
    { prayer: 'maghrib', at: t.maghrib.getTime() },
    { prayer: 'isyak', at: t.isha.getTime() },
  ]
  return all.filter((e) => Number.isFinite(e.at))
}
