import { useTranslation } from 'react-i18next'
import { accountModule, useSession } from '../../app/session'
import { setUpAccount } from '../../app/journey'
import { UserIcon } from '../icons'
import './UserChip.css'

/** Who is playing, shown in the menu's top corner, with the one action they need next. */
export function UserChip() {
  const { t } = useTranslation()
  const status = useSession((s) => s.status)
  const profile = useSession((s) => s.profile)

  if (status === 'loading') return <div className="chip chip--loading" aria-hidden="true" />

  const signOut = () => void accountModule().then((m) => m.signOut())

  if (status === 'signedOut') {
    return (
      <button type="button" className="chip chip--button" onClick={() => setUpAccount()}>
        <UserIcon className="chip__icon" />
        <span className="chip__name">{t('chip.signIn')}</span>
      </button>
    )
  }

  let name: string
  let detail: string | null = null
  let action: { label: string; go: () => void } | null = null

  if (status === 'guest') {
    name = t('chip.guest')
    action = { label: t('chip.guestAction'), go: () => setUpAccount('auth') }
  } else if (status === 'needsVerify') {
    name = t('chip.verify')
    action = { label: t('chip.verifyAction'), go: () => setUpAccount() }
  } else if (status === 'needsProfile') {
    name = t('chip.profile')
    action = { label: t('chip.profileAction'), go: () => setUpAccount() }
  } else {
    name = profile?.name ?? ''
    detail = profile ? `${t('chip.formShort', { form: profile.form })} ⁨${profile.className}⁩` : null
  }

  return (
    <div className="chip" role="group" aria-label={name}>
      <UserIcon className="chip__icon" />
      <span className="chip__text">
        <span className="chip__name">{name}</span>
        {detail && <span className="chip__detail">{detail}</span>}
      </span>
      {action && (
        <button type="button" className="chip__action" onClick={action.go}>
          {action.label}
        </button>
      )}
      {status !== 'guest' && (
        <button type="button" className="chip__signout" onClick={signOut}>
          {t('chip.signOut')}
        </button>
      )}
    </div>
  )
}
