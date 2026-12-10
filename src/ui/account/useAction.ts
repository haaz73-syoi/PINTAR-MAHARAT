import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { accountModule } from '../../app/session'

/** Runs an account action with a busy flag and a friendly error message. */
export function useAction() {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (e) {
      const key = (await accountModule()).errorKey(e)
      if (key) setError(t('authError.' + key))
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, setError, run }
}
