import { Component, useEffect, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'
import { DuskSky } from '../DuskSky'
import { kini } from '../kota/kini'
import type { Light } from './cahaya'
import { inCountry } from './medan'
import { cameraOverride, playerPosition } from './playerState'
import { WORLD_PARTS, useWorldReady, type WorldPart } from './ready'
import { useWorld, type Phase } from './worldStore'

/*
 * What every place of the game has: sun and shadows, sky, exposure, and the signs that a part of the
 * world is on screen. Shared by Madinah and the other cities (src/world/kota).
 */

/** The sun's shadow follows the player so the shadow map stays sharp. */
export function SunLight({ light, shadowSize }: { light: Light; shadowSize: number }) {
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

export function Exposure({ value }: { value: number }) {
  useFrame(({ gl }) => {
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = value
  })
  return null
}

/** If the character model cannot load, say so plainly instead of a blank world. */
export class AssetBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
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
export function GlInfo() {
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

/** Marks a part of the world as on screen: rendered last inside its Suspense boundary. */
export function Ready({ part }: { part: WorldPart }) {
  const mark = useWorldReady((s) => s.mark)
  useEffect(() => mark(part), [mark, part])
  return null
}

/**
 * Once every part is on screen, compile the shaders before the loading screen lifts (otherwise
 * the first frames stall while the GPU builds them), then let two frames draw the finished city.
 */
export function Warmup({ low }: { low: boolean }) {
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

/** The sky goes with the traveller, however far out of the town. */
function Overhead({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ camera }) => {
    if (kini.kota || inCountry(camera.position.x, camera.position.z)) ref.current?.position.copy(camera.position)
    else ref.current?.position.set(0, 0, 0)
  })
  return <group ref={ref}>{children}</group>
}

/** Sky, stars and clouds. */
export function Sky({ light, phase }: { light: Light; phase: Phase }) {
  return (
    <Overhead>
      <DuskSky palette={light.sky} />
      {light.stars && <Stars radius={700} depth={80} count={phase === 'night' ? 3000 : 900} factor={6} fade speed={0} />}
    </Overhead>
  )
}
