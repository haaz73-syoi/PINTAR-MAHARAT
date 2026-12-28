import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { SkyPalette } from '../DuskSky'
import { useSetting } from '../../app/settings'
import { HORIZON_COLOR, MOON_DIRECTION, SUN_DIRECTION } from '../atmosphere'
import type { LampKind } from './pelita'
import { phaseFromClock, useWorld, type Phase } from './worldStore'

/*
 * The light of the world by day, at dusk and by night, and how sharply it is drawn. Shared by
 * Madinah and the other cities (src/world/kota).
 */

export interface Light {
  sky: SkyPalette
  sun: THREE.Vector3
  sunColor: string
  sunIntensity: number
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  fog: string
  stars: boolean
  exposure: number
  /** How much the character lights itself, so the face stays readable. */
  fill: number
}

// Mid-morning: high enough for a bright street, low enough for walls and folds to throw a shadow.
const DAY_SUN = new THREE.Vector3(0.42, 0.77, -0.47).normalize()

export const LIGHTS: Record<Phase, Light> = {
  day: {
    sky: { zenith: '#3f78bd', mid: '#8fbbe0', horizon: '#ecdcbc', glow: '#fff1c8', sun: DAY_SUN, moon: MOON_DIRECTION, clouds: { lit: '#fffaf0', shade: '#c9d3de', clear: 0.5 } },
    // The light comes from where the sun is drawn in the sky (north-east, a summer morning),
    // so the mosque's gate and the hall's courtyard face are lit, not in shade.
    sun: DAY_SUN,
    sunColor: '#ffeccb',
    sunIntensity: 2.95,
    // The shade takes the blue of the sky and the warmth of the sand under it.
    hemiSky: '#bcd6f2',
    hemiGround: '#d3a878',
    hemiIntensity: 1.42,
    fog: '#dccfb4',
    stars: false,
    exposure: 0.86,
    fill: 0.3,
  },
  dusk: {
    sky: { zenith: '#121a38', mid: '#4a3f66', horizon: HORIZON_COLOR, glow: '#ffb070', sun: SUN_DIRECTION, moon: MOON_DIRECTION, clouds: { lit: '#e79a72', shade: '#6d5273', clear: 0.5 } },
    sun: new THREE.Vector3(0.7, 0.28, 0.55).normalize(),
    sunColor: '#ffb877',
    sunIntensity: 2.7,
    hemiSky: '#f4c79a',
    hemiGround: '#4a3550',
    hemiIntensity: 0.95,
    fog: '#b78567',
    stars: true,
    exposure: 1.05,
    fill: 0.26,
  },
  night: {
    sky: { zenith: '#04070f', mid: '#0c1530', horizon: '#26324f', glow: '#3a4a74', sun: new THREE.Vector3(0, -1, 0), moon: new THREE.Vector3(-0.3, 0.55, -1).normalize(), clouds: { lit: '#2c3a5c', shade: '#111a33', clear: 0.54 } },
    sun: new THREE.Vector3(-0.35, 0.75, -0.55).normalize(),
    sunColor: '#c3cfe8',
    sunIntensity: 0.85,
    hemiSky: '#56698f',
    hemiGround: '#352c36',
    hemiIntensity: 0.8,
    fog: '#121a30',
    stars: true,
    exposure: 1.05,
    fill: 0.14,
  },
}

/** The phase to show: the player's choice, or the device clock checked every minute. */
export function usePhase(): Phase {
  const time = useWorld((s) => s.time)
  const [clock, setClock] = useState(() => phaseFromClock())
  useEffect(() => {
    const id = window.setInterval(() => setClock(phaseFromClock()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return time === 'auto' ? clock : time
}

/** The colour of dust in this light: sand, lit by the sky and the sun. */
export function dustColor(l: Light) {
  const sand = new THREE.Color('#e8cb9f')
  const sky = new THREE.Color(l.hemiSky).multiplyScalar(l.hemiIntensity * 0.5)
  return sand.multiply(sky.add(new THREE.Color(l.sunColor).multiplyScalar(l.sunIntensity * 0.32)))
}

/** Test builds: keep full quality on a slow test machine, for pictures (?fx=full). */
const HOLD_QUALITY = import.meta.env.VITE_USE_EMULATORS === '1' && /fx=(full|lite)/.test(window.location.search)
const LITE = HOLD_QUALITY && window.location.search.includes('fx=lite')

/** Frames a second below which the world is drawn more lightly, and from which there is room again. */
const SMOOTH = (screen: number): [number, number] => (screen > 100 ? [55, 90] : [48, 58])

/**
 * Sharpness: the pixel density the world is drawn at. A retina screen at its full density costs four
 * times the pixels of a plain one, so the world starts a little below it and drops to plain pixels
 * whenever the frame rate sinks (and climbs back when there is room again). Tetapan can fix it instead.
 * Every change makes the whole picture afresh, which is felt as a hitch: so it climbs back once only, and
 * what it dropped a second time stays dropped.
 */
export function useSharpness(low: boolean) {
  const want = useSetting('sharp')
  const glow = useSetting('glow')
  const screen = window.devicePixelRatio || 1
  const top = Math.min(screen, low ? 1.25 : 1.5)
  const [reduced, setReduced] = useState(false)
  // The costly effects go first and stay off (switching them back and forth would itself stutter).
  const [effects, setEffects] = useState(!LITE)
  const drops = useRef(0)
  const watch = {
    bounds: SMOOTH,
    onDecline: () => {
      if (HOLD_QUALITY) return
      if (effects && glow && !low) setEffects(false)
      else if (!reduced) {
        drops.current++
        setReduced(true)
      }
    },
    onIncline: () => {
      if (reduced && drops.current < 2) setReduced(false)
    },
  }
  const dpr = want === 'plain' ? 1 : want === 'fine' ? Math.min(screen, 2) : reduced ? 1 : top
  return { dpr, effects: effects && glow, watch }
}

/* ------------------------------------------------------------------ lamps (LampPool.tsx) */

/** Lanterns inside the masjid: a soft fill by day, the main light after sunset. */
export const LANTERN_POWER: Record<Phase, number> = { day: 16, dusk: 28, night: 42 }
/** The lamps of the market's shops: how much of their baked light is seen (bahanPasar.ts). */
export const SHOP_LAMPS: Record<Phase, number> = { day: 0, dusk: 0.7, night: 1.25 }
/** Old-style lamps (pelita.ts): torches, hanging lamps, braziers; dark by day. */
export const OLD_POWER: Record<LampKind, Record<Phase, number>> = {
  obor: { day: 0, dusk: 9, night: 16 },
  tiang: { day: 0, dusk: 12, night: 22 },
  api: { day: 0, dusk: 18, night: 30 },
  unggun: { day: 0, dusk: 20, night: 34 },
}
