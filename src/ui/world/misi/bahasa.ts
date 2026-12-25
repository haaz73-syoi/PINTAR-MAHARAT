import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Step } from '../../../world/misi/keadaan'
import { TULISAN } from '../../../world/misi/tulisan'
import type { Language } from '../../../i18n'
import { muatLagi, useKandungan } from '../../../world/misi/muat'

/** The missions' words (namespace "misi"), in the language chosen; drawn again when more of them arrive. */
export function useM() {
  const { t, i18n } = useTranslation()
  const versi = useKandungan((s) => s.versi)
  return useMemo(() => {
    const m = (kunci: string, isi?: Record<string, unknown>) => String(t(`misi:${kunci}`, isi ?? {}))
    /** A list of lines; one line alone counts as a list of one. */
    const senarai = (kunci: string): string[] => {
      const v: unknown = t(`misi:${kunci}`, { returnObjects: true, defaultValue: [] })
      return Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []
    }
    const ada = (kunci: string) => i18n.exists(`misi:${kunci}`)
    /** A name as cards show it; in Arabic, as the manuscripts write it. */
    const nama = (id: string) => (ada(`nama.${id}`) ? m(`nama.${id}`) : (TULISAN[id] ?? id))
    /** What a thing on the table is called: "kain-2" is the second cloth. */
    const benda = (id: string) => {
      const [, asas, no] = /^(.*?)-?(\d*)$/.exec(id)!
      return ada(`benda.${id}`) ? m(`benda.${id}`) : ada(`benda.${asas}`) ? `${m(`benda.${asas}`)}${no ? ` ${no}` : ''}` : asas
    }
    /** Who that is, in the middle of a sentence: "the manuscript keeper". */
    const siapa = (id: string) => {
      const n = m(`orang.${id}`)
      return n.charAt(0).toLocaleLowerCase() + n.slice(1)
    }
    return { m, senarai, ada, nama, benda, siapa, versi }
  }, [t, i18n, versi])
}
export type M = ReturnType<typeof useM>

/** The words of the place histories: fetched when somebody first wants them. */
export function useTeksSejarah(mahu = true) {
  const { i18n } = useTranslation()
  const bahasa = i18n.language as Language
  useEffect(() => {
    if (mahu) void muatLagi(['sejarah'], bahasa)
  }, [mahu, bahasa])
}

/** The lead for a step, as the tracker and the teacher give it. */
export function arahOf({ m }: M, misi: string, langkah: Step, pesan?: 'ambil' | 'serah') {
  if (langkah === 'bantu') return m(pesan === 'ambil' ? `${misi}.bantu.arah2` : pesan === 'serah' ? 'ui.serahKepadaGuru' : 'ui.arahBantu')
  if (langkah === 'ajar') return m('ui.arahAjar')
  if (langkah === '1' || langkah === '2') return m('ui.arahTasmi')
  return m(`${misi}.${langkah}.arah`)
}
