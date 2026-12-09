import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Sparkles, Stars } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { Dunes } from './Dunes'
import { DuskSky } from './DuskSky'
import { HORIZON_COLOR, SUN_DIRECTION } from './atmosphere'
import { CitySilhouette } from './CitySilhouette'
import { Palm } from './Palm'
import { roadX } from './terrain'

const LOOK_AT = new THREE.Vector3(0, 6, -200)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
// ?fx=0 turns off post-processing, for debugging and for comparison.
const effectsOn = new URLSearchParams(window.location.search).get('fx') !== '0'

/** A slow, breathing drift, like the view from a camel's back. */
function CameraDrift() {
  const t = useRef(0)
  useFrame((state, delta) => {
    if (reducedMotion) return
    t.current += delta
    const cam = state.camera
    cam.position.x = Math.sin(t.current * 0.05) * 2.2
    cam.position.y = 5.2 + Math.sin(t.current * 0.11) * 0.25
    cam.lookAt(LOOK_AT)
  })
  return null
}

const PALMS: [number, number, number, number][] = [
  [roadX(-48) + 11, -48, 7, 0.18],
  [roadX(-53) + 15, -53, 5.6, -0.12],
  [roadX(-45) + 17, -45, 6.2, 0.28],
  [roadX(-80) - 12, -80, 6.4, -0.22],
  [roadX(-86) - 16, -86, 7.6, 0.1],
  [roadX(-150) + 20, -150, 8.5, 0.2],
  [roadX(-160) - 22, -160, 8, -0.2],
  [roadX(-168) - 15, -168, 6.8, 0.15],
]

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
      <fogExp2 attach="fog" args={[HORIZON_COLOR, 0.0055]} />
      <DuskSky />
      <Stars radius={600} depth={80} count={1500} factor={7} saturation={0} fade speed={0.3} />

      <hemisphereLight args={['#6d6a9a', '#7a4a2c', 0.9]} />
      <directionalLight
        position={[sun.x, sun.y + 20, sun.z]}
        color="#ffb27a"
        intensity={2.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-camera-far={400}
      />

      <Dunes />
      <CitySilhouette />
      {PALMS.map(([x, z, h, lean], i) => (
        <Palm key={i} x={x} z={z} height={h} lean={lean} seed={i * 1.7} />
      ))}

      <Sparkles count={160} scale={[60, 8, 60]} position={[0, 4, -10]} size={2.2} speed={0.25} color="#ffd9a0" opacity={0.55} />
      <CameraDrift />

      {effectsOn && (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.9} />
        <Vignette offset={0.28} darkness={0.6} />
      </EffectComposer>
      )}
    </Canvas>
  )
}
