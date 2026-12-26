import { useTranslation } from 'react-i18next'
import { useSolat } from '../../solat/solat'
import { PlacePicker } from '../solat/PlacePicker'
import { Times } from '../solat/Times'
import { useAbout } from './about'
import { SwitchRow } from './controls'

/** The azan at the time of the player's own place: on or off, where that is, and today's five times. */
export function PrayerTimes() {
  const { t } = useTranslation()
  const { wanted, place, seeking, want, locate } = useSolat()
  const about = useAbout('item.prayer')
  const on = wanted === true
  const refused = seeking === 'denied' || seeking === 'failed'
  return (
    <>
      <SwitchRow on={on} name="item.prayer" label={t('settings.item.prayer.label')} onChange={want} />
      {on && (
        <>
          <div className="row" {...about}>
            <span className="row__label">{t('solat.place.label')}</span>
            <PlacePicker />
            {!__TWILAX__ && (
              <button type="button" className="plate-button" disabled={seeking === 'busy'} onClick={() => void locate()}>
                {t(seeking === 'busy' ? 'solat.place.busy' : 'solat.place.locate')}
              </button>
            )}
          </div>
          {refused && (
            <p className="settings__note" role="status">
              {t(`solat.place.${seeking}`)}
            </p>
          )}
          {place && <Times />}
        </>
      )}
    </>
  )
}
