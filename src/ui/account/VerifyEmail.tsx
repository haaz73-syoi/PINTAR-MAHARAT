import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { accountModule, useSession } from '../../app/session'
import { MailIcon } from '../icons'
import { useAction } from './useAction'
import './Account.css'

export function VerifyEmail() {
  const { t } = useTranslation()
  const email = useSession((s) => s.account?.email ?? '')
  const refresh = useSession((s) => s.refresh)
  const [notice, setNotice] = useState<string | null>(null)
  const { busy, error, setError, run } = useAction()

  const done = () => {
    setNotice(null)
    void run(async () => {
      await refresh()
      if (useSession.getState().status === 'needsVerify') setError(t('verify.notYet'))
    })
  }

  const resend = () => {
    setNotice(null)
    void run(async () => {
      await (await accountModule()).resendVerification()
      setNotice(t('verify.resent'))
    })
  }

  return (
    <div className="account">
      <MailIcon className="account__badge" />
      <h2 id="dialog-title" className="dialog__title">{t('verify.title')}</h2>
      <p className="account__lead">
        {t('verify.body', { email: '⁨' + email + '⁩' })}
      </p>
      <p className="account__hint">{t('verify.spam')}</p>

      {error && <p className="account__error" role="alert">{error}</p>}
      {notice && <p className="account__notice" role="status">{notice}</p>}

      <div className="account__form">
        <button type="button" className="account__primary" onClick={done} disabled={busy}>
          {busy ? t('auth.working') : t('verify.done')}
        </button>
        <button type="button" className="account__text" onClick={resend} disabled={busy}>
          {t('verify.resend')}
        </button>
      </div>
    </div>
  )
}
