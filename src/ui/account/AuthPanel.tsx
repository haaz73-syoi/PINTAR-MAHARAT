import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { accountModule, useSession } from '../../app/session'
import { GoogleIcon, UserIcon } from '../icons'
import { useAction } from './useAction'
import './Account.css'

type Mode = 'signIn' | 'register'

export function AuthPanel() {
  const { t } = useTranslation()
  const isGuest = useSession((s) => s.status === 'guest')
  const [mode, setMode] = useState<Mode>(isGuest ? 'register' : 'signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const { busy, error, setError, run } = useAction()
  const id = useId()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setNotice(null)
    void run(async () => {
      const mod = await accountModule()
      if (mode === 'register') await mod.registerWithEmail(email.trim(), password)
      else await mod.signInWithEmail(email.trim(), password)
    })
  }

  const forgot = () => {
    setNotice(null)
    if (!email.trim()) return setError(t('auth.resetNeedsEmail'))
    void run(async () => {
      await (await accountModule()).sendPasswordReset(email.trim())
      setNotice(t('auth.resetSent', { email: '⁨' + email.trim() + '⁩' }))
    })
  }

  return (
    <div className="account">
      <h2 id="dialog-title" className="dialog__title">{t('auth.title')}</h2>
      <p className="account__lead">{t('auth.subtitle')}</p>

      <button
        type="button"
        className="account__google"
        disabled={busy}
        onClick={() => void run(async () => (await accountModule()).signInWithGoogle())}
      >
        <GoogleIcon className="account__google-icon" />
        {t('auth.google')}
      </button>

      <p className="account__or">
        <span>{t('auth.or')}</span>
      </p>

      <div className="account__tabs" role="tablist">
        {(['signIn', 'register'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            id={`${id}-${m}`}
            aria-selected={mode === m}
            aria-controls={`${id}-form`}
            className="account__tab"
            onClick={() => {
              setMode(m)
              setError(null)
              setNotice(null)
            }}
          >
            {t(m === 'signIn' ? 'auth.tabSignIn' : 'auth.tabRegister')}
          </button>
        ))}
      </div>

      <form id={`${id}-form`} role="tabpanel" aria-labelledby={`${id}-${mode}`} className="account__form" onSubmit={submit}>
        <label className="account__field">
          <span>{t('auth.email')}</span>
          <input
            type="email"
            dir="ltr"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="account__field">
          <span>{t('auth.password')}</span>
          <input
            type="password"
            dir="ltr"
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {mode === 'register' && <small>{t('auth.passwordHint')}</small>}
        </label>

        {error && <p className="account__error" role="alert">{error}</p>}
        {notice && <p className="account__notice" role="status">{notice}</p>}

        <button type="submit" className="account__primary" disabled={busy}>
          {busy ? t('auth.working') : t(mode === 'register' ? 'auth.register' : 'auth.signIn')}
        </button>
        {mode === 'signIn' && (
          <button type="button" className="account__text" onClick={forgot} disabled={busy}>
            {t('auth.forgot')}
          </button>
        )}
      </form>

      {!isGuest && (
        <div className="account__guest">
          <button
            type="button"
            className="account__secondary"
            disabled={busy}
            onClick={() => void run(async () => (await accountModule()).playAsGuest())}
          >
            <UserIcon />
            {t('auth.guest')}
          </button>
          <small>{t('auth.guestNote')}</small>
        </div>
      )}
    </div>
  )
}
