import { useTranslation } from 'react-i18next'
import { beginAgain, ROUNDS, useTawaf } from '../../world/kota/tawaf'
import './Tawaf.css'

/** Round the Kaabah: which of the seven rounds this is and how far along, and at the end the way to begin again. */
export function TawafHud() {
  const { t } = useTranslation()
  const { stage, rounds, part } = useTawaf()
  if (stage === 'away') return null
  const line = stage === 'going' ? t('world.tawaf.round', { n: rounds + 1 }) : t(`world.tawaf.${stage}`)
  return (
    <section className="tawaf" data-stage={stage} aria-label={t('world.tawaf.title')}>
      <p role="status">
        <b>{t('world.tawaf.title')}</b>
        <span>{line}</span>
      </p>
      {stage !== 'ready' && (
        <ol aria-hidden="true">
          {Array.from({ length: ROUNDS }, (_, i) => (
            <li key={i}>
              <i style={{ transform: `scaleX(${i < rounds ? 1 : i === rounds ? part : 0})` }} />
            </li>
          ))}
        </ol>
      )}
      {stage === 'done' && (
        <button onPointerDown={(e) => e.stopPropagation()} onClick={beginAgain}>
          {t('world.tawaf.again')}
        </button>
      )}
    </section>
  )
}
