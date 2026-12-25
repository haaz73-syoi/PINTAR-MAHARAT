import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { DuskSky, type SkyPalette } from '../DuskSky'
import { useSetting, useSettings } from '../../app/settings'
import { HORIZON_COLOR, MOON_DIRECTION, SUN_DIRECTION } from '../atmosphere'
import { Bab1World } from './bab1/Bab1World'
import { Buildings } from './Buildings'
import { Doors } from './Doors'
import { Dust } from './Dust'
import { HouseLight } from './HouseLight'
import { Mounts } from './Mounts'
import { Player } from './Player'
import { cameraOverride, playerPosition } from './playerState'
import { attachKeyboard, attachLook } from './input'
import { Gunung } from './Gunung'
import { inCountry } from './medan'
import { Khemah } from './KhemahBadwi'
import { LampPool } from './LampPool'
import { AsetMadinah } from './AsetMadinah'
import { TapakV2 } from './TapakV2'
import { Pelita } from './Pelita'
import { MasjidLamps } from './MasjidLamps'
import { Gates, MasjidModel } from './Masjid'
import { ShoeRacks } from './ShoeRacks'
import { Ramai } from './Ramai'
import { Pasar } from './Pasar'
import { Serak } from './Serak'
import { Teduh } from './Teduh'
import { WorldSound } from './WorldSound'
import { phaseFromClock, useLowQuality, useWorld, type Phase } from './worldStore'
import { WORLD_PARTS, useWorldReady, type WorldPart } from './ready'

// High quality only, so its code is not part of the menu's or the light version's download.
const Effects = lazy(() => import('./Effects').then((m) => ({ default: m.Effects })))

/*
 * Madinah, Peringkat 1: the open map the player walks through.
 * Light follows the device's clock unless the player picks a time.
 */

interface Light {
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

const LIGHTS: Record<Phase, Light> = {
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

/** The sun's shadow follows the player so the shadow map stays sharp. */
function SunLight({ light, shadowSize }: { light: Light; shadowSize: number }) {
  const ref = useRef<THREE.DirectionalLight>(null)
  useFrame(() => {
    const l = ref.current
    if (!l) return
    l.position.copy(playerPosition).addScaledVector(light.sun, 60)
    l.target.position.copy(playerPosition)
    l.target.updateMatrixWorld()
  })
  return (
    <directionalLight
      ref={ref}
      color={light.sunColor}
      intensity={light.sunIntensity}
      castShadow={shadowSize > 0}
      shadow-mapSize={[shadowSize || 1, shadowSize || 1]}
      shadow-camera-left={-40}
      shadow-camera-right={40}
      shadow-camera-top={40}
      shadow-camera-bottom={-40}
      shadow-camera-near={1}
      shadow-camera-far={160}
      shadow-bias={-0.0004}
      shadow-normalBias={0.04}
    />
  )
}

/** The phase to show: the player's choice, or the device clock checked every minute. */
function usePhase(): Phase {
  const time = useWorld((s) => s.time)
  const [clock, setClock] = useState(() => phaseFromClock())
  useEffect(() => {
    const id = window.setInterval(() => setClock(phaseFromClock()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return time === 'auto' ? clock : time
}

function Exposure({ value }: { value: number }) {
  useFrame(({ gl }) => {
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = value
  })
  return null
}

/** If the character model cannot load, say so plainly instead of a blank world. */
class AssetBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    useWorld.getState().setAssetError(String((error as Error)?.message ?? error))
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** One frame is several drawings (shadows, the world, the effects): count them together. */
function takeCount(gl: THREE.WebGLRenderer) {
  const count = { calls: gl.info.render.calls, triangles: gl.info.render.triangles }
  gl.info.autoReset = false
  gl.info.reset()
  return count
}

/** Draw calls and triangles of the last frame, for the performance check in tests. */
function GlInfo() {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  const last = useRef({ calls: 0, triangles: 0 })
  useFrame(() => {
    last.current = takeCount(gl)
  })
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS === '1') Object.assign(window, { __rawiScene: scene, __rawiCam: camera })
    // Test builds only: a cut-away view (everything above y cut off) from a fixed camera.
    if (import.meta.env.VITE_USE_EMULATORS === '1') {
      ;(window as unknown as { __rawiCutaway?: (y: number | null, cam?: number[]) => void }).__rawiCutaway = (y, cam) => {
        gl.clippingPlanes = y === null ? [] : [new THREE.Plane(new THREE.Vector3(0, -1, 0), y)]
        cameraOverride.on = !!cam
        if (cam) {
          camera.position.set(cam[0], cam[1], cam[2])
          camera.lookAt(cam[3], cam[4], cam[5])
        }
      }
    }
    const w = window as unknown as { __rawiGl?: () => Record<string, number> }
    w.__rawiGl = () => ({
      calls: last.current.calls,
      triangles: last.current.triangles,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
    })
    return () => {
      delete w.__rawiGl
    }
  }, [gl, camera, scene])
  return null
}

/** The colour of dust in this light: sand, lit by the sky and the sun. */
function dustColor(l: Light) {
  const sand = new THREE.Color('#e8cb9f')
  const sky = new THREE.Color(l.hemiSky).multiplyScalar(l.hemiIntensity * 0.5)
  return sand.multiply(sky.add(new THREE.Color(l.sunColor).multiplyScalar(l.sunIntensity * 0.32)))
}

/** Marks a part of the world as on screen: rendered last inside its Suspense boundary. */
function Ready({ part }: { part: WorldPart }) {
  const mark = useWorldReady((s) => s.mark)
  useEffect(() => mark(part), [mark, part])
  return null
}

/**
 * Once every part is on screen, compile the shaders before the loading screen lifts (otherwise
 * the first frames stall while the GPU builds them), then let two frames draw the finished city.
 */
function Warmup({ low }: { low: boolean }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const all = useWorldReady((s) => WORLD_PARTS.every((p) => s.parts.includes(p)))
  useEffect(() => {
    if (!all) return
    let live = true
    let raf = 0
    const finish = () => {
      if (!live) return
      live = false
      raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => useWorldReady.getState().setReady())))
    }
    // A slow or missing parallel compile must not keep the player waiting for ever.
    const guard = window.setTimeout(finish, 8000)
    // With effects the world is drawn into a picture first, with shaders of its own that cannot be
    // asked for ahead: the frames drawn behind the loading screen build them instead.
    if (low) gl.compileAsync(scene, camera).then(finish, finish)
    else raf = requestAnimationFrame(() => (raf = requestAnimationFrame(finish)))
    return () => {
      live = false
      window.clearTimeout(guard)
      cancelAnimationFrame(raf)
    }
  }, [all, gl, scene, camera, low])
  return null
}

