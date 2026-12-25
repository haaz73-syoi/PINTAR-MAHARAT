import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useMisi } from '../../../world/misi/store'
import { CloseIcon } from '../../icons'
import { Piece } from '../../kit/Piece'
import './misi.css'

/** A panel of the journey: leather, a title, a way out. Esc and the button both close it. */
export function Helaian({ tajuk, kecil, lambang = 'gulungan', luas, kaki, keluar, children }: { tajuk: string; kecil?: string; lambang?: string; luas?: boolean; kaki?: ReactNode; keluar?: () => void; children: ReactNode }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // The way on takes the focus, so Enter works at once; else the first thing there is.
    const el = ref.current
    ;(el?.querySelector<HTMLElement>('[data-utama]:not([disabled])') ?? el?.querySelector<HTMLElement>('.mh__badan button:not([disabled])') ?? el)?.focus({ preventScroll: true })
  }, [tajuk])
  return (
    <div className="mh" role="dialog" aria-modal="true" aria-label={tajuk} data-luas={luas} onPointerDown={(e) => e.stopPropagation()}>
      <div className="mh__helai ticket" ref={ref} tabIndex={-1}>
        <header className="mh__kepala">
          <Piece name={lambang} className="mh__lambang" />
          <div>
            <h2 className="gilt">{tajuk}</h2>
            {kecil && <p>{kecil}</p>}
          </div>
          <button className="world__chip" onClick={keluar ?? useMisi.getState().close} aria-label={t('world.close')}>
            <CloseIcon />
          </button>
        </header>
        <div className="mh__badan">{children}</div>
        {kaki && <footer className="mh__kaki">{kaki}</footer>}
      </div>
    </div>
  )
}

/** Words somebody says: who, and what. */
export function Kata({ siapa, saya, children }: { siapa: string; saya?: boolean; children: ReactNode }) {
  return (
    <p className="mkata" data-saya={saya}>
      <b>{siapa}</b>
      <span>{children}</span>
    </p>
  )
}
export function Butang({ utama, onClick, disabled, pressed, children }: { utama?: boolean; onClick: () => void; disabled?: boolean; pressed?: boolean; children: ReactNode }) {
  return (
    <button className={`foot-button${utama ? ' foot-button--main' : ''}`} data-utama={utama || undefined} onClick={onClick} disabled={disabled} aria-pressed={pressed}>
      {children}
    </button>
  )
}
