/*
 * What the traveller sees while walking, laid out after the owner's picture of 24 Dec 2026
 * (docs/HUD-spesifikasi.md): portrait and energy, a compass with the place's name, money, sun and
 * moon, the one task, and five things at hand. Everything shown is the game's own state. The gold,
 * leather and enamel are real pieces, modelled and photographed in Blender (public/hud/SUMBER.md).
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSession } from '../../app/session'
import { usePlace } from '../../app/place'
import { covered, useSetting, useSettings } from '../../app/settings'
import { inHand, objective, timeline } from '../../world/madinah/bab1/plan'
import * as R from '../../world/madinah/bab1/state'
import { activeHint, useBab1, type Panel } from '../../world/madinah/bab1/store'
import { input } from '../../world/madinah/input'
import { playerPosition } from '../../world/madinah/playerState'
import { useMisi } from '../../world/misi/store'
import { misiDahulu, tanda, useKad } from '../../world/misi/tanda'
import { phaseFromClock, useWorld, type Phase, type TimeMode } from '../../world/madinah/worldStore'
import { Piece } from '../kit/Piece'
import { MisiKad, TukarKad } from './MisiHud'
import './Hud.css'

const usePlaying = () => useBab1((s) => s.status === 'ready' || s.status === 'local')

/** Who is travelling, and how much strength is left. */
export function HeroPlate() {
  const { t } = useTranslation()
  const hero = useSession((s) => s.heroes?.[0]?.id ?? null)
  const energy = useBab1((s) => s.state.energy)
  const playing = usePlaying()
  if (!hero) return null
  const name = t(`hero.${hero}.name`)
  return (
    <section className="plate" aria-label={name}>
      <h2 className="plate__name ticket">
        <span>{name}</span>
      </h2>
      {playing && (
        <div className="plate__energy" title={`${t('bab1.energy')} ${energy}/100`}>
          <Piece name="kilat" />
          <span className="capsule" role="meter" aria-label={t('bab1.energy')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={energy}>
            <i style={{ '--v': energy / 100 } as CSSProperties} data-low={energy <= 20} />
          </span>
        </div>
      )}
      <span className="plate__portrait">
        <Piece name={`potret-${hero}`} />
        <Piece name="cincin-potret" />
      </span>
    </section>
  )
}

/* ---------------------------------------------------------------- the compass */

/** Units of the picture per degree along the strip: west, north and east fill it. */
const PER_DEGREE = 2.6
/** Half the strip, and half of the gold scale under the letters. */
const HALF = 280
const SCALE = 240
const POINTS = ['n', 'e', 's', 'w'] as const
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180

/** Which way one looks, the way to the marked goal, and the name of the place. */
export function Compass() {
  const { t } = useTranslation()
  const place = usePlace((s) => s.place)
  const zone = useWorld((s) => s.zone)
  const letters = useRef<SVGGElement>(null)
  const ticks = useRef<SVGGElement>(null)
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
      const mark = useSettings.getState().now.pointer ? tanda() : null
      const dx = mark ? mark.x - playerPosition.x : 0
      const dz = mark ? mark.z - playerPosition.z : 0
      const far = Math.hypot(dx, dz)
      const off = mark ? wrap((Math.atan2(dx, -dz) * 180) / Math.PI - look) : 0
      const now = `${look.toFixed(1)}|${mark ? `${off.toFixed(1)}|${Math.round(far)}` : ''}`
      if (now === was) return
      was = now
      const slide = `translate(${(HALF - (((look % 360) + 360) % 360) * PER_DEGREE).toFixed(2)} 0)`
      letters.current?.setAttribute('transform', slide)
      ticks.current?.setAttribute('transform', slide)
      const x = Math.max(-SCALE + 8, Math.min(SCALE - 8, off * PER_DEGREE))
      goal.current?.setAttribute('transform', `translate(${(HALF + x).toFixed(2)} 35)`)
      goal.current?.setAttribute('opacity', mark ? '1' : '0')
      if (metres.current) metres.current.textContent = mark ? `${Math.round(far)} ${unit}` : ''
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [unit])

  // The ring three times over, so it never runs out on either side.
  const words: ReactNode[] = []
  const lines: string[] = []
  for (let k = -16; k <= 48; k++) {
    const d = k * 11.25
    if (k % 8 === 0)
      words.push(
        <text key={k} x={d * PER_DEGREE} y="25">
          {t(`world.compass.${POINTS[(((k / 8) % 4) + 4) % 4]}`)}
        </text>,
      )
    else lines.push(`M${d * PER_DEGREE} ${k % 4 === 0 ? 25 : 27.5}V35`)
  }
  return (
    <div className="compass" dir="ltr">
      <span className="compass__rail" aria-hidden="true">
        <Piece name="hujung" />
        <Piece name="hujung" />
        <Piece name="permata" />
      </span>
      <svg className="compass__strip" viewBox={`0 0 ${HALF * 2} 46`} aria-hidden="true">
        <defs>
          <linearGradient id="kompas-emas" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6dc93" />
            <stop offset="1" stopColor="#b9853a" />
          </linearGradient>
          <linearGradient id="kompas-hijau" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4cc08a" />
            <stop offset="1" stopColor="#0d5a3c" />
          </linearGradient>
          <clipPath id="kompas-skala">
            <rect x={HALF - SCALE} y="0" width={SCALE * 2} height="46" />
          </clipPath>
          {/* A letter comes in and leaves gently at the ends of the scale. */}
          <linearGradient id="kompas-pudar">
            <stop offset="0" stopColor="#000" />
            <stop offset="0.07" stopColor="#fff" />
            <stop offset="0.93" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id="kompas-huruf" maskUnits="userSpaceOnUse" x="0" y="-10" width={HALF * 2} height="60">
            <rect x={HALF - SCALE - 26} y="-10" width={SCALE * 2 + 52} height="60" fill="url(#kompas-pudar)" />
          </mask>
        </defs>
        <g className="compass__letters" mask="url(#kompas-huruf)">
          <g ref={letters}>{words}</g>
        </g>
        <g clipPath="url(#kompas-skala)">
          <g ref={ticks} className="compass__ticks">
            <path d={lines.join('')} stroke="#2b1a0c" strokeOpacity="0.55" strokeWidth="4.8" />
            <path d={lines.join('')} stroke="#f3d68c" strokeWidth="2.9" />
          </g>
        </g>
        <path d={`M${HALF - SCALE} 35.500H${HALF + SCALE}`} stroke="#2b1a0c" strokeOpacity="0.55" strokeWidth="5.2" />
        <path d={`M${HALF - SCALE} 35.500H${HALF + SCALE}`} stroke="#ecc873" strokeWidth="3.3" />
        <path d={`M${HALF} 27.500l4.6 8-4.600 8-4.600-8z`} fill="url(#kompas-emas)" stroke="#2b1a0c" strokeWidth="1.2" strokeLinejoin="round" />
        <g ref={goal} opacity="0">
          <path d="M0-13 7 0 0 11-7 0z" fill="url(#kompas-hijau)" stroke="#f2dfae" strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      </svg>
      <p className="compass__place">
        <Piece name="khatam" />
        <span dir="auto">{zone ? t(`world.areas.${zone}`) : t(`world.cities.${place}`)}</span>
        <Piece name="khatam" />
      </p>
      <span ref={metres} className="compass__metres" dir="auto" />
    </div>
  )
}

