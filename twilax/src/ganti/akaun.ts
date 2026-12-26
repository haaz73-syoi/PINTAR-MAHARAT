/*
 * In place of src/firebase/account.ts. Twilax has the players' accounts, and a game there may not have a
 * login of its own: whoever plays is a full player, without a name, a form or a class being asked for.
 */
import type * as Asal from '../../../src/firebase/account'

const PLAYER: Asal.Account = { uid: 'twilax', email: null, isGuest: false, needsVerify: false }

export const setEmailLanguage: typeof Asal.setEmailLanguage = () => undefined
export const watchAccount = (tell: (account: Asal.Account | null) => void) => void tell(PLAYER)
/** There has to be a profile for the seven cities to be open; nothing shows it here. */
export const loadProfile: typeof Asal.loadProfile = async () => ({ name: '', form: 1, className: '', language: 'ms' })
export const checkVerified = async () => true
