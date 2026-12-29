import { Suspense, lazy, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { useProgress } from '@react-three/drei'
import { covered, useSetting, useSettings } from '../../app/settings'
import { useAppStore } from '../../app/store'
import { usePlace } from '../../app/place'
import { input, setPaused, setStick, setStickRun } from '../../world/madinah/input'
import { useWorld } from '../../world/madinah/worldStore'
import { useWorldReady } from '../../world/madinah/ready'
import { isMosque } from '../../world/kota/kota'
import { AssetBoundary } from '../../world/jaga'
import { useMisi } from '../../world/misi/store'
import { BackIcon, CamelIcon, HorseIcon, DoorIcon, RunIcon } from '../icons'
import { TawafHud } from './TawafHud'
import { ShoeChip, ShoeNotice, ShoePrompt } from './ShoesHud'
import { Bab1Panels, Bab1Prompt, Bab1Toast, SleepFade } from './Bab1Hud'
import { useBab1Keys, useBab1Session } from './bab1Hooks'
import { MisiPanels, MisiPrompt } from './MisiHud'
import { useMisiKeys } from './misiHooks'
import { useBab1 } from '../../world/madinah/bab1/store'
import { useSolat } from '../../solat/solat'
import { AskPlace } from '../solat/AskPlace'
import { Minimap } from './Minimap'
import '../kit/kit.css'
import './WorldScreen.css'
// After the world's own styles: its tokens colour them.
import { Compass, HeroPlate, Purse, Quest, QuickBar } from './Hud'

const MadinahWorld = lazy(() => import('../../world/madinah/MadinahWorld'))
const KotaWorld = lazy(() => import('../../world/kota/KotaWorld'))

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
  const shown = useSetting('areaNames')
  if (!zone || !ready || !shown) return null
  // A new key restarts the CSS animation (in, hold, out) for each area entered.
  return (
    <div key={zone} className="world__banner" aria-live="polite">
      <span className="world__banner-rule" aria-hidden="true" />
      <h2>{t(`world.areas.${zone}`)}</h2>
      {(zone === 'masjid' || isMosque(zone)) && <p>{t('world.areaNote.masjid')}</p>}
      {zone === 'baqi' && <p>{t('world.areaNote.baqi')}</p>}
      <span className="world__banner-rule" aria-hidden="true" />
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
  // Taken off the screen under the thumb (a panel opened with the other hand): the walk ends with it.
  useEffect(() => () => setStick(0, 0), [])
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
  // It leaves the screen while a panel is open, and comes back as it was.
  const [on, setOn] = useState(() => input.stickRun)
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
  const place = usePlace((s) => s.place)
  const known = useMisi((s) => s.status === 'ready' || s.status === 'local')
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
      useAppStore.getState().enter()
    }, 350)
    return () => window.clearTimeout(id)
  }, [finished])
  if (done) return null
  return (
    <div className="world__loading" data-fading={finished}>
      <img src="/brand/rawi-logo.webp" alt="" />
      <p className="world__loading-title">{known ? t('world.loading', { city: t(`world.cities.${place}`) }) : ' '}</p>
      <div className="world__bar" role="progressbar" aria-valuenow={Math.round(shown)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ transform: `scaleX(${shown / 100})` }} />
      </div>
      <p className="world__loading-hint">{known ? t('world.loadingHint', { city: t(`world.cities.${place}`) }) : ' '}</p>
    </div>
  )
}

/** What went wrong, trying it again, and the way back: to the map, where another city can be chosen, or to the menu. */
function Problem({ message, retry = () => window.location.reload(), toMap = true }: { message: string; retry?: () => void; toMap?: boolean }) {
  const { t } = useTranslation()
  const { showMenu, showPeta } = useAppStore()
  return (
    <div className="world__problem" role="alert">
      <p>{message}</p>
      <div>
        <button className="world__chip" onClick={retry}>
          {t('world.retry')}
        </button>
        <button className="world__chip" onClick={toMap ? showPeta : showMenu}>
          <BackIcon />
          {t(toMap ? 'world.travel.touch' : 'world.back')}
        </button>
      </div>
    </div>
  )
}

