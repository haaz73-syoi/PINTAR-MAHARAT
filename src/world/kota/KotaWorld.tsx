import { Suspense, lazy, useCallback, useEffect, useMemo, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { AssetBoundary, Diam } from '../jaga'
import { Exposure, GlInfo, Ready, Sky, SunLight, Warmup } from '../madinah/Suasana'
import { dustColor, LANTERN_POWER, LIGHTS, OLD_POWER, type Light, usePhase, useSharpness } from '../madinah/cahaya'
import { Dust } from '../madinah/Dust'
import { LightPool, type Lamp } from '../madinah/LampPool'
import { Mounts } from '../madinah/Mounts.tsx'
import { Palms, type PalmAt } from '../madinah/Kurma'
import { Player } from '../madinah/Player'
import { Ramai } from '../madinah/Ramai.tsx'
import { Serak } from '../madinah/Serak'
import { WorldSound } from '../madinah/WorldSound'
import { attachKeyboard, attachLook } from '../madinah/input'
import { attachTetikus } from '../madinah/tetikus'
import { Semula } from '../madinah/Semula'
import { useUndrawn } from '../madinah/still'
import { MisiWorld } from '../misi/MisiWorld'
import { boardOf } from '../misi/tempat'
import { Jauh } from '../jauh'
import { useWorldReady } from '../madinah/ready'
import { useLowQuality, type Phase } from '../madinah/worldStore'
import { Bangunan } from './Bangunan'
import { Tanah } from './Tanah'
import { Tawaf } from './GarisTawaf'
import { Zaitun } from './Zaitun'
import type { City } from './masuk'
import { cityCrowd } from './warga'

/** Only Makkah's visitors fetch it. */
const Kaabah = lazy(() => import('./Kaabah').then((m) => ({ default: m.Kaabah })))
const Effects = lazy(() => import('../madinah/Effects').then((m) => ({ default: m.Effects })))

/**
 * The light of the pack's own pictures: bright and creamy, a late morning with the sun in the south-east,
 * and shade that is never black, for pale walls and pale ground throw the light back.
 */
const MORNING = new THREE.Vector3(0.52, 0.74, 0.43).normalize()
const EVENING = new THREE.Vector3(-0.74, 0.3, 0.5).normalize()
const CITY_LIGHT: Record<Phase, Light> = {
  day: { ...LIGHTS.day, sky: { ...LIGHTS.day.sky, sun: MORNING }, sun: MORNING, sunColor: '#fff0d6', sunIntensity: 2.75, hemiSky: '#d3e2f3', hemiGround: '#e6c9a3', hemiIntensity: 2.15, exposure: 0.92 },
  dusk: { ...LIGHTS.dusk, sky: { ...LIGHTS.dusk.sky, sun: EVENING }, sun: EVENING, hemiIntensity: 1.3 },
  night: { ...LIGHTS.night, hemiIntensity: 1 },
}

/*
 * One of the six cities of the owner's pack, walked through like Madinah: the same traveller, animals,
 * light and controls, on the city's own land (masuk.ts). A city is mounted afresh for every visit.
 */
export default function KotaWorld({ city }: { city: City }) {
  const phase = usePhase()
  const low = useLowQuality()
  const light = CITY_LIGHT[phase]
  const sharp = useSharpness(low)
  const dust = useMemo(() => dustColor(light), [light])
  const wrap = useRef<HTMLDivElement>(null)
  const still = useUndrawn()
  const opened = useWorldReady((s) => s.opened)

  useEffect(() => attachKeyboard(), [])
  useEffect(() => (wrap.current ? attachLook(wrap.current) : undefined), [])
  useEffect(() => (wrap.current ? attachTetikus(wrap.current) : undefined), [])
  useEffect(() => () => useWorldReady.getState().reset(), [])

  const { spawn } = city.here
  const people = useCallback(() => cityCrowd(city), [city])
  const lamps = useMemo(() => lampsOf(city, phase), [city, phase])
  const olives = useMemo(() => city.data.trees.filter((t) => t[3]).map(([x, z, k]): [number, number, number] => [x, z, k]), [city])
  const palms = useMemo(() => city.data.trees.filter((t) => !t[3]).map(([x, z, k]): PalmAt => [x, z, k, k * 1.08, 1.66]), [city])

  return (
    <div ref={wrap} className="world__canvas" data-phase={phase} data-quality={low ? 'low' : 'high'} data-kota={city.id}>
      <Canvas
        frameloop={still && opened ? 'never' : 'always'}
        shadows={!low}
        dpr={sharp.dpr}
        gl={{ antialias: !low, alpha: false, powerPreference: 'high-performance' }}
        camera={{ fov: 50, near: 0.2, far: 4000, position: [spawn.x, 4, spawn.z + 6] }}
      >
        {/* Not before the world has opened: loading is slow on every machine. */}
        {opened && <PerformanceMonitor {...sharp.watch} />}
        <Exposure value={light.exposure} />
        <fog attach="fog" args={[light.fog, 220, 3200]} />
        <Sky light={light} phase={phase} />
        <hemisphereLight args={[light.hemiSky, light.hemiGround, light.hemiIntensity]} />
        <SunLight light={light} shadowSize={low ? 0 : 2048} />
        <GlInfo />
        <LightPool lamps={lamps} low={low} />
        <AssetBoundary>
          <Suspense fallback={null}>
            <Tanah city={city} low={low} light={light} />
            <Bangunan city={city} low={low} phase={phase} />
            {city.id === 'makkah' && <Kaabah low={low} />}
            {city.id === 'makkah' && <Tawaf city={city} />}
            {palms.length > 0 && <Palms list={palms} />}
            {olives.length > 0 && <Zaitun list={olives} />}
            <Serak />
            <Ready part="city" />
            <Ready part="places" />
          </Suspense>
          <Suspense fallback={null}>
            <Player fill={light.fill} />
            <MisiWorld />
            <Ready part="traveller" />
          </Suspense>
          <Suspense fallback={null}>
            <Mounts fur={!low} />
            <Dust low={low} color={dust} />
            <Ready part="animals" />
          </Suspense>
        </AssetBoundary>
        <WorldSound phase={phase} />
        <Ramai fill={light.fill} plan={people} />
        {!low && (
          <Diam>
            <Suspense fallback={null}>
              <Effects full={sharp.effects} shade={1.2} />
            </Suspense>
          </Diam>
        )}
        <Jauh />
        <Warmup low={low} />
        <Semula />
      </Canvas>
    </div>
  )
}

/** The lanterns on the wall of Hijr Ismail and in Maqam Ibrahim (Kaabah.tsx). */
const HARAM_LAMPS: readonly (readonly [number, number, number, number])[] = [
  [-8.33, 3, -10.4, 1],
  [-16.72, 3, -5.94, 1],
  [-13.2, 3, -13.9, 1],
  [7.39, 2.4, -8.91, 1],
]

/** The pack's lamps as light: hung in the shops and rooms, and the great ones of the prayer halls. */
function lampsOf(city: City, phase: Phase): Lamp[] {
  const board = boardOf(city)
  // (And the lamp on the travellers' board.)
  const more = city.id === 'makkah' ? HARAM_LAMPS : []
  return [...city.data.lamps, [board.x + 0.9, 2.5, board.z + 0.8, 1] as const, ...more].flatMap(([x, y, z, kind]) => {
    const inside = kind === 2 || city.here.room(x, z)
    const power = inside ? LANTERN_POWER[phase] * (kind === 2 ? 1 : 0.62) : OLD_POWER.tiang[phase]
    return power > 0 ? [{ pos: new THREE.Vector3(x, y - 0.35, z), power, distance: kind === 2 ? 17 : inside ? 13 : 10, decay: 1.65 }] : []
  })
}
