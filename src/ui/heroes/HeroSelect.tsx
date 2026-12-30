import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../../app/store'
import { heroesModule, useSession } from '../../app/session'
import { HERO_IDS, MADINAH_RECORDS, type HeroId } from '../../firebase/heroes'
import { LanguageSwitcher } from '../LanguageSwitcher'
import { GATE_FAR_MODEL, MASJID_MODEL } from '../../world/madinah/masjid'
import { ArrowIcon, PlayIcon, TurnIcon } from '../icons'
import { Muka } from '../kit/Muka'
import '../kit/kit.css'
import '../MainMenu.css'
import './HeroSelect.css'

const HeroStage = lazy(() => import('../../world/HeroStage'))

/** The courtyard where a player chooses who to travel as. */
export function HeroSelect() {
  const { t, i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const heroes = useSession((s) => s.heroes)
  const uid = useSession((s) => s.account?.uid)
  const { showMenu, showPrologue } = useAppStore()
  const [selected, setSelected] = useState<HeroId>(() => heroes?.[0]?.id ?? 'hamzah')
  const [state, setState] = useState<'idle' | 'working' | 'error'>('idle')

  /** The chosen one's turn on the platform (radians), changed by the stage's drag and the buttons. */
  const spin = useRef({ goal: 0 })
  const turnBy = useCallback((radians: number) => {
    spin.current.goal += radians
  }, [])
  /** The stage fades in when its masjid is loaded, or after a while on a slow line. */
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  useEffect(() => {
    const id = window.setTimeout(onReady, 6_000)
    return () => window.clearTimeout(id)
  }, [onReady])
  // The world's largest models come in quietly once this screen is up, so the way into Madinah stays short.
  useEffect(() => {
    if (!ready) return
    for (const href of [MASJID_MODEL, GATE_FAR_MODEL]) {
      if (document.head.querySelector(`link[href="${href}"]`)) continue
      document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', as: 'fetch', crossOrigin: 'anonymous', href }))
    }
  }, [ready])
  // Whoever is chosen next starts facing the player.
  useEffect(() => {
    spin.current.goal = 0
  }, [selected])

  const save = heroes?.find((h) => h.id === selected) ?? null
  const name = t(`hero.${selected}.name`)

  const move = useCallback((step: number) => {
    setSelected((id) => HERO_IDS[(HERO_IDS.indexOf(id) + step + HERO_IDS.length) % HERO_IDS.length])
    setState('idle')
  }, [])

  const choose = useCallback(async () => {
    if (!uid || state === 'working') return
    setState('working')
    try {
      const m = await heroesModule()
      if (save) {
        await m.playHero(uid, selected)
        await useSession.getState().refreshHeroes()
        useAppStore.getState().showPeta()
      } else {
        await m.startHero(uid, selected)
        await useSession.getState().refreshHeroes()
        showPrologue(selected)
      }
    } catch {
      setState('error')
    }
  }, [uid, state, save, selected, showPrologue])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('.lang')) return
      // The figures stand left to right on the screen, whichever way the words run.
      if (e.key === 'ArrowRight') move(rtl ? -1 : 1)
      else if (e.key === 'ArrowLeft') move(rtl ? 1 : -1)
      else if (e.key === 'Escape') showMenu()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [move, rtl, showMenu])

  return (
    <div className="heroes kit">
      <div className={'heroes__stage' + (ready ? ' heroes__stage--ready' : '')} aria-hidden="true">
        <Suspense fallback={null}>
          <HeroStage heroes={HERO_IDS} selected={selected} rtl={rtl} spin={spin} onTurn={turnBy} onReady={onReady} onPick={(id) => { setSelected(id); setState('idle') }} />
        </Suspense>
      </div>

      <header className="heroes__top">
        <button className="heroes__back" onClick={showMenu} aria-label={t('heroSelect.back')}>
          <ArrowIcon className="heroes__back-icon" />
          <span className="heroes__back-label">{t('heroSelect.back')}</span>
        </button>
        <LanguageSwitcher />
      </header>

      <div className="heroes__turn" role="group" aria-label={t('heroSelect.turnHint')}>
        <button className="heroes__turn-button" onClick={() => turnBy(-Math.PI / 4)} aria-label={t('heroSelect.turnLeft')}>
          <TurnIcon />
        </button>
        <span className="heroes__turn-hint">{t('heroSelect.turnHint')}</span>
        <button className="heroes__turn-button heroes__turn-button--right" onClick={() => turnBy(Math.PI / 4)} aria-label={t('heroSelect.turnRight')}>
          <TurnIcon />
        </button>
      </div>

      <section className="heroes__panel" aria-labelledby="heroes-title">
        <h1 id="heroes-title" className="heroes__title gilt">{t('heroSelect.title')}</h1>
        <p className="heroes__subtitle">{t('heroSelect.subtitle')}</p>

        <div className="heroes__tabs" role="radiogroup" aria-label={t('heroSelect.title')}>
          {HERO_IDS.map((id) => (
            <button
              key={id}
              role="radio"
              aria-checked={id === selected}
              className="heroes__tab"
              onClick={() => { setSelected(id); setState('idle') }}
            >
              <Muka hero={id} />
              <span>{t(`hero.${id}.name`)}</span>
              {heroes?.some((h) => h.id === id) && <span className="heroes__dot" aria-hidden="true" />}
            </button>
          ))}
        </div>

        <article className="heroes__card ticket" aria-live="polite">
          <h2 className="heroes__name">{name}</h2>
          <p className="heroes__facts">
            {t('heroSelect.age', { age: t(`hero.${selected}.age`) })} · {t('heroSelect.from', { place: t(`hero.${selected}.place`) })}
          </p>
          <p className="heroes__role">{t(`hero.${selected}.role`)}</p>
          <blockquote className="heroes__tagline">{t(`hero.${selected}.tagline`)}</blockquote>
          <p className={'heroes__status' + (save ? ' heroes__status--on' : '')}>
            {save ? t('heroSelect.started', { n: save.madinahRecords, total: MADINAH_RECORDS }) : t('heroSelect.fresh')}
          </p>
        </article>

        <button className="menu__cta heroes__cta" onClick={choose} disabled={state === 'working' || !uid}>
          <span className="menu__cta-icon"><PlayIcon /></span>
          <span className="menu__cta-label">{state === 'working' ? t('heroSelect.working') : t(save ? 'heroSelect.continue' : 'heroSelect.start', { name })}</span>
          <ArrowIcon className="menu__cta-arrow" />
        </button>
        {state === 'error' && <p className="heroes__error" role="alert">{t('heroSelect.error')}</p>}
      </section>
    </div>
  )
}