export function WorldScreen() {
  const { t } = useTranslation()
  const showPeta = useAppStore((s) => s.showPeta)
  const assetError = useWorld((s) => s.assetError)
  const [webgl] = useState(hasWebGL)
  const [touch] = useState(isTouch)
  const [hint, setHint] = useState(true)
  const opened = useWorldReady((s) => s.opened)
  const panel = useBab1((s) => s.panel)
  useBab1Session()
  useMisiKeys()
  useBab1Keys()
  const reading = useMisi((s) => s.panel !== null)
  // Which city the character was in comes first; then that one world is fetched. Known once is known for
  // good: reading the journey again (an account just made, say) does not take the world away.
  const loaded = useMisi((s) => s.status === 'ready' || s.status === 'local')
  const [known, setKnown] = useState(loaded)
  if (loaded && !known) setKnown(true)

  const settings = useSettings((s) => s.page !== null)
  const prayer = useSolat((s) => s.call !== null)
  const { compass, quest, controlHint, hudSize, hudAlpha } = useSettings((s) => s.now)
  const { place, open, city, visit, failed, travel } = usePlace()

  // Esc opens Tetapan (the way back to the menu is in there); while the city is still loading it goes back to the map.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Held down, the key would open Tetapan and close it again and again.
      if (e.key !== 'Escape' || e.repeat || covered()) return
      if (useWorldReady.getState().opened) useSettings.getState().open()
      else showPeta()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showPeta])
  // Leaving for the map or the menu closes what was being read; the journey itself stays with the map.
  useEffect(() => () => void (useMisi.getState().panel && useMisi.getState().close()), [])
  // The traveller waits while the settings are read, and while a prayer that has come in is spoken of.
  useEffect(() => {
    setPaused(settings, 'settings')
    return () => setPaused(false, 'settings')
  }, [settings])
  useEffect(() => {
    setPaused(prayer, 'prayer')
    return () => setPaused(false, 'prayer')
  }, [prayer])
  // The controls are told for nine seconds, counted from when the city can be seen.
  useEffect(() => {
    if (!opened) return
    const id = window.setTimeout(() => setHint(false), 9000)
    return () => window.clearTimeout(id)
  }, [opened])

  if (!webgl) {
    return (
      <div className="world">
        <Problem message={t('world.webglError')} toMap={false} />
      </div>
    )
  }

  return (
    <div className="world">
      {/* Whatever goes wrong in the 3D world, the page stays and says so. */}
      <AssetBoundary key={visit}>
        <Suspense fallback={null}>{open && known && (city ? <KotaWorld city={city} /> : <MadinahWorld />)}</Suspense>
      </AssetBoundary>
      <div className="world__hud kit" style={{ '--hud-size': hudSize / 100, '--hud-alpha': hudAlpha / 100 } as CSSProperties}>
        <HeroPlate />
        <ShoeChip />
        {compass && <Compass />}
        <Purse />
        {quest && <Quest />}
        <QuickBar />
        <Minimap />
        <AreaBanner />
        <DoorPrompt touch={touch} />
        <MountPrompt touch={touch} />
        <MountNotice />
        <ShoePrompt touch={touch} />
        <ShoeNotice />
        <Bab1Prompt touch={touch} />
        <MisiPrompt touch={touch} />
        <Bab1Toast />
        {!reading && panel === null && <TawafHud />}
        <p className="world__hint" data-show={hint && controlHint}>
          {touch ? t('world.hintTouch') : t('world.hintKeys')}
        </p>
        {/* While a panel is open the traveller stands still: no joystick under it. */}
        {touch && panel === null && !reading && (
          <>
            <Joystick />
            <RunButton />
          </>
        )}
        <Bab1Panels />
        <MisiPanels />
        <SleepFade />
      </div>
      <Loading key={visit} />
      <AskPlace />
      {(assetError || failed) && (failed ? <Problem message={t('world.cityError')} retry={() => void travel(place)} /> : <Problem message={t(assetError?.includes('/watak/') ? 'world.assetError' : 'world.cityError')} />)}
    </div>
  )
}
