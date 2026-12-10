import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../app/store'
import { useSession } from '../app/session'
import { useJourney } from '../app/journey'
import { AuthPanel } from './account/AuthPanel'
import { VerifyEmail } from './account/VerifyEmail'
import { ProfileForm } from './account/ProfileForm'
import './Dialogs.css'

export function Dialogs() {
  const { t } = useTranslation()
  const dialog = useAppStore((s) => s.dialog)
  const closeDialog = useAppStore((s) => s.closeDialog)
  const ref = useRef<HTMLDialogElement>(null)
  const activeHero = useSession((s) => s.heroes?.[0]?.id)
  useJourney()

  // Closing a dialog (Esc, the button, a click outside) also ends any journey under way.
  const close = () => {
    useSession.getState().setJourney('none')
    closeDialog()
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (dialog !== 'none' && !el.open) el.showModal()
    if (dialog === 'none' && el.open) el.close()
  }, [dialog])

  return (
    <dialog
      ref={ref}
      className={'dialog dialog--' + dialog}
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      aria-labelledby="dialog-title"
    >
      {dialog === 'howTo' && (
        <>
          <h2 id="dialog-title" className="dialog__title">{t('howTo.title')}</h2>
          <ul className="dialog__list">
            <li>{t('howTo.move')}</li>
            <li>{t('howTo.look')}</li>
            <li>{t('howTo.interact')}</li>
            <li>{t('howTo.journal')}</li>
          </ul>
        </>
      )}
      {dialog === 'comingSoon' && (
        <>
          <h2 id="dialog-title" className="dialog__title">{t('menu.start')}</h2>
          <p>{activeHero ? t('menu2.comingSoonHero', { name: t(`hero.${activeHero}.name`) }) : t('menu.comingSoon')}</p>
        </>
      )}
      {dialog === 'auth' && <AuthPanel />}
      {dialog === 'verify' && <VerifyEmail />}
      {dialog === 'profile' && <ProfileForm />}
      <button className="dialog__close" onClick={close}>
        {t('menu.close')}
      </button>
    </dialog>
  )
}
