import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProgress } from '@react-three/drei'
import { useAppStore } from '../../app/store'
import { input, setStick, setStickRun } from '../../world/madinah/input'
import { useWorld, type Quality, type TimeMode } from '../../world/madinah/worldStore'
import { useWorldReady } from '../../world/madinah/ready'
import { BackIcon, CamelIcon, HorseIcon, ClockIcon, DoorIcon, GaugeIcon, LockIcon, MoonIcon, RunIcon, SunIcon, SunsetIcon } from '../icons'
import { ShoeChip, ShoeNotice, ShoePrompt } from './ShoesHud'
import { Bab1Card, Bab1Panels, Bab1Prompt, Bab1Toast, SleepFade } from './Bab1Hud'
import { useBab1Keys, useBab1Session } from './bab1Hooks'
import { useBab1 } from '../../world/madinah/bab1/store'
import { Minimap } from './Minimap'
import './WorldScreen.css'

const MadinahWorld = lazy(() => import('../../world/madinah/MadinahWorld'))

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches ?? false

/** The area name glides in whenever the player walks into a new area. */
function AreaBanner() {
  const { t } = useTranslation()
  const zone = useWorld((s) => s.zone)
  // Not behind the loading screen: the first name glides in as the city appears.
  const ready = useWorldReady((s) => s.ready)
  if (!zone || !ready) return null
  // A new key restarts the CSS animation (in, hold, out) for each area entered.
  return (
    <div key={zone} className="world__banner" aria-live="polite">
      <span className="world__banner-rule" aria-hidden="true" />
      <h2>{t(`world.areas.${zone}`)}</h2>
      {(zone === 'masjid' || zone === 'baqi') && <p>{t(`world.areaNote.${zone}`)}</p>}
      <span className="world__banner-rule" aria-hidden="true" />
    </div>
  )
}

function PortalNotice() {
  const { t } = useTranslation()
  const near = useWorld((s) => s.nearPortal)
  return (
    <div className="world__toast" data-show={near} role="status">
      <LockIcon />
      <span>{t('world.portalLocked')}</span>
    </div>
  )
}

const TIMES: TimeMode[] = ['auto', 'day', 'dusk', 'night']
const QUALITIES: Quality[] = ['auto', 'high', 'low']
const TIME_ICON = { auto: ClockIcon, day: SunIcon, dusk: SunsetIcon, night: MoonIcon }

function Settings() {
  const { t } = useTranslation()
  const { time, quality, setTime, setQuality } = useWorld()
  const TimeIcon = TIME_ICON[time]
  return (
    <div className="world__settings" role="group" aria-label={t('world.settings')}>
      <button
        className="world__chip"
        onClick={() => setTime(TIMES[(TIMES.indexOf(time) + 1) % TIMES.length])}
        aria-label={`${t('world.time.label')}: ${t(`world.time.${time}`)}`}
      >
        <TimeIcon />
        <span>{t(`world.time.${time}`)}</span>
      </button>
      <button
        className="world__chip"
        onClick={() => setQuality(QUALITIES[(QUALITIES.indexOf(quality) + 1) % QUALITIES.length])}
        aria-label={`${t('world.quality.label')}: ${t(`world.quality.${quality}`)}`}
      >
        <GaugeIcon />
        <span>{t(`world.quality.${quality}`)}</span>
      </button>
    </div>
  )
}

/** A thumb joystick for touch screens: drag inside the ring to walk. */
function Joystick() {
  const ring = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const active = useRef<number | null>(null)
  const update = (e: React.PointerEvent) => {
    const r = ring.current!.getBoundingClientRect()
    const max = r.width / 2
    let x = e.clientX - (r.left + max)
    let y = e.clientY - (r.top + max)
    const len = Math.hypot(x, y)
    if (len > max) {
      x = (x / len) * max
      y = (y / len) * max
    }
    setKnob({ x, y })
    setStick(x / max, -y / max)
  }
  const end = () => {
    active.current = null
    setKnob({ x: 0, y: 0 })
    setStick(0, 0)
  }
  return (
    <div
      ref={ring}
      className="world__stick"
      onPointerDown={(e) => {
        e.stopPropagation()
        active.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        update(e)
      }}
      onPointerMove={(e) => e.pointerId === active.current && update(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span className="world__knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  )
}

/**
 * Near a door: on a keyboard, a small "E Open the door" tag; on a touch screen, a round
 * Open / Close button above the run button.
 */
function DoorPrompt({ touch }: { touch: boolean }) {
  const { t } = useTranslation()
  const door = useWorld((s) => s.door)
  const name = useWorld((s) => s.doorName)
  // A mosque gate says which gate it is: "E Open Bab al-Salam".
  const label = name
    ? t(door === 'open' ? 'world.gateClose' : 'world.gateOpen', { name: t(`world.gate.${name}`) })
    : t(door === 'open' ? 'world.doorClose' : 'world.doorOpen')
  if (touch) {
    return (
      <>
        <button
          className="world__door"
          data-show={door !== null}
          tabIndex={door ? 0 : -1}
          aria-hidden={door === null}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            input.interact = true
          }}
        >
          <DoorIcon />
          <span>{door === 'open' ? t('world.close') : t('world.open')}</span>
        </button>
        <p className="world__door-tag" data-show={door !== null && name !== null} role="status">
          <span>{name ? t(`world.gate.${name}`) : ''}</span>
        </p>
      </>
    )
  }
  return (
    <p className="world__door-tag" data-show={door !== null} role="status">
      <kbd>E</kbd>
      <span>{label}</span>
    </p>
  )
}

/** Naik / Turun: the same place as the door button, since the two never show together. */
function MountPrompt({ touch }: { touch: boolean }) {
  const { t } = useTranslation()
  const mount = useWorld((s) => s.mount)
  const kind = useWorld((s) => s.mountKind)
  // The round touch button keeps the short words (اركب / انزل); the E tag names the animal.
  const label = mount === 'leave' ? t('world.dismount') : t('world.mount')
  const AnimalIcon = kind === 'kuda' ? HorseIcon : CamelIcon
  if (touch) {
    return (
      <button
        className="world__door"
        data-show={mount !== null}
        tabIndex={mount ? 0 : -1}
        aria-hidden={mount === null}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          input.interact = true
        }}
      >
        <AnimalIcon />
        <span>{label}</span>
      </button>
    )
  }
  return (
    <p className="world__door-tag" data-show={mount !== null} role="status">
      <kbd>E</kbd>
      <span>{mount === 'leave' ? t(kind === 'kuda' ? 'world.dismountHorse' : 'world.dismountCamel') : t(kind === 'kuda' ? 'world.mountHorse' : 'world.mountCamel')}</span>
    </p>
  )
}

