import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { openWorld, prepareWorld, worldSoundState } from '../../audio/world'
import { useMusic } from '../../audio/music'
import { AZAN, calling, callToPrayer, endCall, pauseCall } from '../../audio/azan'
import { useSettings } from '../../app/settings'
import { useBab1 } from './bab1/store'
import { calmPlace, workSound, worldSounds } from './bunyi'
import { playerPosition } from './playerState'
import { useWorldReady } from './ready'
import type { Phase } from './worldStore'

/**
 * The ears of the world: it is heard from the moment the loading screen lifts until the traveller
 * leaves, and falls silent while Tetapan is open (nothing moves then). The music follows the same
 * traveller: it stops in the calm places and, unless Tetapan says otherwise, while someone is spoken to.
 */
export function WorldSound({ phase }: { phase: Phase }) {
  const opened = useWorldReady((s) => s.opened)
  const reading = useSettings((s) => s.page !== null)
  const talking = useBab1((s) => s.panel === 'talk')

  // Tests ask what is loaded and heard.
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiSound?: object }).__rawiSound = { state: worldSoundState, music: useMusic, azan: AZAN, calling }
  }, [])

  useEffect(() => {
    openWorld(opened && !reading)
    if (opened) prepareWorld()
    return () => openWorld(false)
  }, [opened, reading])

  useEffect(() => {
    if (!opened) return
    const music = useMusic.getState()
    music.travel(true)
    return () => music.travel(false)
  }, [opened])
  useEffect(() => useMusic.getState().hold('talk', talking), [talking])

  // Sunset brings the call to prayer, once there is a recording of one.
  const was = useRef(phase)
  useEffect(() => {
    if (opened && was.current === 'day' && phase === 'dusk') callToPrayer()
    was.current = phase
  }, [opened, phase])
  useEffect(() => pauseCall(reading), [reading])
  useEffect(() => endCall, [])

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
    const dt = Math.min(raw, 0.25)
    worldSounds(dt, phase)
    useMusic.getState().hold('calm', calling() || calmPlace(playerPosition.x, playerPosition.z))
  })
  return null
}
