import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../app/store'
import './Dialogs.css'

export function Dialogs() {
  const { t } = useTranslation()
  const dialog = useAppStore((s) => s.dialog)
  const closeDialog = useAppStore((s) => s.closeDialog)
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (dialog !== 'none' && !el.open) el.showModal()
    if (dialog === 'none' && el.open) el.close()
  }, [dialog])

  return (
    <dialog
      ref={ref}
      className="dialog"
      onClose={closeDialog}
      onClick={(e) => e.target === ref.current && closeDialog()}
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
          <p>{t('menu.comingSoon')}</p>
        </>
      )}
      <button className="dialog__close" onClick={closeDialog}>
        {t('menu.close')}
      </button>
    </dialog>
  )
}
