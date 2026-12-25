import { useSolat } from '../../solat/solat'
import { useWords } from './words'

/** Today's five prayers side by side, the next one lit, and where the times come from. */
export function Times() {
  const { t, clock } = useWords()
  const { today, next, place, official } = useSolat()
  if (!today.length) return null
  return (
    <div className="times">
      <dl>
        {today.map((e) => (
          <div key={e.prayer} data-next={e === next}>
            <dt>{t(`solat.name.${e.prayer}`)}</dt>
            <dd>{clock(e, place)}</dd>
          </div>
        ))}
      </dl>
      <p>{t(official ? 'solat.source.jakim' : 'solat.source.sun')}</p>
    </div>
  )
}
