import { useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTranslation } from 'react-i18next'
import { Environment, Sparkles, Stars } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { Dunes } from './Dunes'
import { DuskSky } from './DuskSky'
import { HORIZON_COLOR, KEY_LIGHT_DIRECTION, SUN_DIRECTION } from './atmosphere'
import { City } from './City'
import { Palm } from './Palm'
import { CITY_Z, roadX } from './terrain'

const LOOK_AT = new THREE.Vector3(0, 13, CITY_Z)
/** How far to swing the view so the city sits on the side without words. */
const SIDE_SHIFT = 40
const PORTRAIT_LOOK_Y = -16
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
// ?fx=0 turns off post-processing, for debugging and for comparison.
const effectsOn = new URLSearchParams(window.location.search).get('fx') !== '0'

/**
 * Frames the city on the side of the screen without words (right for
 * Malay and English, left for Arabic; centred on a tall phone screen),
 * with a slow, breathing drift, like the view from a camel's back.
 */
function CameraRig() {
  const { i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const aspect = useThree((s) => s.size.width / s.size.height)
  const portrait = aspect < 1
  const t = useRef(0)
  const look = useRef(new THREE.Vector3().copy(LOOK_AT))
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    const fov = portrait ? 56 : 38
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    target.copy(LOOK_AT)
    target.x = portrait ? 0 : (rtl ? 1 : -1) * SIDE_SHIFT
    // On a tall phone screen the logo and words fill the middle and
    // bottom, so look lower to lift the city into the empty top part.
    if (portrait) target.y = PORTRAIT_LOOK_Y
    const ease = reducedMotion ? 1 : 1 - Math.exp(-delta * 1.5)
    look.current.lerp(target, ease)
    if (!reducedMotion) {
      t.current += delta
      camera.position.x = Math.sin(t.current * 0.05) * 2.2
      camera.position.y = 5.2 + Math.sin(t.current * 0.11) * 0.25
    }
    camera.lookAt(look.current)
  })
  return null
}

const PALMS: [number, number, number, number][] = [
  [roadX(-48) + 21, -48, 7, 0.18],
  [roadX(-53) + 26, -53, 5.6, -0.12],
  [roadX(-45) + 29, -45, 6.2, 0.28],
  [roadX(-80) - 26, -80, 6.4, -0.22],
  [roadX(-86) - 31, -86, 7.6, 0.1],
  [roadX(-126) + 52, -126, 9, 0.12],
  [roadX(-130) + 60, -130, 8, -0.18],
  [roadX(-128) - 54, -128, 8.6, -0.1],
  [roadX(-133) - 63, -133, 7.4, 0.16],
]

/** Golden light on the city, with shadows fitted around it. */
function KeyLight() {
  const target = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(0, 0, CITY_Z)
    return o
  }, [])
  const pos = KEY_LIGHT_DIRECTION.clone().multiplyScalar(180).add(target.position)
  return (
    <>
      <primitive object={target} />
      <directionalLight
        position={pos}
        target={target}
        color="#ffbf7a"
        intensity={3.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-camera-near={10}
        shadow-camera-far={420}
      />
    </>
  )
}

export default function DesertBackdrop() {
  const sun = SUN_DIRECTION.clone().multiplyScalar(160)

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 38, near: 0.5, far: 1200, position: [0, 5.2, 24] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ camera }) => camera.lookAt(LOOK_AT)}
    >
      <fogExp2 attach="fog" args={[HORIZON_COLOR, 0.0034]} />
      {/* The sky itself, captured once, gives gold and stone their reflections. */}
      <Environment frames={1} resolution={128}>
        <DuskSky />
      </Environment>
      <DuskSky />
      <Stars radius={600} depth={80} count={1500} factor={7} saturation={0} fade speed={0.3} />

      <hemisphereLight args={['#7d6f9e', '#8a5532', 0.75]} />
      <KeyLight />
      {/* A low rim from the real sun, warming the edges that face it. */}
      <directionalLight position={[sun.x, sun.y + 12, sun.z]} color="#ff9a5c" intensity={1.1} />

      <Dunes />
      <City />
      {PALMS.map(([x, z, h, lean], i) => (
        <Palm key={i} x={x} z={z} height={h} lean={lean} seed={i * 1.7} />
      ))}

      <Sparkles count={160} scale={[60, 8, 60]} position={[0, 4, -10]} size={2.2} speed={0.25} color="#ffd9a0" opacity={0.55} />
      <CameraRig />

      {effectsOn && (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.9} />
        <Vignette offset={0.28} darkness={0.6} />
      </EffectComposer>
      )}
    </Canvas>
  )
}
