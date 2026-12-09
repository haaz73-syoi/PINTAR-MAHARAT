import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ms from './ms.json'
import en from './en.json'
import ar from './ar.json'

export const LANGUAGES = ['ms', 'en', 'ar'] as const
export type Language = (typeof LANGUAGES)[number]

const STORAGE_KEY = 'rawi.language'

function initialLanguage(): Language {
  const saved = localStorage.getItem(STORAGE_KEY)
  return (LANGUAGES as readonly string[]).includes(saved ?? '') ? (saved as Language) : 'ms'
}

/** Arabic is written right-to-left; the whole interface mirrors with it. */
export function directionOf(lang: Language): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr'
}

function applyToDocument(lang: Language) {
  document.documentElement.lang = lang
  document.documentElement.dir = directionOf(lang)
}

i18n.use(initReactI18next).init({
  resources: { ms: { translation: ms }, en: { translation: en }, ar: { translation: ar } },
  lng: initialLanguage(),
  fallbackLng: 'ms',
  interpolation: { escapeValue: false },
})

applyToDocument(i18n.language as Language)

i18n.on('languageChanged', (lang) => {
  applyToDocument(lang as Language)
  localStorage.setItem(STORAGE_KEY, lang)
})

export default i18n
