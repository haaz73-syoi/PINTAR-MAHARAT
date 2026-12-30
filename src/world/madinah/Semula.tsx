import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'

/**
 * While a full page stands before it the world is not drawn (still.ts), and a canvas that changes its size is wiped:
 * after a turned phone or a resized window the page would stand before an empty blue. So: one picture more, then rest.
 */
export function Semula() {
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const get = useThree((s) => s.get)
  const lalu = useRef(size)
  const tajam = useRef(dpr)
  useEffect(() => {
    if (lalu.current === size && tajam.current === dpr) return
    lalu.current = size
    tajam.current = dpr
    const s = get()
    if (s.frameloop === 'never') s.advance(s.clock.elapsedTime + 1 / 60)
  }, [size, dpr, get])
  return null
}
