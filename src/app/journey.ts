import { useEffect, useRef } from 'react'
import { useAppStore, type Dialog } from './store'
import { heroesModule, useSession, type Journey, type SessionStatus } from './session'

const ACCOUNT_DIALOGS: Dialog[] = ['auth', 'verify', 'profile']

/** The dialog a player needs next, or 'done' when nothing stands in the way. */
function stepFor(status: SessionStatus): Dialog | 'done' | 'wait' {
  switch (status) {
    case 'loading':
      return 'wait'
    case 'signedOut':
      return 'auth'
    case 'needsVerify':
      return 'verify'
    case 'needsProfile':
      return 'profile'
    default:
      return 'done'
  }
}

function finish(journey: Journey) {
  const { closeDialog } = useAppStore.getState()
  useSession.getState().setJourney('none')
  if (journey === 'start') void enterGame()
  else closeDialog()
}

/**
 * Signed in and ready: a player with no journey yet chooses a character;
 * otherwise their most recent journey carries on.
 */
async function enterGame() {
  const app = useAppStore.getState()
  const session = useSession.getState()
  let heroes = session.heroes
  if (!heroes) heroes = await session.refreshHeroes().catch(() => [])
  if (heroes.length === 0) {
    app.showHeroes()
    return
  }
  const uid = session.account?.uid
  if (uid) void heroesModuleSafe().then((m) => m?.playHero(uid, heroes[0].id))
  app.openDialog('comingSoon')
}

async function heroesModuleSafe() {
  try {
    return await heroesModule()
  } catch {
    return null
  }
}

/** "Begin the journey": opens whatever the player still needs, then the game. */
export function beginJourney() {
  const { status, setJourney } = useSession.getState()
  const step = stepFor(status)
  if (step === 'done') return finish('start')
  setJourney('start')
  if (step !== 'wait') useAppStore.getState().openDialog(step)
}

/** From the account chip: sign in, sign up, verify or finish the profile, then back to the menu. */
export function setUpAccount(first?: Dialog) {
  const { status, setJourney } = useSession.getState()
  const step = first ?? stepFor(status)
  if (step === 'done' || step === 'wait') return
  setJourney('setup')
  useAppStore.getState().openDialog(step)
}

/** Moves the player along whenever their account changes during a journey. */
export function useJourney() {
  const status = useSession((s) => s.status)
  const last = useRef(status)

  useEffect(() => {
    if (last.current === status) return
    last.current = status
    let { journey } = useSession.getState()
    // An account dialog that is still open carries on as a setup, even without a journey.
    const dialog = useAppStore.getState().dialog
    if (journey === 'none' && ACCOUNT_DIALOGS.includes(dialog)) journey = 'setup'
    if (journey === 'none') return
    const step = stepFor(status)
    if (step === 'wait') return
    if (step === 'done') finish(journey)
    else useAppStore.getState().openDialog(step)
  }, [status])
}
