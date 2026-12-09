import { useTranslation } from 'react-i18next'
import { useAppStore } from '../app/store'
import { LanguageSwitcher } from './LanguageSwitcher'
import './MainMenu.css'

export function MainMenu() {
  const { t } = useTranslation()
  const openDialog = useAppStore((s) => s.openDialog)

  return (
    <main className="menu">
      <header className="menu__top">
        <LanguageSwitcher />
      </header>

      <section className="menu__body">
        <h1 className="menu__title">
          <span className="menu__title-arabic arabic" lang="ar" dir="rtl">
            {t('menu.titleArabic')}
          </span>
          <span className="menu__title-latin">RAWI</span>
        </h1>
        <p className="menu__tagline">{t('menu.tagline')}</p>

        <nav className="menu__actions">
          <button className="menu__action menu__action--primary" onClick={() => openDialog('comingSoon')}>
            {t('menu.start')}
          </button>
          <button className="menu__action" onClick={() => openDialog('howTo')}>
            {t('menu.howToPlay')}
          </button>
        </nav>
      </section>
    </main>
  )
}
