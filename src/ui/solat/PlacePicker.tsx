import { useEffect } from 'react'
import { useSolat } from '../../solat/solat'
import { Piece } from '../kit/Piece'
import { useWords } from './words'

/** Every zone of JAKIM's timetable under its state: a list of the device's own, so sixty of them are easy on a phone too. */
export function PlacePicker() {
  const { t } = useWords()
  const { place, zones, loadZones, choose } = useSolat()
  useEffect(() => void loadZones(), [loadZones])
  const here = place?.kind === 'zone' ? place.zone : null
  const list = zones.length ? zones : here ? [here] : []
  const states = [...new Set(list.map((z) => z.state))]
  return (
    <span className="place">
      <select aria-label={t('solat.place.label')} value={here?.id ?? ''} onChange={(e) => choose(e.target.value)}>
        {/* Until a zone is chosen: what to do here, or that the place is one without a zone. */}
        {!here && (
          <option value="" disabled>
            {t(place ? 'solat.place.here' : 'solat.place.pick')}
          </option>
        )}
        {states.map((state) => (
          <optgroup key={state} label={state}>
            {list
              .filter((z) => z.state === state)
              .map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <Piece name="k-pilih" />
    </span>
  )
}
