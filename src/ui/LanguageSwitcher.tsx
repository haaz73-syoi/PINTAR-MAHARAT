import { useTranslation } from 'react-i18next'
import { LANGUAGES, type Language } from '../i18n'
import ms from '../i18n/ms.json'
import en from '../i18n/en.json'
import ar from '../i18n/ar.json'
import './LanguageSwitcher.css'

// Each language is named in its own script, so a reader can always find theirs.
const NATIVE_NAMES: Record<Language, string> = {
  ms: ms.meta.languageName,
  en: en.meta.languageName,
  ar: ar.meta.languageName,
}

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()

  return (
    <div className="lang" role="radiogroup" aria-label={t('menu.language')}>
      {LANGUAGES.map((lang) => (
        <button
          key={lang}
          role="radio"
          aria-checked={i18n.language === lang}
          lang={lang}
          className={'lang__option' + (lang === 'ar' ? ' arabic' : '')}
          onClick={() => i18n.changeLanguage(lang)}
        >
          {NATIVE_NAMES[lang]}
        </button>
      ))}
    </div>
  )
}
