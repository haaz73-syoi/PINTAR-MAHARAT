import { useSettings } from '../../app/settings'
import { useSolat } from '../../solat/solat'
import { useMisi } from '../misi/store'

/** Panels that take the whole screen, some with a picture of their own to draw. */
const PENUH = new Set(['rantau', 'meja', 'tasmi', 'jurnal'])

/** Nothing moves in the world while Tetapan is open or a prayer has come in: it is neither drawn nor heard. */
export function useStill() {
  const reading = useSettings((s) => s.page !== null)
  const prayer = useSolat((s) => s.call !== null)
  return reading || prayer
}
/** Behind a full page of the journey the world is still heard, but the device draws only the page. */
export function useUndrawn() {
  const still = useStill()
  const page = useMisi((s) => s.panel !== null && PENUH.has(s.panel.kind))
  return still || page
}
