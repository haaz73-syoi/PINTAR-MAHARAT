import { Suspense, useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { usePlace } from '../../app/place'
import type { City } from '../kota/masuk'
import { bual } from '../madinah/bual'
import { EXTRA_SOLIDS } from '../madinah/collide'
import { input } from '../madinah/input'
import { groundHeight, PORTAL, type Box } from '../madinah/layout'
import { questNear, questWins, ride } from '../madinah/mounts'
import { playerLevel, playerPosition } from '../madinah/playerState'
import { SCALE } from '../madinah/ramai'
import { useWorldReady } from '../madinah/ready'
import { gerakIring, titikIring } from './iring'
import { bumbung, layan, ORANG, pejalDari, penduduk, SERAMBI, TIANG, type Pejal, type Penduduk, type Perabot as Benda } from './orang'
import { Papan } from './Papan'
import { Penanda } from './Penanda'
import { Perabot, type Sudut } from './Perabot'
import { misiDahulu, nampak, siapaDepan, tanda } from './tanda'
import { boardOf, rehal } from './tempat'
import { useKandungan } from './muat'
import { useMisi } from './store'

/*
 * What the journey adds to a place: the travellers' board, the residents and the teacher with their
 * corners, the reading stands of the histories, and the marker over the one to see next. E (or a tap) goes
 * to the nearest of them, unless a door, an animal or Bab 1 is nearer (mounts.ts).
 */
interface Target {
  id: string
  x: number
  z: number
  reach: number
  /** Less than one: gives way to others at the same distance. */
  berat: number
  bumbung: string
  orang?: Penduduk
}

const JUBIN = 0.24
/** A turned box as a row of small upright ones, so it is as solid as it looks however it is turned. */
function kotak({ x, z, hx, hz, turn, tinggi }: Pejal): Box[] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  if (Math.abs(c * s) < 0.02) {
    const [a, b] = Math.abs(c) > 0.5 ? [hx, hz] : [hz, hx]
    return [{ minX: x - a, maxX: x + a, minZ: z - b, maxZ: z + b, height: tinggi, seeThrough: true }]
  }
  const [nx, nz] = [Math.max(1, Math.ceil(hx / JUBIN)), Math.max(1, Math.ceil(hz / JUBIN))]
  const out: Box[] = []
  for (let i = 0; i < nx; i++)
    for (let k = 0; k < nz; k++) {
      const [u, v] = [((i + 0.5) / nx) * 2 * hx - hx, ((k + 0.5) / nz) * 2 * hz - hz]
      const [cx, cz] = [x + u * c + v * s, z - u * s + v * c]
      out.push({ minX: cx - JUBIN, maxX: cx + JUBIN, minZ: cz - JUBIN, maxZ: cz + JUBIN, height: tinggi, seeThrough: true })
    }
  return out
}

/** Everything of the journey a body meets here. */
function pejal(city: City | null): Pejal[] {
  const { x, z, turn } = boardOf(city)
  return [
    { x, z, hx: 1.35, hz: 0.24, turn, tinggi: 2.7 },
    ...penduduk(city).flatMap((o) => pejalDari(o.perabot)),
    ...rehal(city).flatMap((r) => pejalDari([r.perabot])),
    ...(city ? [] : TIANG.map((t) => ({ ...t, hx: 0.13, hz: 0.13, turn: 0, tinggi: 2.7 }))),
  ]
}

