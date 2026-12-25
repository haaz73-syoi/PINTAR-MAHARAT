import { useTranslation } from 'react-i18next'
import type { Place } from '../../solat/solat'
import type { Entry, Zone } from '../../solat/waktu'

/** Prayer times as they are written: "1:16 PTG" in the time of the place, figures 0-9 in every language. */
export function useWords() {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'ar' ? 'ar-u-nu-latn' : i18n.language
  return {
    t,
    /** The first two towns of a zone, as it is called out: the rest are "the places that share its time". */
    area: (zone: Zone) => `\u2068${zone.name.split(', ').slice(0, 2).join(', ')}\u2069`,
    clock: (e: Entry, place: Place | null) =>
      new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: place?.kind === 'zone' ? 'Asia/Kuala_Lumpur' : undefined }).format(e.at),
  }
}