/** Test builds: keep full quality on a slow test machine, for pictures (?fx=full). */
const HOLD_QUALITY = import.meta.env.VITE_USE_EMULATORS === '1' && /fx=(full|lite)/.test(window.location.search)
const LITE = HOLD_QUALITY && window.location.search.includes('fx=lite')

/**
 * Sharpness: the pixel density the world is drawn at. A retina screen at its full density costs four
 * times the pixels of a plain one, so the world starts a little below it and drops to plain pixels
 * whenever the frame rate sinks (and climbs back when there is room again). Tetapan can fix it instead.
 */
function useSharpness(low: boolean) {
  const want = useSetting('sharp')
  const glow = useSetting('glow')
  const screen = window.devicePixelRatio || 1
  const top = Math.min(screen, low ? 1.25 : 1.5)
  const [reduced, setReduced] = useState(false)
  // The costly effects go first and stay off (switching them back and forth would itself stutter).
  const [effects, setEffects] = useState(!LITE)
  const decline = () => {
    if (HOLD_QUALITY) return
    if (effects && !low) setEffects(false)
    else setReduced(true)
  }
  const dpr = want === 'plain' ? 1 : want === 'fine' ? Math.min(screen, 2) : reduced ? 1 : top
  return { dpr, effects: effects && glow, decline, incline: () => setReduced(false) }
}

/** The sky goes with the traveller, however far out of the town. */
function Overhead({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ camera }) => {
    if (inCountry(camera.position.x, camera.position.z)) ref.current?.position.copy(camera.position)
    else ref.current?.position.set(0, 0, 0)
  })
  return <group ref={ref}>{children}</group>
}

export default function MadinahWorld() {
  const phase = usePhase()
  const low = useLowQuality()
  const light = LIGHTS[phase]
  const sharp = useSharpness(low)
  const dust = useMemo(() => dustColor(light), [light])
  const wrap = useRef<HTMLDivElement>(null)
  // Behind the settings the city waits, undrawn: nothing moves, and the device rests.
  const reading = useSettings((s) => s.page !== null)
  const opened = useWorldReady((s) => s.opened)

  useEffect(() => attachKeyboard(), [])
  useEffect(() => (wrap.current ? attachLook(wrap.current) : undefined), [])
  // A fresh visit loads (and lifts its loading screen) afresh.
  useEffect(() => () => useWorldReady.getState().reset(), [])

  return (
    <div ref={wrap} className="world__canvas" data-phase={phase} data-quality={low ? 'low' : 'high'}>
      <Canvas
        frameloop={reading && opened ? 'never' : 'always'}
        shadows={!low}
        dpr={sharp.dpr}
        // Opaque: the soft edges of hair must not let the page's dark blue background through.
        gl={{ antialias: !low, alpha: false, powerPreference: 'high-performance' }}
        camera={{ fov: 50, near: 0.2, far: 4000, position: [0, 4, 186] }}
      >
        <PerformanceMonitor flipflops={4} onDecline={sharp.decline} onIncline={sharp.incline} onFallback={sharp.decline} />
        <Exposure value={light.exposure} />
        <fog attach="fog" args={[light.fog, 220, 3200]} />
        <Overhead>
          <DuskSky palette={light.sky} />
          {light.stars && <Stars radius={700} depth={80} count={phase === 'night' ? 3000 : 900} factor={6} fade speed={0} />}
        </Overhead>
        <hemisphereLight args={[light.hemiSky, light.hemiGround, light.hemiIntensity]} />
        <SunLight light={light} shadowSize={low ? 0 : 2048} />
        <GlInfo />
        {/* The masjid's lanterns and gate lamps: a few lights, hung at the lamps nearest the player. */}
        <LampPool phase={phase} low={low} />
        <HouseLight phase={phase} />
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
        <AssetBoundary>
          <Suspense fallback={null}>
            <Player fill={light.fill} />
            {/* After the player, so what it carries follows the hand in the same frame. */}
            <Bab1World />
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
        <Ramai fill={light.fill} />
        {!low && (
          <Suspense fallback={null}>
            <Effects full={sharp.effects} />
          </Suspense>
        )}
        <Warmup low={low} />
      </Canvas>
    </div>
  )
}
