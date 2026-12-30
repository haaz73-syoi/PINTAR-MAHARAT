import { lazy, Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { AssetBoundary, Diam } from '../jaga'
import { Exposure, GlInfo, Ready, Sky, SunLight, Warmup } from './Suasana'
import { LIGHTS, dustColor, usePhase, useSharpness } from './cahaya'
import { Bab1World } from './bab1/Bab1World'
import { MisiWorld } from '../misi/MisiWorld'
import { orangMisi } from '../misi/orang'
import { Buildings } from './Buildings'
import { Doors } from './Doors.tsx'
import { Dust } from './Dust'
import { HouseLight } from './HouseLight'
import { Mounts } from './Mounts.tsx'
import { Player } from './Player'
import { attachKeyboard, attachLook } from './input'
import { attachTetikus } from './tetikus'
import { Gunung } from './Gunung'
import { Khemah } from './KhemahBadwi'
import { LampPool } from './LampPool'
import { AsetMadinah } from './AsetMadinah'
import { TapakV2 } from './TapakV2.tsx'
import { Pelita } from './Pelita.tsx'
import { MasjidLamps } from './MasjidLamps.tsx'
import { Gates, MasjidModel } from './Masjid.tsx'
import { ShoeRacks } from './ShoeRacks'
import { Ramai } from './Ramai.tsx'
import { madinahCrowd } from './ramai'
import { Pasar } from './Pasar.tsx'
import { Serak } from './Serak'
import { Teduh } from './Teduh.tsx'
import { WorldSound } from './WorldSound'
import { useLowQuality } from './worldStore'
import { Semula } from './Semula'
import { useUndrawn } from './still'
import { useWorldReady } from './ready'
import { Jauh } from '../jauh'

// High quality only, so its code is not part of the menu's or the light version's download.
const Effects = lazy(() => import('./Effects').then((m) => ({ default: m.Effects })))

/*
 * Madinah, Peringkat 1: the open map the player walks through.
 * Light follows the device's clock unless the player picks a time.
 */

/** The townspeople, and with them the residents and the teacher of the missions. */
const people = () => ({ ...madinahCrowd(), misi: () => orangMisi(null) })

export default function MadinahWorld() {
  const phase = usePhase()
  const low = useLowQuality()
  const light = LIGHTS[phase]
  const sharp = useSharpness(low)
  const dust = useMemo(() => dustColor(light), [light])
  const wrap = useRef<HTMLDivElement>(null)
  // Behind the settings the city waits, undrawn: nothing moves, and the device rests.
  const still = useUndrawn()
  const opened = useWorldReady((s) => s.opened)

  useEffect(() => attachKeyboard(), [])
  useEffect(() => (wrap.current ? attachLook(wrap.current) : undefined), [])
  useEffect(() => (wrap.current ? attachTetikus(wrap.current) : undefined), [])
  // A fresh visit loads (and lifts its loading screen) afresh.
  useEffect(() => () => useWorldReady.getState().reset(), [])

  return (
    <div ref={wrap} className="world__canvas" data-phase={phase} data-quality={low ? 'low' : 'high'}>
      <Canvas
        frameloop={still && opened ? 'never' : 'always'}
        shadows={!low}
        dpr={sharp.dpr}
        // Opaque: the soft edges of hair must not let the page's dark blue background through.
        gl={{ antialias: !low, alpha: false, powerPreference: 'high-performance' }}
        camera={{ fov: 50, near: 0.2, far: 4000, position: [0, 4, 186] }}
      >
        {/* Not before the world has opened: loading is slow on every machine. */}
        {opened && <PerformanceMonitor {...sharp.watch} />}
        <Exposure value={light.exposure} />
        <fog attach="fog" args={[light.fog, 220, 3200]} />
        <Sky light={light} phase={phase} />
        <hemisphereLight args={[light.hemiSky, light.hemiGround, light.hemiIntensity]} />
        <SunLight light={light} shadowSize={low ? 0 : 2048} />
        <GlInfo />
        {/* The masjid's lanterns and gate lamps: a few lights, hung at the lamps nearest the player. */}
        <LampPool phase={phase} low={low} />
        <HouseLight phase={phase} />
        <AssetBoundary>
          <Suspense fallback={null}>
            <Buildings />
            <Gunung />
            <MasjidModel />
            <Gates phase={phase} />
            <MasjidLamps phase={phase} />
            <ShoeRacks />
            <Pasar />
            <Teduh />
            <Serak />
            <Doors />
            <Khemah phase={phase} />
            <Pelita phase={phase} />
            <Ready part="city" />
          </Suspense>
          <Suspense fallback={null}>
            <AsetMadinah />
            <TapakV2 />
            <Ready part="places" />
          </Suspense>
          <Suspense fallback={null}>
            <Player fill={light.fill} />
            {/* After the player, so what it carries follows the hand in the same frame. */}
            <Bab1World />
            <MisiWorld />
            <Ready part="traveller" />
          </Suspense>
          <Suspense fallback={null}>
            <Mounts fur={!low} />
            {/* After the animals and the traveller have moved. */}
            <Dust low={low} color={dust} />
            <Ready part="animals" />
          </Suspense>
        </AssetBoundary>
        {/* After whatever moves: steps and hooves are heard as they land. */}
        <WorldSound phase={phase} />
        <Ramai fill={light.fill} plan={people} />
        {!low && (
          <Diam>
            <Suspense fallback={null}>
              <Effects full={sharp.effects} />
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