/* ---------------------------------------------------------------- settings, money, sun and moon */

const TIMES: TimeMode[] = ['auto', 'day', 'dusk', 'night']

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
  const { time, setTime } = useWorld()
  const phase = usePhase(time)
  const timeLabel = `${t('world.time.label')}: ${t(`world.time.${time}`)}`
  return (
    <div className="purse">
      <button className="purse__gear" onClick={() => useSettings.getState().open()} aria-label={t('world.settings')} title={`${t('world.settings')} (Esc)`}>
        <Piece name="tetapan" />
      </button>
      {playing && (
        <span className="purse__money ticket" title={t('bab1.dinar', { n: dinar })} aria-label={t('bab1.dinar', { n: dinar })} role="status">
          <Piece name="syiling" />
          <b>{dinar}</b>
        </span>
      )}
      <button className="dial" data-phase={phase} onClick={() => setTime(TIMES[(TIMES.indexOf(time) + 1) % TIMES.length])} aria-label={timeLabel} title={timeLabel}>
        <Piece name="cakera" />
        <Piece name="suria" className="dial__sun" />
        <Piece name="bulan" className="dial__moon" />
        {playing && <span className="badge">{t('bab1.day', { n: day })}</span>}
      </button>
    </div>
  )
}

/* ---------------------------------------------------------------- the task */

export function Quest() {
  return useKad() === 'misi' ? <MisiKad /> : <Bab1Kad />
}

