import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BANDAR, LEBAR, NAMA_ALAM, TINGGI, unjur } from '../src/ui/peta/bandar'
import { cityOpen, JOURNEY, missionsOf, newState } from '../src/world/misi/keadaan'
import ar from '../src/i18n/ar.json'
import en from '../src/i18n/en.json'
import ms from '../src/i18n/ms.json'

/* The map of seven cities: every city where it truly lies, under its own id, and readable. */

/** GeoNames (cities15000, 27 Dec 2026): id, latitude, longitude. Fustat: the masjid of ‘Amr in Old Cairo. */
const RUJUKAN: Record<string, [lat: number, lon: number]> = {
  madinah: [24.46861, 39.61417], // 109223
  makkah: [21.42664, 39.82563], // 104515
  kufah: [32.05114, 44.44017], // 99135
  basrah: [30.50852, 47.7804], // 99532
  damsyik: [33.5102, 36.29128], // 170654
  baghdad: [33.34058, 44.40088], // 98182
  fustat: [30.01028, 31.23306],
}
const kunci = (o: object, di = ''): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? kunci(v, `${di}${k}.`) : [`${di}${k}`])).sort()

describe('peta tujuh kota', () => {
  it('has the seven cities of the journey, once each and in its order', () => {
    expect(BANDAR.map((b) => b.id)).toEqual([...JOURNEY])
    expect([...BANDAR.map((b) => b.petak)].sort()).toEqual([0, 1, 2, 3, 4, 5, 6])
  })

  it('puts every diamond within two points of where the city lies', () => {
    for (const b of BANDAR) {
      const [lat, lon] = RUJUKAN[b.id]
      const [x, y] = unjur(b.lon, b.lat)
      const [rx, ry] = unjur(lon, lat)
      expect(Math.hypot(x - rx, y - ry), b.id).toBeLessThan(2)
      expect(x > 0 && x < LEBAR && y > 0 && y < TINGGI, b.id).toBe(true)
    }
  })

  it('keeps north up and east to the right', () => {
    const di = Object.fromEntries(BANDAR.map((b) => [b.id, unjur(b.lon, b.lat)]))
    expect(di.makkah[1]).toBeGreaterThan(di.madinah[1])
    expect(di.basrah[1]).toBeGreaterThan(di.kufah[1])
    expect(di.kufah[1]).toBeGreaterThan(di.baghdad[1])
    expect(di.fustat[0]).toBeLessThan(di.damsyik[0])
    expect(di.basrah[0]).toBeGreaterThan(di.kufah[0])
  })

  it('has no name lying over another name', () => {
    // As wide as the name plates are drawn (PetaKota.css), with the padlock.
    const [w, h] = [176, 44]
    for (const a of BANDAR) for (const b of BANDAR) if (a.id < b.id) expect(Math.abs(a.nx - b.nx) > w || Math.abs(a.ny - b.ny) > h, `${a.id} · ${b.id}`).toBe(true)
  })

  it('opens each city only after the three missions of the one before', () => {
    let state = newState()
    JOURNEY.forEach((_, i) => {
      expect(BANDAR.filter((b) => cityOpen(state, b.id)).map((b) => b.id)).toEqual(JOURNEY.slice(0, i + 1))
      state = { ...state, done: [...state.done, ...missionsOf(JOURNEY[i])] }
    })
  })

  it('says the same things in all three languages', () => {
    const k = kunci(ms.peta)
    expect(kunci(en.peta)).toEqual(k)
    expect(kunci(ar.peta)).toEqual(k)
    for (const b of BANDAR) for (const bahasa of [ms, en, ar]) for (const apa of ['masjid', 'imam'] as const) expect((bahasa.peta[apa] as Record<string, string>)[b.id], `${apa} ${b.id}`).toBeTruthy()
    for (const n of NAMA_ALAM) expect((ms.peta.alam as Record<string, string>)[n.id], n.id).toBeTruthy()
  })

  it('has its pictures, the small ones truly small', () => {
    for (const f of ['peta-kota', 'masjid-kota']) {
      const besar = `public/peta-kota/${f}.webp`
      const kecil = `public/peta-kota/${f}-kecil.webp`
      expect(existsSync(besar) && existsSync(kecil), f).toBe(true)
      expect(readFileSync(besar).length, f).toBeLessThan(560_000)
      expect(readFileSync(kecil).length, f).toBeLessThan(300_000)
    }
  })
})
