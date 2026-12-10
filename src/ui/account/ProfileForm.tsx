import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { accountModule, useSession } from '../../app/session'
import type { Form, Profile } from '../../firebase/account'
import { LANGUAGES, type Language } from '../../i18n'
import { useAction } from './useAction'
import './Account.css'

const FORMS: Form[] = [1, 2, 3, 4, 5]

export function ProfileForm() {
  const { t, i18n } = useTranslation()
  const uid = useSession((s) => s.account?.uid)
  const existing = useSession((s) => s.profile)
  const setProfile = useSession((s) => s.setProfile)
  const [name, setName] = useState(existing?.name ?? '')
  const [form, setForm] = useState<string>(existing ? String(existing.form) : '')
  const [className, setClassName] = useState(existing?.className ?? '')
  const { busy, error, setError, run } = useAction()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const squeeze = (s: string) => s.trim().replace(/\s+/g, ' ')
    if (squeeze(name).length < 2) return setError(t('profile.needName'))
    if (!form) return setError(t('profile.needForm'))
    if (squeeze(className).length < 2) return setError(t('profile.needClass'))
    if (!uid) return
    const language = (LANGUAGES as readonly string[]).includes(i18n.language) ? (i18n.language as Language) : 'ms'
    const profile: Profile = { name, form: Number(form) as Form, className, language }
    void run(async () => {
      const saved = await (await accountModule()).saveProfile(uid, profile, !existing)
      setProfile(saved)
    })
  }

  return (
    <div className="account">
      <h2 id="dialog-title" className="dialog__title">{t('profile.title')}</h2>
      <p className="account__lead">{t('profile.body')}</p>

      <form className="account__form" onSubmit={submit} noValidate>
        <label className="account__field">
          <span>{t('profile.name')}</span>
          <input
            autoComplete="name"
            maxLength={60}
            placeholder={t('profile.namePlaceholder')}
            value={name}
            dir="auto"
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
          />
          <small className="account__certificate">{t('profile.certificateNote')}</small>
        </label>
        <div className="account__row">
          <label className="account__field">
            <span>{t('profile.form')}</span>
            <select value={form} onChange={(e) => {
                setForm(e.target.value)
                setError(null)
              }}>
              <option value="" disabled>
                {t('profile.formChoose')}
              </option>
              {FORMS.map((f) => (
                <option key={f} value={f}>
                  {t('profile.formOption', { form: f })}
                </option>
              ))}
            </select>
          </label>
          <label className="account__field">
            <span>{t('profile.className')}</span>
            <input
              maxLength={40}
              placeholder={t('profile.classPlaceholder')}
              value={className}
              dir="auto"
              onChange={(e) => {
                setClassName(e.target.value)
                setError(null)
              }}
            />
          </label>
        </div>

        {error && <p className="account__error" role="alert">{error}</p>}

        <button type="submit" className="account__primary" disabled={busy}>
          {busy ? t('auth.working') : t('profile.save')}
        </button>
      </form>
    </div>
  )
}
