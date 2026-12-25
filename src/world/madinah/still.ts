import { useSettings } from '../../app/settings'
import { useSolat } from '../../solat/solat'

/** Nothing moves in the world while Tetapan is open or a prayer has come in: it is neither drawn nor heard. */
export function useStill() {
  const reading = useSettings((s) => s.page !== null)
  const prayer = useSolat((s) => s.call !== null)
  return reading || prayer
}