/** Riding notices (tied, loose, must dismount), each shown for a few seconds. */
function MountNotice() {
  const { t } = useTranslation()
  const notice = useWorld((s) => s.notice)
  // The notice stays until its timer marks that very notice as done.
  const [doneAt, setDoneAt] = useState(0)
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setDoneAt(notice.at), 3200)
    return () => window.clearTimeout(id)
  }, [notice])
  const show = notice !== null && notice.at !== doneAt
  return (
    <div className="world__toast world__notice" data-show={show} role="status">
      {notice?.animal === 'kuda' ? <HorseIcon /> : <CamelIcon />}
      <span>{notice ? t(`world.notice.${notice.key}`, { animal: t(`world.animal.${notice.animal}`) }) : ''}</span>
    </div>
  )
}

function RunButton() {
  const { t } = useTranslation()
  const [on, setOn] = useState(false)
  return (
    <button
      className="world__run"
      data-on={on}
      aria-pressed={on}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        setOn(!on)
        setStickRun(!on)
      }}
    >
      <RunIcon />
      <span>{t('world.run')}</span>
    </button>
  )
}

function Loading() {
  const { t } = useTranslation()
  const { active, progress } = useProgress()
  // Stays up until the whole city is on screen (not merely until the first files arrive),
  // or until a load fails and the problem notice takes over.
  const ready = useWorldReady((s) => s.ready)
  const failed = useWorld((s) => !!s.assetError)
  const finished = failed || (ready && !active)
  // Files are found in waves, so the loader's own figure can slip back: the bar only moves forward.
  const [shown, setShown] = useState(0)
  const target = finished ? 100 : Math.min(progress, 96)
  if (target > shown) setShown(target)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!finished) return
    const id = window.setTimeout(() => {
      setDone(true)
      useWorldReady.getState().setOpened()
    }, 350)
    return () => window.clearTimeout(id)
  }, [finished])
  if (done) return null
  return (
    <div className="world__loading" data-fading={finished}>
      <img src="/brand/rawi-logo.webp" alt="" />
      <p className="world__loading-title">{t('world.loading')}</p>
      <div className="world__bar" role="progressbar" aria-valuenow={Math.round(shown)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ transform: `scaleX(${shown / 100})` }} />
      </div>
      <p className="world__loading-hint">{t('world.loadingHint')}</p>
    </div>
  )
}

function Problem({ message }: { message: string }) {
  const { t } = useTranslation()
  const showMenu = useAppStore((s) => s.showMenu)
  return (
    <div className="world__problem" role="alert">
      <p>{message}</p>
      <div>
        <button className="world__chip" onClick={() => window.location.reload()}>
          {t('world.retry')}
        </button>
        <button className="world__chip" onClick={showMenu}>
          <BackIcon />
          {t('world.back')}
        </button>
      </div>
    </div>
  )
}

export function WorldScreen() {
  const { t } = useTranslation()
  const showMenu = useAppStore((s) => s.showMenu)
  const assetError = useWorld((s) => s.assetError)
  const [webgl] = useState(hasWebGL)
  const [touch] = useState(isTouch)
  const [hint, setHint] = useState(true)
  const panel = useBab1((s) => s.panel)
  useBab1Session()
  useBab1Keys()

  useEffect(() => {
    const id = window.setTimeout(() => setHint(false), 9000)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && showMenu()
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('keydown', onKey)
    }
  }, [showMenu])

  if (!webgl) {
    return (
      <div className="world">
        <Problem message={t('world.webglError')} />
      </div>
    )
  }

  return (
    <div className="world">
      <Suspense fallback={null}>
        <MadinahWorld />
      </Suspense>
      <div className="world__hud">
        <div className="world__top">
          <button className="world__chip world__back" onClick={showMenu}>
            <BackIcon />
            <span>{t('world.back')}</span>
          </button>
          <ShoeChip />
          <span className="world__spacer" aria-hidden="true" />
          <Settings />
        </div>
        <Minimap />
        <AreaBanner />
        <PortalNotice />
        <DoorPrompt touch={touch} />
        <MountPrompt touch={touch} />
        <MountNotice />
        <ShoePrompt touch={touch} />
        <ShoeNotice />
        <Bab1Card />
        <Bab1Prompt touch={touch} />
        <Bab1Toast />
        <p className="world__hint" data-show={hint}>
          {touch ? t('world.hintTouch') : t('world.hintKeys')}
        </p>
        {/* While a panel is open the traveller stands still: no joystick under it. */}
        {touch && panel === null && (
          <>
            <Joystick />
            <RunButton />
          </>
        )}
        <Bab1Panels />
        <SleepFade />
      </div>
      <Loading />
      {assetError && <Problem message={t('world.assetError')} />}
    </div>
  )
}
