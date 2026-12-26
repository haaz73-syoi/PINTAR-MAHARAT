import { useEffect, useRef, useState } from 'react'
import { useSolat } from '../../solat/solat'
import { setPaused } from '../../world/madinah/input'
import { Leather } from '../kit/Leather'
import { Arch } from './Arch'
import { PlacePicker } from './PlacePicker'
import { Times } from './Times'
import { useWords } from './words'
import '../kit/kit.css'
import './solat.css'

/**
 * Asked once, while Madinah is loading for the first time: may the game know where the player is,
 * for the azan? Afterwards it lives in Tetapan. Closing it without an answer asks again next time.
 */
export function AskPlace() {
  const { t, area } = useWords()
  const { place, seeking, locate, want } = useSolat()
  const [open, setOpen] = useState(() => useSolat.getState().wanted === null)
  const card = useRef<HTMLDialogElement>(null)
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    card.current?.showModal()
    first.current?.focus()
    // Should Madinah open meanwhile, the traveller waits for the answer.
    setPaused(true, 'ask')
    return () => setPaused(false, 'ask')
  }, [open])
  if (!open) return null

  const refused = seeking === 'denied' || seeking === 'failed'
  const close = () => setOpen(false)
  return (
    <dialog ref={card} className="prayer kit" aria-labelledby="ask-place" onClose={close}>
      <div className="prayer__panel">
        <Leather />
        <Arch prayer="maghrib" />
        <div className="prayer__words">
          <h2 id="ask-place" className="gilt">
            {t('solat.ask.title')}
          </h2>
          {place ? (
            <p>{place.kind === 'zone' ? t('solat.ask.known', { area: area(place.zone) }) : t('solat.ask.knownHere')}</p>
          ) : (
            <>
              <p>{t('solat.ask.body')}</p>
              <p className="prayer__note" role="status">
                {t(refused ? `solat.place.${seeking}` : 'solat.ask.private')}
              </p>
            </>
          )}
          {place && <Times />}
          <PlacePicker />
          <div className="prayer__answers">
            {place ? (
              <button type="button" className="foot-button foot-button--main" onClick={close}>
                {t('solat.ask.go')}
              </button>
            ) : (
              <>
                {!__TWILAX__ && (
                  <button ref={first} type="button" className="foot-button foot-button--main" disabled={seeking === 'busy'} onClick={() => void locate()}>
                    {t(seeking === 'busy' ? 'solat.place.busy' : 'solat.ask.locate')}
                  </button>
                )}
                <button
                  type="button"
                  className="foot-button"
                  onClick={() => {
                    want(false)
                    close()
                  }}
                >
                  {t('solat.ask.later')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </dialog>
  )
}
