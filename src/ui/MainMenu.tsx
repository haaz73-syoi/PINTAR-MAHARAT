import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../app/store'
import { useSession } from '../app/session'
import { useSettings } from '../app/settings'
import { LanguageSwitcher } from './LanguageSwitcher'
import { UserChip } from './account/UserChip'
import { beginJourney } from '../app/journey'
import { ArrowIcon, BookIcon, GearIcon, PlayIcon, UserIcon } from './icons'
import './MainMenu.css'

export function MainMenu() {
  const { t } = useTranslation()
  const openDialog = useAppStore((s) => s.openDialog)
  const showHeroes = useAppStore((s) => s.showHeroes)
  const canChoose = useSession((s) => (s.status === 'guest' || s.status === 'ready') && !!s.heroes?.length)

  // The next screen is always the choice of traveller: its court and figures load while the menu is read.
  useEffect(() => {
    const load = () => {
      void import('../world/HeroStage')
      void import('./settings/Settings')
    }
    if (!('requestIdleCallback' in window)) {
      const id = setTimeout(load, 2500)
      return () => clearTimeout(id)
    }
    const id = requestIdleCallback(load, { timeout: 4000 })
    return () => cancelIdleCallback(id)
  }, [])

  return (
    <main className="menu">
      <header className="menu__top">
        <UserChip />
        <LanguageSwitcher />
      </header>

      <section className="menu__body">
        <h1 className="menu__title">
          <img
            className="menu__logo"
            src="/brand/rawi-logo.webp"
            alt="RAWI: Routes Across the World of Isnad"
            width={1720}
            height={640}
            fetchPriority="high"
          />
        </h1>
        <p className="menu__tagline">{t('menu.tagline')}</p>

        <nav className="menu__actions">
          <button className="menu__cta" onClick={beginJourney}>
            <span className="menu__cta-icon">
              <PlayIcon />
            </span>
            <span className="menu__cta-label">{t('menu.start')}</span>
            <ArrowIcon className="menu__cta-arrow" />
          </button>
          {canChoose && (
            <button className="menu__link" onClick={showHeroes}>
              <UserIcon className="menu__link-icon" />
              {t('menu2.heroes')}
            </button>
          )}
          <button className="menu__link" onClick={() => openDialog('howTo')}>
            <BookIcon className="menu__link-icon" />
            {t('menu.howToPlay')}
          </button>
          <button className="menu__link" onClick={() => useSettings.getState().open()}>
            <GearIcon className="menu__link-icon" />
            {t('menu.settings')}
          </button>
        </nav>
      </section>
    </main>
  )
}
