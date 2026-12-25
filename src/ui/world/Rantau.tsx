/*
 * The travel map: the seven cities on a parchment, the road between them, and beside it the city one
 * is looking at: whether it is open, how far its missions are, and the way there. Geography is a sketch
 * drawn by rantau.ts; the names and seals lie over it as buttons, for touch, mouse and keyboard.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { setUpAccount } from '../../app/journey'
import { usePlace } from '../../app/place'
import { useSession } from '../../app/session'
import type { PlaceId } from '../../world/kota/kota'
import { JOURNEY, OPTIONAL, cityDone, cityOpen, missionsOf } from '../../world/misi/keadaan'
import { PREVIEW, mayGo, useMisi } from '../../world/misi/store'
import { CloseIcon, LockIcon } from '../icons'
import { Piece } from '../kit/Piece'
import { TALL, WIDE, bend, cityOnMap, drawLands } from './rantau'
import './Rantau.css'

/** Drawn once, the first time the map is opened. */
let sheet: HTMLCanvasElement | null = null
/** Which side of its seal a name stands on, so that none lies on another or on the road. */
const SIDE: Record<PlaceId, 'left' | 'right' | 'above' | 'below'> = { madinah: 'left', kufah: 'left', makkah: 'below', basrah: 'right', damsyik: 'above', fustat: 'below', baghdad: 'right' }
const at = (c: PlaceId) => cityOnMap(c).map((v, i) => (v / 100) * (i ? TALL : WIDE)) as [number, number]

export function Rantau() {
  const { t } = useTranslation()
  const { state, close, act } = useMisi()
  const here = usePlace((s) => s.place)
  const guest = useSession((s) => s.status !== 'ready')
  const [chosen, setChosen] = useState<PlaceId>(() => JOURNEY.find((c) => c !== here && mayGo(state, c, guest) && !cityDone(state, c)) ?? here)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    root.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus()
  }, [])

  const name = (c: PlaceId) => t(`world.cities.${c}`)
  const may = mayGo(state, chosen, guest)
  const before = JOURNEY[JOURNEY.indexOf(chosen) - 1]
  const count = missionsOf(chosen).filter((m) => state.done.includes(m)).length
  const depart = () => {
    close()
    act((s) => ({ ...s, city: chosen }))
    void usePlace.getState().travel(chosen)
  }

  return (
    <div className="rantau" role="dialog" aria-modal="true" aria-label={t('world.travel.title')} ref={root} onPointerDown={(e) => e.stopPropagation()}>
      <div className="rantau__map" dir="ltr">
        <div className="rantau__paper" ref={(el) => void (el && !el.firstChild && el.append((sheet ??= drawLands())))} />
        <svg viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true">
          {JOURNEY.slice(1).map((c, i) => {
            const [a, b] = [at(JOURNEY[i]), at(c)]
            return <path key={c} data-open={PREVIEW || cityOpen(state, c)} d={`M${a}Q${bend(c, a, b)} ${b}`} />
          })}
        </svg>
        {JOURNEY.map((c) => {
          const [x, y] = cityOnMap(c)
          const open = PREVIEW || cityOpen(state, c)
          return (
            <button
              key={c}
              className="rantau__city"
              data-side={SIDE[c]}
              data-here={c === here}
              data-open={open}
              data-done={cityDone(state, c)}
              aria-pressed={c === chosen}
              style={{ '--x': `${x}%`, '--y': `${y}%` } as CSSProperties}
              onClick={() => setChosen(c)}
              onDoubleClick={() => c !== here && mayGo(state, c, guest) && depart()}
            >
              <i>{open ? cityDone(state, c) ? '✓' : <Piece name="khatam" /> : <LockIcon />}</i>
              <span dir="auto">{name(c)}</span>
            </button>
          )
        })}
      </div>
      <aside className="rantau__card ticket">
        <header>
          <h2 className="gilt">{t('world.travel.title')}</h2>
          <button className="world__chip" onClick={close} aria-label={t('world.close')}>
            <CloseIcon />
          </button>
        </header>
        <div className="rantau__about" key={chosen} aria-live="polite">
          <h3>{name(chosen)}</h3>
          <p className="rantau__theme">{t(`world.cityNote.${chosen}`)}</p>
          <p className="rantau__state">
            {chosen === here && <b className="badge">{t('world.travel.here')}</b>}
            {chosen === OPTIONAL && <b className="badge">{t('world.travel.optional')}</b>}
            <span className="badge">{count === 3 ? t('world.travel.done') : t('world.travel.progress', { n: count })}</span>
          </p>
          {!may && <p className="rantau__why">{cityOpen(state, chosen) ? t('world.travel.guest') : t('world.travel.locked', { city: name(before) })}</p>}
        </div>
        {chosen !== here && may && (
          <button className="rantau__go" onClick={depart}>
            {t('world.travel.go', { city: name(chosen) })}
          </button>
        )}
        {!may && cityOpen(state, chosen) && (
          <button
            className="rantau__go"
            onClick={() => {
              close()
              setUpAccount('auth')
            }}
          >
            {t('auth.register')}
          </button>
        )}
        <p className="rantau__note">{PREVIEW ? t('world.travel.preview') : t('world.travel.note')}</p>
      </aside>
    </div>
  )
}
