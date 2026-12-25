import { create } from 'zustand'
import { GATES, GATE_CODE, masjidFloor, type GateId } from './masjid'
import { SOLIDS } from './layout'
import { kini } from '../kota/kini'

/*
 * Shoes and Masjid Nabawi (owner, 23 Dec 2026): shoes come off at a numbered rack before going in,
 * stay in that rack, and are put on again from the same rack.
 */

export interface ShoeRack {
  /** The number written on it (our own numbering, not the masjid's). */
  no: number
  x: number
  z: number
  /** The floor it stands on. */
  y: number
  /** Its front faces local +z turned by this. */
  rotY: number
  tall: boolean
  /** The gate it stands at; null beside a pillar inside. */
  gate: GateId | null
}

/** Sizes of the two models (tools/blender/rak/rak_kasut.py): width, depth, shelves, shelf height. */
export const RACK_SIZE = {
  tall: { w: 1.0, d: 0.34, rows: 6, rh: 0.2, height: 1.47 },
  low: { w: 1.12, d: 0.34, rows: 3, rh: 0.19, height: 0.84 },
}

/** Either side of a gate, in the gate's own space (its stone panels stand 0.14 m proud). */
const GATE_SPOTS: [number, number][] = [
  [-3.55, 0.33],
  [3.55, 0.33],
]

/** Beside pillars inside: [x, z, rotY], the back against the pillar, facing the courtyard. */
const PILLAR_SPOTS: [number, number, number][] = [
  [-26.5, -0.2, Math.PI],
  [-16, -0.2, Math.PI],
  [-5.5, -0.2, Math.PI],
  [5, -0.2, Math.PI],
  [-26.5, -7.55, 0],
  [-16, -7.55, 0],
  [-5.5, -7.55, 0],
  [5, -7.55, 0],
]

export const RACKS: ShoeRack[] = [
  ...[...GATES]
    .sort((a, b) => GATE_CODE[a.id].localeCompare(GATE_CODE[b.id]))
    .flatMap((g) =>
      GATE_SPOTS.map(([lx, lz]) => {
        const c = Math.cos(g.rotY)
        const s = Math.sin(g.rotY)
        return { x: g.x + lx * c + lz * s, z: g.z - lx * s + lz * c, rotY: g.rotY, tall: true, gate: g.id }
      }),
    ),
  ...PILLAR_SPOTS.map(([x, z, rotY]) => ({ x, z, rotY, tall: false, gate: null })),
].map((r, i) => ({ ...r, no: i + 1, y: masjidFloor(r.x, r.z) }))

for (const r of RACKS) {
  const { w, d, height } = RACK_SIZE[r.tall ? 'tall' : 'low']
  const turned = Math.abs(Math.sin(r.rotY)) > 0.5
  const hx = (turned ? d : w) / 2
  const hz = (turned ? w : d) / 2
  // Low enough for the camera to look over.
  SOLIDS.push({ minX: r.x - hx, maxX: r.x + hx, minZ: r.z - hz, maxZ: r.z + hz, height, seeThrough: true })
}

/** The rack in front of the player (within reach of its face), if any. */
export function rackAt(x: number, z: number): { rack: ShoeRack; dist: number } | null {
  if (kini.kota) return null
  let best: { rack: ShoeRack; dist: number } | null = null
  for (const rack of RACKS) {
    const dx = x - rack.x
    const dz = z - rack.z
    if (Math.abs(dx) > 2.5 || Math.abs(dz) > 2.5) continue
    // In the rack's own space: across it, and out from its front.
    const c = Math.cos(rack.rotY)
    const s = Math.sin(rack.rotY)
    const across = Math.max(0, Math.abs(dx * c - dz * s) - 0.5)
    const out = dx * s + dz * c - 0.17
    if (out < -0.05) continue
    const dist = Math.hypot(across, out)
    if (dist < 1.25 && (!best || dist < best.dist)) best = { rack, dist }
  }
  return best
}

/** Past the gates' doors, where no shoes are worn (the gate passages up to the doors are not). */
export function shoesForbidden(x: number, z: number) {
  return !kini.kota && x > -40.9 && x < 40.9 && z > -54.9 && z < 19
}

export type ShoeNotice = 'takeOff' | 'stored' | 'worn' | 'left'

interface ShoeState {
  /** The rack the shoes are in; null while they are worn. */
  storedIn: number | null
  /** What E / the button does at the rack within reach. */
  prompt: { action: 'off' | 'on' | 'other'; no: number } | null
  notice: { key: ShoeNotice; at: number } | null
  setPrompt: (action: 'off' | 'on' | 'other' | null, no?: number) => void
  flash: (key: ShoeNotice) => void
}

export const useShoes = create<ShoeState>((set, get) => ({
  storedIn: null,
  prompt: null,
  notice: null,
  setPrompt: (action, no = 0) => {
    const p = get().prompt
    if (action === null) {
      if (p) set({ prompt: null })
    } else if (p?.action !== action || p.no !== no) set({ prompt: { action, no } })
  },
  flash: (key) => {
    const now = performance.now()
    const n = get().notice
    // Leaning on the doorway does not repeat the same words.
    if (n && n.key === key && now - n.at < 3500) return
    set({ notice: { key, at: now } })
  },
}))

/** Seconds to bend, take the shoes off (or put them on) and stand up again. */
export const CHANGE_SECONDS = 1.7

/** The change going on now, driven by the player's frame loop (Player.tsx). */
export const change = { rack: null as ShoeRack | null, t: 0, done: false }

if (import.meta.env.VITE_USE_EMULATORS === '1') {
  ;(window as unknown as { __rawiShoes?: object }).__rawiShoes = { useShoes, RACKS, change }
}
