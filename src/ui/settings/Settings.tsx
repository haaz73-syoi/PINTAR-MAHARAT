/*
 * Tetapan: the settings of the whole game, over the main menu or over the world while it waits
 * (docs/TETAPAN-spesifikasi.md). Changes show at once; "Simpan Perubahan" keeps them.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CATEGORIES, hasDefaults, isDirty, lessMotion, toOpener, useSettings, type Category } from '../../app/settings'
import { Piece } from '../kit/Piece'
import { About } from './about'
import { Page } from './pages'
import '../kit/kit.css'
import './Settings.css'

const ICONS: Record<Category, string> = {
  audio: 'i-audio',
  graphics: 'i-grafik',
  controls: 'i-kawalan',
  hud: 'i-hud',
  game: 'i-permainan',
  learning: 'i-pembelajaran',
  language: 'i-bahasa',
  access: 'i-capaian',
  data: 'i-simpanan',
}

// The pieces come with the code, so the screen opens whole.
for (const name of [...Object.values(ICONS), 'latar-tetapan', 'kota', 'perkamen', 'album-senja', 'pembahagi', 'penjuru', 'tombol', 'butang-main', 'khatam', 'k-suara', 'k-main', 'k-sebelum', 'k-seterusnya', 'k-rawak', 'k-ulang', 'k-pilih'])
  new Image().src = `/hud/${name}.webp`

type Said = 'saved' | 'undone' | 'reset'

export function Settings() {
  const { t } = useTranslation()
  const page = useSettings((s) => s.page) ?? 'audio'
  const dirty = useSettings(isDirty)
  const [about, tell] = useState<string | null>(null)
  const [said, setSaid] = useState<{ what: Said; at: number } | null>(null)
  /** Where to go once the question about unsaved changes is answered. */
  const [ask, setAsk] = useState<{ then?: () => void } | null>(null)
  const [closing, setClosing] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLElement>(null)

  const go = useCallback((then?: () => void) => {
    setAsk(null)
    setClosing(true)
    window.setTimeout(
      () => {
        useSettings.getState().close()
        then?.()
      },
      lessMotion() ? 0 : 170,
    )
  }, [])
  const leave = useCallback(
    (then?: () => void) => {
      if (isDirty(useSettings.getState())) setAsk({ then })
      else go(then)
    },
    [go],
  )
  const say = (what: Said) => setSaid({ what, at: performance.now() })
  const save = useCallback(() => {
    useSettings.getState().keep()
    say('saved')
  }, [])
  const turn = (to: Category) => {
    useSettings.getState().turnTo(to)
    tell(null)
    setSaid(null)
    scroll.current?.scrollTo({ top: 0 })
  }

  // The words at the foot stay four seconds.
  useEffect(() => {
    if (!said) return
    const id = window.setTimeout(() => setSaid(null), 4000)
    return () => window.clearTimeout(id)
  }, [said])

  // The screen takes the keys while it is open, and gives them back to the button it was opened from.
  useEffect(() => {
    root.current?.focus({ preventScroll: true })
    return toOpener
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // An account dialog opened from the last page lies on top and has its own keys.
      if (closing || document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (ask) setAsk(null)
        else leave()
      } else if (e.key === 'Enter' && !e.repeat) {
        // A button that does something keeps its own Enter; switches, sliders and pages do not need it.
        if ((e.target as HTMLElement).closest('button:not([role="switch"]):not([role="tab"]), [role="option"]')) return
        e.preventDefault()
        save()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ask, closing, leave, save])

  // Until something is pointed at, the first page speaks of the music, the others of themselves.
  const shown = about ?? (page === 'audio' ? 'volume.music' : null)
  const context = useMemo(() => ({ about: shown, tell }), [shown])
  const title = t(shown ? `settings.${shown}.label` : `settings.category.${page}`)
  const words = t(shown ? `settings.${shown}.info` : `settings.about.${page}`)

  /** Up and down through the pages. */
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = CATEGORIES.indexOf(page)
    const on = document.documentElement.dir === 'rtl' ? -1 : 1
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, ArrowRight: i + on, ArrowLeft: i - on, Home: 0, End: CATEGORIES.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const next = CATEGORIES[(to + CATEGORIES.length) % CATEGORIES.length]
    turn(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  return (
    <div
      ref={root}
      className="settings kit"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      tabIndex={-1}
      data-closing={closing}
      onClick={(e) => {
        // After a click the keys belong to the screen again, so ENTER saves.
        if (e.detail > 0 && (e.target as Element).closest('button') && !(e.target as Element).closest('.picker, .settings__ask')) root.current?.focus({ preventScroll: true })
      }}
    >
      <div className="settings__panel" inert={ask !== null}>
        <span className="settings__leather" aria-hidden="true">
          <Piece name="penjuru" />
          <Piece name="penjuru" />
          <Piece name="penjuru" />
          <Piece name="penjuru" />
        </span>

        <header className="settings__head">
          <span className="settings__logo">
            <img src="/brand/rawi-logo.webp" alt="RAWI" draggable={false} />
          </span>
          <h2 id="settings-title" className="gilt">
            {t('settings.title')}
          </h2>
          <Piece name="pembahagi" className="settings__rule" />
        </header>

        <div className="settings__side" role="tablist" aria-orientation="vertical" aria-label={t('settings.categories')} onKeyDown={onTabKey}>
          {CATEGORIES.map((c) => (
            <button key={c} type="button" id={`tab-${c}`} className="tab" role="tab" aria-selected={c === page} aria-controls="settings-page" tabIndex={c === page ? 0 : -1} title={t(`settings.category.${c}`)} onClick={() => turn(c)}>
              <Piece name={ICONS[c]} />
              <span>{t(`settings.category.${c}`)}</span>
              <Piece name="khatam" className="tab__star" />
            </button>
          ))}
        </div>

        <main ref={scroll} className="settings__page" id="settings-page" role="tabpanel" aria-labelledby={`tab-${page}`}>
          <div key={page} className="settings__sheet">
            <About.Provider value={context}>
              <Page page={page} leave={leave} />
            </About.Provider>
          </div>
        </main>

        <aside className="settings__info" aria-live="polite">
          <Piece name="kota" className="settings__city" />
          <div className="settings__scroll">
            <h3>{title}</h3>
            <Piece name="hujung" />
            <p>{words}</p>
          </div>
        </aside>

        <footer className="settings__foot">
          <button type="button" className="foot-button" onClick={() => leave()}>
            {t('settings.foot.back')}
            <kbd className="badge">ESC</kbd>
          </button>
          <p className="settings__said" role="status">
            {said && t(`settings.said.${said.what}`)}
          </p>
          {/* On a phone there is no room for the parchment: its words stand here. */}
          <p className="settings__tip" aria-hidden="true">
            {words}
          </p>
          <button
            type="button"
            className="foot-button"
            disabled={!hasDefaults(page)}
            onClick={() => {
              useSettings.getState().reset(page)
              say('reset')
            }}
          >
            {t('settings.foot.reset')}
          </button>
          <button
            type="button"
            className="foot-button"
            disabled={!dirty}
            onClick={() => {
              useSettings.getState().undo()
              say('undone')
            }}
          >
            {t('settings.foot.cancel')}
          </button>
          <button type="button" className="foot-button foot-button--main" onClick={save}>
            {t('settings.foot.save')}
            <kbd className="badge">ENTER</kbd>
          </button>
        </footer>
      </div>

      {ask && (
        <div className="settings__ask" role="alertdialog" aria-modal="true" aria-labelledby="ask-title" aria-describedby="ask-words">
          <div className="sheet">
            <Piece name="khatam" />
            <h3 id="ask-title">{t('settings.ask.title')}</h3>
            <p id="ask-words">{t('settings.ask.body')}</p>
            <button
              type="button"
              className="foot-button foot-button--main"
              autoFocus
              onClick={() => {
                useSettings.getState().keep()
                go(ask.then)
              }}
            >
              {t('settings.ask.save')}
            </button>
            <button type="button" className="foot-button" onClick={() => go(ask.then)}>
              {t('settings.ask.drop')}
            </button>
            <button type="button" className="foot-button" onClick={() => setAsk(null)}>
              {t('settings.ask.stay')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
