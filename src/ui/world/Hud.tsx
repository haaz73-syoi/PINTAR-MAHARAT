/*
 * What the traveller sees while walking (owner's design, docs/HUD-spesifikasi.md): the portrait and
 * energy, a compass with the place's name, money and the hour, the one task, and the quick things
 * at hand. Everything shown is the game's own state; the middle of the screen stays clear.
 */
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../../app/store'
import { useSession } from '../../app/session'
import { inHand, objective, timeline } from '../../world/madinah/bab1/plan'
import * as R from '../../world/madinah/bab1/state'
import { activeHint, hintMark, useBab1, type Panel } from '../../world/madinah/bab1/store'
import { input } from '../../world/madinah/input'
import { playerPosition } from '../../world/madinah/playerState'
import { phaseFromClock, useWorld, type Phase, type Quality, type TimeMode } from '../../world/madinah/worldStore'
import { BackIcon, GaugeIcon, MapIcon } from '../icons'
import { Art, Dinar, Divider, Flask, Hour, Medallion, PortraitFrame } from './hudArt'
import { khatam } from './khatam'
import './Hud.css'

const usePlaying = () => useBab1((s) => s.status === 'ready' || s.status === 'local')

function Bolt() {
  return (
    <svg className="plate__bolt" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13.6 2.2 5.2 13.7h5.7l-1.5 8.2 8.8-11.8h-5.9z" fill="url(#hud-gold)" stroke="#2b1a10" strokeWidth="0.9" strokeLinejoin="round" />
    </svg>
  )
}

/** Who is travelling, and how much strength is left. */
export function HeroPlate() {
  const { t } = useTranslation()
  const hero = useSession((s) => s.heroes?.[0]?.id ?? null)
  const energy = useBab1((s) => s.state.energy)
  const playing = usePlaying()
  if (!hero) return null
  return (
    <section className="plate" aria-label={t(`hero.${hero}.name`)}>
      <span className="plate__portrait">
        <img src={`/hud/potret-${hero}.webp`} alt="" draggable={false} />
        <PortraitFrame />
      </span>
      <div className="plate__body">
        <h2>{t(`hero.${hero}.name`)}</h2>
        {playing && (
          <div className="plate__energy" title={`${t('bab1.energy')} ${energy}/100`}>
            <Bolt />
            <span className="plate__bar" role="meter" aria-label={t('bab1.energy')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={energy}>
              <span style={{ transform: `scaleX(${energy / 100})` }} data-low={energy <= 20} />
            </span>
            <b>{energy}</b>
          </div>
        )}
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- the compass */

/** Pixels per degree along the strip. */
const PER_DEGREE = 1.7
const HALF = 150
const POINTS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180

/** Which way one looks, the way to the marked goal, and the name of the place. */
export function Compass() {
  const { t } = useTranslation()
  const zone = useWorld((s) => s.zone)
  const strip = useRef<SVGGElement>(null)
  const goal = useRef<SVGGElement>(null)
  const metres = useRef<HTMLSpanElement>(null)
  const unit = t('world.metre')

  useEffect(() => {
    let raf = 0
    let was = ''
    const tick = () => {
      raf = requestAnimationFrame(tick)
      // The camera looks along (-sin yaw, -cos yaw); north is -z.
      const look = (-input.yaw * 180) / Math.PI
      const mark = hintMark(useBab1.getState())
      const dx = mark ? mark.x - playerPosition.x : 0
      const dz = mark ? mark.z - playerPosition.z : 0
      const far = Math.hypot(dx, dz)
      const off = mark ? wrap((Math.atan2(dx, -dz) * 180) / Math.PI - look) : 0
      const now = `${look.toFixed(1)}|${mark ? `${off.toFixed(1)}|${Math.round(far)}` : ''}`
      if (now === was) return
      was = now
      strip.current?.setAttribute('transform', `translate(${(HALF - (((look % 360) + 360) % 360) * PER_DEGREE).toFixed(2)} 0)`)
      const x = Math.max(-HALF + 14, Math.min(HALF - 14, off * PER_DEGREE))
      goal.current?.setAttribute('transform', `translate(${(HALF + x).toFixed(2)} 0)`)
      goal.current?.setAttribute('opacity', mark ? '1' : '0')
      if (metres.current) metres.current.textContent = mark ? `${Math.round(far)} ${unit}` : ''
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [unit])

  // The ring three times over, so it never runs out on either side.
  const ticks: React.ReactNode[] = []
  for (let d = -180; d <= 540; d += 7.5) {
    const x = d * PER_DEGREE
    const point = d % 45 === 0 ? POINTS[(((d / 45) % 8) + 8) % 8] : null
    if (point && point.length === 1)
      ticks.push(
        <text key={d} x={x} y="21" className="compass__letter" data-north={point === 'n'}>
          {t(`world.compass.${point}`)}
        </text>,
      )
    else if (point) ticks.push(<path key={d} d={khatam(x, 15, 3.6)} fill="#c6a15b" />)
    else ticks.push(<path key={d} d={`M${x} ${d % 15 === 0 ? 10.5 : 12.5}V${d % 15 === 0 ? 19.5 : 17.5}`} stroke="#c6a15b" strokeOpacity={d % 15 === 0 ? 0.8 : 0.45} strokeWidth="1.1" />)
  }
  return (
    <div className="compass" dir="ltr">
      <svg className="compass__strip" viewBox={`0 0 ${HALF * 2} 30`} aria-hidden="true">
        <path d={`M0 27.5H${HALF * 2}`} stroke="#c6a15b" strokeOpacity="0.7" />
        <g ref={strip}>{ticks}</g>
        <g ref={goal} opacity="0">
          <path d="M0 2.5 6 9 0 26 -6 9z" fill="url(#hud-green)" stroke="#e8cf96" strokeWidth="1.3" strokeLinejoin="round" />
        </g>
      </svg>
      <svg className="compass__needle" viewBox="0 0 20 12" aria-hidden="true">
        <path d="M2 1h16l-8 10z" fill="url(#hud-gold)" stroke="#2b1a10" strokeWidth="1" strokeLinejoin="round" />
      </svg>
      <p className="compass__place" dir="auto">
        {zone ? t(`world.areas.${zone}`) : t('world.city')}
      </p>
      <Divider />
      <span ref={metres} className="compass__metres" dir="auto" />
    </div>
  )
}

/* ---------------------------------------------------------------- money, the hour, settings */

const TIMES: TimeMode[] = ['auto', 'day', 'dusk', 'night']
const QUALITIES: Quality[] = ['auto', 'high', 'low']
const next = <T,>(list: T[], v: T) => list[(list.indexOf(v) + 1) % list.length]

/** The hour the city shows; on the device's clock it is looked at twice a minute. */
function usePhase(time: TimeMode): Phase {
  const [clock, setClock] = useState(phaseFromClock)
  useEffect(() => {
    if (time !== 'auto') return
    const id = window.setInterval(() => setClock(phaseFromClock()), 30000)
    return () => window.clearInterval(id)
  }, [time])
  return time === 'auto' ? clock : time
}

export function Purse() {
  const { t } = useTranslation()
  const dinar = useBab1((s) => s.state.dinar)
  const day = useBab1((s) => s.state.day)
  const playing = usePlaying()
  const showMenu = useAppStore((s) => s.showMenu)
  const { time, quality, setTime, setQuality } = useWorld()
  const phase = usePhase(time)
  const timeLabel = `${t('world.time.label')}: ${t(`world.time.${time}`)}`
  const qualityLabel = `${t('world.quality.label')}: ${t(`world.quality.${quality}`)}`
  return (
    <div className="purse-row">
      <button className="hud-round" onClick={showMenu} aria-label={t('world.back')} title={t('world.back')}>
        <BackIcon className="flips" />
      </button>
      <button className="hud-round" onClick={() => setQuality(next(QUALITIES, quality))} aria-label={qualityLabel} title={qualityLabel}>
        <GaugeIcon />
        <small>{t(`world.quality.${quality}`)}</small>
      </button>
      <section className="purse">
        {playing && (
          <span className="purse__money" title={t('bab1.dinar', { n: dinar })} aria-label={t('bab1.dinar', { n: dinar })} role="status">
            <Dinar />
            <b>{dinar}</b>
          </span>
        )}
        <button className="purse__hour" onClick={() => setTime(next(TIMES, time))} aria-label={timeLabel} title={timeLabel}>
          <Hour phase={phase} />
          <span>
            {playing && <b>{t('bab1.day', { n: day })}</b>}
            <small>{t(`world.time.${time}`)}</small>
          </span>
        </button>
      </section>
    </div>
  )
}

/* ---------------------------------------------------------------- the task */

export function Quest() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const panel = useBab1((s) => s.panel)
  const hint = useBab1((s) => activeHint(s).level)
  const playing = usePlaying()
  if (!playing) return null
  const goal = objective(state)
  const steps = timeline(state)
  const done = steps.filter((s) => s.state === 'done').length
  const held = inHand(state)
  return (
    <section className="quest" aria-label={t('bab1.goalLabel')} data-panel={panel !== null}>
      <header>
        <svg className="quest__icon" viewBox="0 0 48 48" aria-hidden="true">
          <Art of="tugasan" />
        </svg>
        <h3>{t('bab1.title')}</h3>
      </header>
      <p className="quest__goal" aria-live="polite">
        {goal ? t(`bab1.goal.${goal.key}`, { price: R.PRICE.sewa }) : t('bab1.goal.finished')}
        {goal && goal.total > 1 && (
          <bdi>
            {' '}
            ({goal.done}/{goal.total})
          </bdi>
        )}
      </p>
      {held && <p className="quest__held">{t(`bab1.hand.${held}`)}</p>}
      <footer>
        <span className="quest__steps" role="meter" aria-label={t('bab1.timeline')} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}>
          {steps.map((s) => (
            <i key={s.id} data-state={s.state} title={t(`bab1.step.${s.id}`)} />
          ))}
        </span>
        {goal && (
          <button className="quest__hint" onClick={() => useBab1.getState().nextHint()} aria-pressed={hint > 0} title={hint ? t(`bab1.hintLevel.${hint}`) : t('bab1.hint')}>
            <MapIcon />
            <span>{t('bab1.hint')}</span>
            <kbd>H</kbd>
          </button>
        )}
      </footer>
    </section>
  )
}

/* ---------------------------------------------------------------- the quick bar */

const PANELS: { art: 'barang' | 'kitab' | 'tugasan'; panel: Exclude<Panel, null>; key: string }[] = [
  { art: 'barang', panel: 'barang', key: 'B' },
  { art: 'kitab', panel: 'kitab', key: 'K' },
  { art: 'tugasan', panel: 'timeline', key: 'T' },
]

export function QuickBar() {
  const { t } = useTranslation()
  const panel = useBab1((s) => s.panel)
  const water = useBab1((s) => inHand(s.state))
  const mount = useWorld((s) => s.mount)
  const playing = usePlaying()
  const { open, close } = useBab1.getState()
  const carrying = water === 'empty' || water === 'full'
  return (
    <nav className="quick" aria-label={t('world.quick.label')} data-panel={panel !== null} onPointerDown={(e) => e.stopPropagation()}>
      {playing &&
        PANELS.map(({ art, panel: p, key }) => (
          <button key={art} className="quick__item" onClick={() => (panel === p ? close() : open(p))} aria-pressed={panel === p} title={t(`world.quick.${art}`)}>
            <Medallion>
              <Art of={art} />
            </Medallion>
            <span className="quick__name">{t(`world.quick.${art}`)}</span>
            <kbd>{key}</kbd>
          </button>
        ))}
      <button
        className="quick__item"
        data-idle={mount === null}
        disabled={mount === null}
        title={t('world.quick.tunggangan')}
        onClick={() => {
          input.interact = true
        }}
      >
        <Medallion on={mount !== null}>
          <Art of="tunggangan" />
        </Medallion>
        <span className="quick__name">{t('world.quick.tunggangan')}</span>
        <kbd>E</kbd>
      </button>
      {playing && (
        <span className="quick__item" data-idle={!carrying} title={carrying ? t(`bab1.hand.${water}`) : t('world.quick.air')} role="img" aria-label={carrying ? t(`bab1.hand.${water}`) : t('world.quick.air')}>
          <Medallion on={carrying}>
            <Flask full={water === 'full'} />
          </Medallion>
          <span className="quick__name">{t('world.quick.air')}</span>
        </span>
      )}
    </nav>
  )
}
