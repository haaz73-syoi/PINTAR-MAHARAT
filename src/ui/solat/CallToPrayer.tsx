import { useEffect, useRef, useState } from 'react'
import { silenceCall, useAzan } from '../../audio/azan'
import { useSolat } from '../../solat/solat'
import type { Entry } from '../../solat/waktu'
import { Leather } from '../kit/Leather'
import { Piece } from '../kit/Piece'
import { Arch } from './Arch'
import { useWords } from './words'
import '../kit/kit.css'
import './solat.css'

/**
 * A prayer has come in where the player is: the azan is heard and the game waits. "Solat dahulu"
 * leaves a quiet page until the player is back; "Sambung main" goes on, with the azan to its end.
 */
export function CallToPrayer() {
  const { t, clock, area } = useWords()
  const { call, praying, place, pray, play } = useSolat()
  const heard = useAzan((s) => s.heard)
  /** The prayer whose azan was silenced here by hand: the button then offers it again. */
  const [silenced, setSilenced] = useState<Entry | null>(null)
  const hushed = call !== null && silenced === call
  const card = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (call) card.current?.showModal()
  }, [call])
  if (!call) return null

  const prayer = t(`solat.name.${call.prayer}`)
  return (
    <dialog ref={card} className="prayer kit" data-praying={praying} aria-labelledby="prayer-title" onClose={play}>
      <div className="prayer__panel">
        <Leather />
        <Arch prayer={call.prayer} />
        <div className="prayer__words" key={String(praying)}>
          <h2 id="prayer-title" className="gilt">
            {t(praying ? 'solat.pray.title' : 'solat.call.title', { prayer })}
          </h2>
          {praying ? (
            <p>{t('solat.pray.body')}</p>
          ) : (
            <>
              <p className="prayer__clock">{clock(call, place)}</p>
              <p>{place?.kind === 'zone' ? t('solat.call.area', { area: area(place.zone) }) : t('solat.call.here')}</p>
            </>
          )}
          <div className="prayer__answers">
            {praying ? (
              <button type="button" className="foot-button foot-button--main" onClick={play}>
                {t('solat.pray.back')}
              </button>
            ) : (
              <>
                <button type="button" className="foot-button foot-button--main" onClick={pray}>
                  {t('solat.call.pray')}
                </button>
                <button type="button" className="foot-button" onClick={play}>
                  {t('solat.call.play')}
                </button>
              </>
            )}
            {(heard || hushed) && (
              <button
                type="button"
                className="prayer__hush"
                aria-label={t(hushed ? 'solat.call.sound' : 'solat.call.hush')}
                title={t(hushed ? 'solat.call.sound' : 'solat.call.hush')}
                onClick={() => {
                  silenceCall(!hushed)
                  setSilenced(hushed ? null : call)
                }}
              >
                <Piece name={hushed ? 'k-senyap' : 'k-suara'} />
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  )
}