function Bab1Kad() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const panel = useBab1((s) => s.panel)
  const hint = useBab1((s) => activeHint(s).level)
  const hints = useSetting('hints')
  const playing = usePlaying()
  if (!playing) return null
  const goal = objective(state)
  const steps = timeline(state)
  const done = steps.filter((s) => s.state === 'done').length
  const held = inHand(state)
  return (
    <section className="quest ticket" aria-label={t('bab1.goalLabel')} data-panel={panel !== null}>
      <header>
        <Piece name="kitab-emas" />
        <h3 className="gilt">{t('bab1.title')}</h3>
        <TukarKad ke="misi" />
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
      <span className="capsule capsule--gold" role="meter" aria-label={t('bab1.timeline')} aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} title={`${done}/${steps.length}`}>
        <i style={{ '--v': done / steps.length } as CSSProperties} />
      </span>
      {goal && hints && (
        <button className="badge quest__hint" onClick={() => useBab1.getState().nextHint()} aria-pressed={hint > 0} title={hint ? t(`bab1.hintLevel.${hint}`) : t('bab1.hint')}>
          {t('bab1.hint')}
          <kbd>H</kbd>
        </button>
      )}
    </section>
  )
}

/* ---------------------------------------------------------------- five things at hand */

const PANELS: { icon: string; name: 'barang' | 'kitab' | 'tugasan'; panel: Exclude<Panel, null>; key: string }[] = [
  { icon: 'beg', name: 'barang', panel: 'barang', key: 'B' },
  { icon: 'kitab', name: 'kitab', panel: 'kitab', key: 'K' },
  { icon: 'gulungan', name: 'tugasan', panel: 'timeline', key: 'T' },
]

/** What the slot numbered 1 to 5 does; the number keys and the slots themselves share it. */
function pressSlot(n: number) {
  const st = useBab1.getState()
  const playing = st.status === 'ready' || st.status === 'local'
  // The book and the scroll belong to the story the card tells.
  if ((n === 2 || n === 3) && misiDahulu()) return useMisi.getState().open(n === 2 ? { kind: 'jurnal' } : { kind: 'bayyinah' })
  if (n === 4) {
    if (st.panel) return
    if (useWorld.getState().mount !== null) input.interact = true
    else if (playing) st.say('why.noMount', 'good')
  } else if (!playing) return
  else if (n === 5) {
    const held = inHand(st.state)
    st.say(held === 'empty' || held === 'full' ? `hand.${held}` : 'why.noWater', 'good')
  } else {
    const { panel } = PANELS[n - 1]
    if (st.panel === panel) st.close()
    else st.open(panel)
  }
}

function Slot({ n, icon, label, hint, on, idle }: { n: number; icon: string; label: string; hint?: string; on?: boolean; idle?: boolean }) {
  return (
    <button className="slot" data-idle={idle} data-ready={on} aria-pressed={on} aria-label={label} title={hint ? `${label} (${hint})` : label} onClick={() => pressSlot(n)}>
      <Piece name="slot" />
      <Piece name={icon} className={`slot__thing slot__thing--${icon}`} />
      <span className="badge">{n}</span>
    </button>
  )
}

export function QuickBar() {
  const { t } = useTranslation()
  const panel = useBab1((s) => s.panel)
  const page = useMisi((s) => s.panel !== null)
  const water = useBab1((s) => inHand(s.state))
  const mount = useWorld((s) => s.mount)
  const playing = usePlaying()
  const carrying = water === 'empty' || water === 'full'
  const shown = useSetting('quick')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.repeat || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'))) return
      const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)
      if (n && !covered() && !document.querySelector('.bigmap')) pressSlot(Number(n[1]))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!shown) return null
  return (
    <nav className="quick" aria-label={t('world.quick.label')} data-panel={panel !== null || page} onPointerDown={(e) => e.stopPropagation()}>
      {playing && PANELS.map((p, i) => <Slot key={p.name} n={i + 1} icon={p.icon} label={t(`world.quick.${p.name}`)} hint={p.key} on={panel === p.panel} />)}
      <Slot n={4} icon="kuda" label={t('world.quick.tunggangan')} hint="E" on={mount !== null} idle={mount === null} />
      {playing && <Slot n={5} icon="kendi" label={carrying ? t(`bab1.hand.${water}`) : t('world.quick.air')} on={water === 'full'} idle={!carrying} />}
    </nav>
  )
}
