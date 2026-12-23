import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { DuskSky, type SkyPalette } from '../DuskSky'
import { HORIZON_COLOR, MOON_DIRECTION, SUN_DIRECTION } from '../atmosphere'
import { Bab1World } from './bab1/Bab1World'
import { Buildings } from './Buildings'
import { Doors } from './Doors'
import { HouseLight } from './HouseLight'
import { Mounts } from './Mounts'
import { Player } from './Player'
import { cameraOverride, playerPosition } from './playerState'
import { attachKeyboard, attachLook } from './input'
import { LampPool } from './LampPool'
import { AsetMadinah } from './AsetMadinah'
import { TapakV2 } from './TapakV2'
import { Pelita } from './Pelita'
import { MasjidLamps } from './MasjidLamps'
import { Gates, MasjidModel } from './Masjid'
import { ShoeRacks } from './ShoeRacks'
import { Pasar } from './Pasar'
import { phaseFromClock, useLowQuality, useWorld, type Phase } from './worldStore'
import { WORLD_PARTS, useWorldReady, type WorldPart } from './ready'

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

const DAY_SUN = new THREE.Vector3(0.35, 0.82, -0.45).normalize()

const LIGHTS: Record<Phase, Light> = {
  day: {
    sky: { zenith: '#3f78bd', mid: '#8fbbe0', horizon: '#ecdcbc', glow: '#fff1c8', sun: DAY_SUN, moon: MOON_DIRECTION },
    // The light comes from where the sun is drawn in the sky (north-east, a summer morning),
    // so the mosque's gate and the hall's courtyard face are lit, not in shade.
    sun: DAY_SUN,
    sunColor: '#fff0d4',
    sunIntensity: 2.6,
    hemiSky: '#c9dcef',
    hemiGround: '#b8895a',
    hemiIntensity: 0.95,
    fog: '#dccfb4',
    stars: false,
    exposure: 0.86,
    fill: 0.3,
  },
  dusk: {
    sky: { zenith: '#121a38', mid: '#4a3f66', horizon: HORIZON_COLOR, glow: '#ffb070', sun: SUN_DIRECTION, moon: MOON_DIRECTION },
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
    sky: { zenith: '#04070f', mid: '#0c1530', horizon: '#26324f', glow: '#3a4a74', sun: new THREE.Vector3(0, -1, 0), moon: new THREE.Vector3(-0.3, 0.55, -1).normalize() },
    sun: new THREE.Vector3(-0.35, 0.75, -0.55).normalize(),
    sunColor: '#b4c6ec',
    sunIntensity: 0.6,
    hemiSky: '#3d5890',
    hemiGround: '#2a2230',
    hemiIntensity: 0.55,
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

/** Draw calls and triangles of the last frame, for the performance check in tests. */
function GlInfo() {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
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
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries,
      textures: gl.info.memory.textures,
    })
    return () => {
      delete w.__rawiGl
    }
  }, [gl, camera, scene])
  return null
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
function Warmup() {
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
    gl.compileAsync(scene, camera).then(finish, finish)
    return () => {
      live = false
      window.clearTimeout(guard)
      cancelAnimationFrame(raf)
    }
  }, [all, gl, scene, camera])
  return null
}

/**
 * Sharpness: the pixel density the world is drawn at. A retina screen at its full density costs four
 * times the pixels of a plain one, so the world starts a little below it and drops to plain pixels
 * whenever the frame rate sinks (and climbs back when there is room again).
 */
function useSharpness(low: boolean) {
  const top = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 1.5)
  const [reduced, setReduced] = useState(false)
  return { dpr: reduced ? 1 : top, setReduced }
}

export default function MadinahWorld() {
  const phase = usePhase()
  const low = useLowQuality()
  const light = LIGHTS[phase]
  const sharp = useSharpness(low)
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => attachKeyboard(), [])
  useEffect(() => (wrap.current ? attachLook(wrap.current) : undefined), [])
  // A fresh visit loads (and lifts its loading screen) afresh.
  useEffect(() => () => useWorldReady.getState().reset(), [])

  return (
    <div ref={wrap} className="world__canvas" data-phase={phase} data-quality={low ? 'low' : 'high'}>
      <Canvas
        shadows={!low}
        dpr={sharp.dpr}
        gl={{ antialias: !low, powerPreference: 'high-performance' }}
        camera={{ fov: 50, near: 0.2, far: 4000, position: [0, 4, 186] }}
      >
        <PerformanceMonitor flipflops={4} onDecline={() => sharp.setReduced(true)} onIncline={() => sharp.setReduced(false)} onFallback={() => sharp.setReduced(true)} />
        <Exposure value={light.exposure} />
        <fog attach="fog" args={[light.fog, 220, 3200]} />
        <DuskSky palette={light.sky} />
        {light.stars && <Stars radius={700} depth={80} count={phase === 'night' ? 3000 : 900} factor={6} fade speed={0} />}
        <hemisphereLight args={[light.hemiSky, light.hemiGround, light.hemiIntensity]} />
        <SunLight light={light} shadowSize={low ? 0 : 2048} />
        <GlInfo />
        {/* The masjid's lanterns and gate lamps: a few lights, hung at the lamps nearest the player. */}
        <LampPool phase={phase} low={low} />
        <HouseLight phase={phase} />
        <Suspense fallback={null}>
          <Buildings />
          <MasjidModel />
          <Gates phase={phase} />
          <MasjidLamps phase={phase} />
          <ShoeRacks />
          <Pasar />
          <Doors />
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
            <Mounts />
            <Ready part="animals" />
          </Suspense>
        </AssetBoundary>
        <Warmup />
      </Canvas>
    </div>
  )
}
