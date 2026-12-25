import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { usePlace } from '../../app/place'
import { EXTRA_SOLIDS } from '../madinah/collide'
import { input } from '../madinah/input'
import { PORTAL, type Box } from '../madinah/layout'
import { questNear, questWins, ride } from '../madinah/mounts'
import { playerLevel, playerPosition } from '../madinah/playerState'
import { Papan } from './Papan'
import { boardOf, type Board } from './tempat'
import { useMisi } from './store'

/*
 * What the journey adds to a place: the travellers' board, and whatever the missions put within reach.
 * E (or a tap) goes to the nearest of them, unless a door, an animal or Bab 1 is nearer (mounts.ts).
 */
interface Target {
  id: string
  x: number
  z: number
  reach: number
}

/** Along the board: small boxes, so it is as solid as it looks however it is turned. */
const boardSolids = ({ x, z, turn }: Board): Box[] =>
  [-1.1, -0.55, 0, 0.55, 1.1].map((d) => {
    const [cx, cz] = [x + Math.cos(turn) * d, z - Math.sin(turn) * d]
    return { minX: cx - 0.24, maxX: cx + 0.24, minZ: cz - 0.24, maxZ: cz + 0.24, height: 2.6, seeThrough: true }
  })

function Reach({ targets }: { targets: Target[] }) {
  useFrame(() => {
    const st = useMisi.getState()
    let best: Target | null = null
    let dist = Infinity
    if (!st.panel && !input.paused && ride.phase === 'none' && playerLevel.value === 0)
      for (const t of targets) {
        const d = Math.hypot(playerPosition.x - t.x, playerPosition.z - t.z)
        if (d < t.reach && d < dist) [best, dist] = [t, d]
      }
    questNear.misi = dist * 0.7
    const wins = best !== null && questWins('misi')
    st.setPrompt(wins ? best!.id : null)
    if (wins && input.interact) {
      input.interact = false
      st.use(best!.id)
    }
  })
  return null
}

export function MisiWorld() {
  const city = usePlace((s) => s.city)
  const board = useMemo(() => boardOf(city), [city])
  const targets = useMemo<Target[]>(() => {
    const list: Target[] = [{ id: 'papan', x: board.x, z: board.z, reach: 3.4 }]
    // The old gate in the north of Madinah leads out as well.
    if (!city) list.push({ id: 'papan', x: PORTAL.x, z: PORTAL.z, reach: 9 })
    return list
  }, [board, city])
  useEffect(() => {
    if (city) {
      city.fizik.add({ cx: board.x, cy: 1.35, cz: board.z, hx: 1.35, hy: 1.35, hz: 0.24, c: Math.cos(board.turn), s: Math.sin(board.turn), tag: 'post', thin: true })
      return
    }
    const solids = boardSolids(board)
    EXTRA_SOLIDS.push(...solids)
    return () => {
      for (const b of solids) EXTRA_SOLIDS.splice(EXTRA_SOLIDS.indexOf(b), 1)
    }
  }, [board, city])
  useEffect(
    () => () => {
      questNear.misi = Infinity
      useMisi.getState().setPrompt(null)
    },
    [],
  )
  return (
    <>
      <Papan at={[board.x, city ? city.here.ground(board.x, board.z) : 0, board.z]} turn={board.turn} />
      <Reach targets={targets} />
    </>
  )
}
