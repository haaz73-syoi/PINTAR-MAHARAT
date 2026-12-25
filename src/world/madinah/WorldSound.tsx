import { useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { openWorld, prepareWorld, worldSoundState } from '../../audio/world'
import { useMusic } from '../../audio/music'
import { calling } from '../../audio/azan'
import { useBab1 } from './bab1/store'
import { workSound, worldSounds } from './bunyi'
import { useWorldReady } from './ready'
import { useStill } from './still'
import type { Phase } from './worldStore'

/**
 * The ears of the world: it is heard from the moment the loading screen lifts until the traveller
 * leaves, and falls silent while nothing moves in it (Tetapan is open, or a prayer has come in).
 * No music here: only the place itself.
 */
export function WorldSound({ phase }: { phase: Phase }) {
  const opened = useWorldReady((s) => s.opened)
  const still = useStill()

  // Tests ask what is loaded and heard.
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiSound?: object }).__rawiSound = { state: worldSoundState, music: useMusic, calling }
  }, [])

  useEffect(() => {
    openWorld(opened && !still)
    if (opened) prepareWorld()
    return () => openWorld(false)
  }, [opened, still])

  // Work of the hands: water drawn and poured, money changing hands.
  useEffect(
    () =>
      useBab1.subscribe((s, was) => {
        const [now, old] = [s.state, was.state]
        if (now === old || (s.status !== 'ready' && s.status !== 'local') || was.status !== s.status) return
        if (now.water !== old.water && now.water === 'full') workSound('ceduk')
        if (now.water !== old.water && now.water === 'poured') workSound('tuang')
        if (now.dinar !== old.dinar) workSound('duit')
      }),
    [],
  )

  useFrame((_, raw) => {
    if (!opened) return
    worldSounds(Math.min(raw, 0.25), phase)
  })
  return null
}
