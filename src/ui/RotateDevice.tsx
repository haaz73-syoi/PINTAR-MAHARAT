import { useTranslation } from 'react-i18next'
import { PhoneRotateIcon } from './icons'
import './RotateDevice.css'

/** RAWI is landscape only: a portrait phone or tablet is asked to turn sideways. */
export function RotateDevice() {
  const { t } = useTranslation()
  return (
    <div className="rotate" role="alert">
      <PhoneRotateIcon className="rotate__icon" />
      <p className="rotate__title">{t('rotate.title')}</p>
      <p className="rotate__body">{t('rotate.body')}</p>
    </div>
  )
}