function Reach({ targets }: { targets: Target[] }) {
  useEffect(() => () => void (bual.misi = null), [])
  useFrame((_, dt) => {
    gerakIring(Math.min(dt, 0.1))
    const st = useMisi.getState()
    const { panel, iring } = st
    // A guest on the way to their door talks when they are there.
    const tetamu = iring && titikIring()
    const { x, z } = playerPosition
    let best: Target | null = null
    let dist = Infinity
    if (!panel && !input.paused && ride.phase === 'none' && playerLevel.value === 0) {
      let di: string | null = null
      for (const t of targets) {
        if (tetamu && t.orang && ORANG.get(t.orang.id)?.laju !== undefined) continue
        const at = t.orang ?? t
        const d = Math.hypot(x - at.x, z - at.z)
        if (d >= t.reach || d * t.berat >= dist) continue
        // Nobody is spoken to through a wall.
        if (t.bumbung !== (di ??= bumbung(usePlace.getState().city, x, z))) continue
        ;[best, dist] = [t, d * t.berat]
      }
    }
    // People look up at whoever comes near.
    const baru = panel?.kind === 'nota' && panel.baru ? useKandungan.getState().misi[panel.misi]?.[panel.langkah].siapa : undefined
    const dengan = (o: Penduduk) => (panel ? ('siapa' in panel ? panel.siapa === o.id : baru ? baru === o.id : o.guru && panel.kind !== 'rantau') : false)
    for (const { orang } of targets) if (orang && ORANG.get(orang.id)?.laju === undefined && Math.hypot(x - orang.x, z - orang.z) < 14) layan(orang, Math.min(dt, 0.1), playerPosition, dengan(orang))
    bual.misi = baru || panel?.kind === 'bual' || panel?.kind === 'guru' ? (targets.find((t) => t.orang && dengan(t.orang))?.orang ?? null) : null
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

const KEPALA = { berdiri: 2.42, duduk: 1.78 }
/** Over the head of the one to see next. */
const titikPenanda = () => {
  const { jejak, panel } = useMisi.getState()
  if (!jejak || panel || !misiDahulu()) return null
  const jalan = titikIring()
  if (jalan && !jalan.orang) return { x: jalan.x, y: groundHeight(jalan.x, jalan.z) + 1.7, z: jalan.z }
  const o = jalan?.orang ?? siapaDepan()
  const p = o && nampak(o) ? ORANG.get(o.id) : null
  if (!o || !p) return null
  return { x: p.pos.x, y: p.pos.y + (o.duduk ? KEPALA.duduk : KEPALA.berdiri * (SCALE[p.model] / 0.88)), z: p.pos.z }
}

export function MisiWorld() {
  const city = usePlace((s) => s.city)
  // The furniture's file is fetched once the world can be seen.
  const opened = useWorldReady((s) => s.opened)
  const board = useMemo(() => boardOf(city), [city])
  const targets = useMemo<Target[]>(() => {
    const atap = (q: { x: number; z: number }) => bumbung(city, q.x, q.z)
    return [
      { id: 'papan', x: board.x, z: board.z, reach: 3.4, berat: 1, bumbung: atap(board) },
      // The old gate in the north of Madinah leads out as well.
      ...(city ? [] : [{ id: 'papan', x: PORTAL.x, z: PORTAL.z, reach: 9, berat: 1, bumbung: '' }]),
      ...penduduk(city).map((o) => ({ id: `${o.guru ? 'guru' : 'orang'}:${o.id}`, x: o.x, z: o.z, reach: o.guru ? 3.3 : 2.5, berat: o.guru ? 0.7 : 0.9, bumbung: atap(o), orang: o })),
      ...rehal(city).map((r) => ({ id: `sejarah:${r.id}`, x: r.perabot.x, z: r.perabot.z, reach: 1.9, berat: 1.25, bumbung: atap(r.perabot) })),
    ]
  }, [board, city])
  const sudut = useMemo<Sudut[]>(() => {
    const y = (x: number, z: number) => (city ? city.here.ground(x, z) : groundHeight(x, z))
    const serambi: Benda = { m: 'serambi', x: SERAMBI.x, y: 0, z: SERAMBI.z, turn: SERAMBI.turn, s: 1 }
    return [
      ...penduduk(city).flatMap((o) => (o.perabot.length ? [{ id: o.id, x: o.x, z: o.z, y: y(o.x, o.z), perabot: o.guru && !city ? [...o.perabot, serambi] : o.perabot }] : [])),
      ...rehal(city).map((r) => ({ id: r.id, x: r.perabot.x, z: r.perabot.z, y: y(r.perabot.x, r.perabot.z), perabot: [r.perabot] })),
    ]
  }, [city])
  useEffect(() => {
    const list = pejal(city)
    if (city) {
      for (const p of list) city.fizik.add({ cx: p.x, cy: p.tinggi / 2 + city.here.ground(p.x, p.z), cz: p.z, hx: p.hx, hy: p.tinggi / 2, hz: p.hz, c: Math.cos(p.turn), s: Math.sin(p.turn), tag: 'post', thin: true })
      return
    }
    const solids = list.flatMap(kotak)
    EXTRA_SOLIDS.push(...solids)
    return () => {
      for (const b of solids) EXTRA_SOLIDS.splice(EXTRA_SOLIDS.indexOf(b), 1)
    }
  }, [city])
  // Test builds only: who is where, and where the way is marked.
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiPenduduk?: object }).__rawiPenduduk = { semua: () => penduduk(city), rehal: () => rehal(city), tanda, sasaran: targets }
  }, [city, targets])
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
      <Penanda di={titikPenanda} />
      {opened && (
        <Suspense fallback={null}>
          <Perabot sudut={sudut} />
        </Suspense>
      )}
    </>
  )
}
