import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppStore, type Dialog } from '../app/store'
import { useSession } from '../app/session'
import { useJourney } from '../app/journey'
import { AuthPanel } from './account/AuthPanel'
import { VerifyEmail } from './account/VerifyEmail'
import { ProfileForm } from './account/ProfileForm'
import { CloseIcon } from './icons'
import { Kekunci } from './kit/Kekunci'
import { Piece } from './kit/Piece'
import './kit/kit.css'
import './Dialogs.css'

/** What each dialog is called, and the drawn piece beside its name. */
const HEAD: Record<Exclude<Dialog, 'none'>, [title: string, piece: string]> = {
  howTo: ['howTo.title', 'i-kawalan'],
  auth: ['auth.title', 'gulungan'],
  verify: ['verify.title', 'gulungan'],
  profile: ['profile.title', 'kitab-emas'],
}

/** The dialogs before and around the game: a sheet of leather, as in Tetapan and on the journey. */
export function Dialogs() {
  const { t } = useTranslation()
  const dialog = useAppStore((s) => s.dialog)
  const closeDialog = useAppStore((s) => s.closeDialog)
  const ref = useRef<HTMLDialogElement>(null)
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
      className={'dialog kit dialog--' + dialog}
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      aria-labelledby="dialog-title"
    >
      {dialog !== 'none' && (
        <div className="dialog__sheet ticket">
          <header className="dialog__head">
            <Piece name={HEAD[dialog][1]} />
            <h2 id="dialog-title" className="gilt">
              {t(HEAD[dialog][0])}
            </h2>
            <button type="button" className="dialog__close" onClick={close} aria-label={t('menu.close')}>
              <CloseIcon />
            </button>
          </header>
          <div className="dialog__body">
            {dialog === 'howTo' && <Kekunci />}
            {dialog === 'auth' && <AuthPanel />}
            {dialog === 'verify' && <VerifyEmail />}
            {dialog === 'profile' && <ProfileForm />}
          </div>
        </div>
      )}
    </dialog>
  )
}
