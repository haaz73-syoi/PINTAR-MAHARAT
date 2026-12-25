import { create } from 'zustand'
import i18n, { type Language } from '../../i18n'
import type { PlaceId } from '../kota/kota'
import type { KandunganKota, Misi } from './jenis'

/*
 * The missions of the city one is in, and their words in the language chosen: fetched with the city, not
 * with the game. The words sit in i18next under the namespace "misi" (misi:MD-1.a.soal).
 */
const STRUKTUR = import.meta.glob<KandunganKota>('./kandungan/*.ts')
const TEKS = import.meta.glob<{ default: Record<string, unknown> }>('../../content/misi/*.json')

/** A file of words: what all cities share, the place histories, or one city. */
export type Fail = 'umum' | 'sejarah' | PlaceId
const ada = new Set<string>()
export async function muatTeks(fail: Fail, bahasa: string) {
  const kunci = `${fail}.${bahasa}`
  if (ada.has(kunci)) return
  const teks = await TEKS[`../../content/misi/${kunci}.json`]?.()
  if (!teks) return
  i18n.addResourceBundle(bahasa, 'misi', teks.default, true, true)
  ada.add(kunci)
}

interface KandunganStore {
  kota: PlaceId | null
  misi: Record<string, Misi>
  /** Language whose words are in; changes with every bundle that arrives, so that what shows them redraws. */
  bahasa: Language | null
  versi: number
}
export const useKandungan = create<KandunganStore>(() => ({ kota: null, misi: {}, bahasa: null, versi: 0 }))

// Test builds only: the missions as they are, for the scripts that play them through.
if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiKandungan?: object }).__rawiKandungan = useKandungan

let giliran = 0
/** Brings in a city's missions and words. A later call for another city or language wins. */
export async function muatKota(kota: PlaceId, bahasa: Language) {
  const saya = ++giliran
  for (let cuba = 0; cuba < 3; cuba++) {
    try {
      const [struktur] = await Promise.all([STRUKTUR[`./kandungan/${kota}.ts`]?.(), muatTeks('umum', bahasa), muatTeks(kota, bahasa)])
      if (saya === giliran) useKandungan.setState((s) => ({ kota, misi: { ...s.misi, ...struktur?.misi }, bahasa, versi: s.versi + 1 }))
      return
    } catch {
      // No network for a moment: once more, a little later.
      await new Promise((r) => window.setTimeout(r, 1500 * (cuba + 1)))
      if (saya !== giliran) return
    }
  }
}
/** Words of other cities too, for the journal. */
export async function muatLagi(fail: Fail[], bahasa: Language) {
  await Promise.all(fail.map((f) => muatTeks(f, bahasa).catch(() => undefined)))
  useKandungan.setState((s) => ({ versi: s.versi + 1 }))
}
/** Missions of other cities as well: the tests and the journal read every one. */
export async function muatStruktur(kota: PlaceId) {
  const struktur = await STRUKTUR[`./kandungan/${kota}.ts`]?.()
  if (struktur) useKandungan.setState((s) => ({ misi: { ...s.misi, ...struktur.misi }, versi: s.versi + 1 }))
}
