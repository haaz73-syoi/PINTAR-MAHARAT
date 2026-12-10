import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, Sparkles, Stars } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { DuskSky } from './DuskSky'
import { HORIZON_COLOR, SUN_DIRECTION } from './atmosphere'
import { GreatMosque } from './architecture/GreatMosque'
import { Palm } from './Palm'
import type { HeroId } from '../firebase/heroes'

/*
 * The mosque courtyard at dusk, where the four travellers wait.
 * The figures are stand-ins (a robe, a head, a headdress) until the real
 * characters are modelled; they carry each character's colours and height.
 */

interface Look {
  height: number
  robe: string
  sash: string
  head: 'imamah' | 'kufiyyah' | 'taqiyah' | 'hijab'
  headColor: string
}

// Colours and headwear follow the owner's sketches in docs/cerita/lakaran.
const LOOKS: Record<HeroId, Look> = {
  hamzah: { height: 1.6, robe: '#dcc59b', sash: '#a35a2a', head: 'taqiyah', headColor: '#efe6d6' },
  idris: { height: 1.38, robe: '#7a5233', sash: '#6a462b', head: 'taqiyah', headColor: '#8a6a4e' },
  umar: { height: 1.76, robe: '#a8916c', sash: '#d3c29c', head: 'imamah', headColor: '#e8dcc4' },
  asiah: { height: 1.5, robe: '#2c3350', sash: '#2c3350', head: 'hijab', headColor: '#6b7484' },
}

const SKIN = '#c99a74'
const SPACING = 1.55
const STEP = 1.1

function slotX(index: number, count: number, rtl: boolean) {
  const x = (index - (count - 1) / 2) * SPACING
  return rtl ? -x : x
}

/** A robe turned on a lathe: wide at the hem, narrow at the shoulders. */
function robeGeometry(h: number) {
  const pts = [
    [0, 0],
    [0.3, 0],
    [0.3, 0.04],
    [0.24, h * 0.3],
    [0.2, h * 0.5],
    [0.21, h * 0.66],
    [0.215, h * 0.76],
    [0.17, h * 0.81],
    [0.07, h * 0.835],
    [0, h * 0.835],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  return new THREE.LatheGeometry(pts, 28)
}

function Headwear({ look, top }: { look: Look; top: number }) {
  const r = 0.115
  const mat = <meshStandardMaterial color={look.headColor} roughness={0.85} />
  switch (look.head) {
    case 'imamah':
      return (
        <group position={[0, top + r * 0.8, 0]}>
          <mesh castShadow scale={[1, 0.55, 1]}>
            <sphereGeometry args={[r * 1.18, 24, 16]} />
            {mat}
          </mesh>
          <mesh castShadow rotation-x={Math.PI / 2} position-y={-0.02}>
            <torusGeometry args={[r * 1.02, 0.045, 10, 28]} />
            {mat}
          </mesh>
        </group>
      )
    case 'taqiyah':
      return (
        <mesh castShadow position={[0, top + r * 0.95, 0]}>
          <sphereGeometry args={[r * 1.04, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.4]} />
          {mat}
        </mesh>
      )
    case 'kufiyyah':
      return (
        <group position={[0, top + r * 0.75, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[r * 1.12, 24, 16, 0, Math.PI * 2, 0, Math.PI / 1.7]} />
            {mat}
          </mesh>
          {/* the cloth falls over the shoulders */}
          <mesh castShadow position={[0, -0.2, -0.02]}>
            <cylinderGeometry args={[r * 1.1, 0.2, 0.3, 24, 1, true]} />
            <meshStandardMaterial color={look.headColor} roughness={0.85} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation-x={Math.PI / 2} position-y={0.05}>
            <torusGeometry args={[r * 1.1, 0.02, 8, 28]} />
            <meshStandardMaterial color="#1c1a1a" roughness={0.7} />
          </mesh>
        </group>
      )
    case 'hijab':
      return (
        <group position={[0, top + r * 0.7, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[r * 1.16, 24, 16]} />
            {mat}
          </mesh>
          <mesh castShadow position={[0, -0.27, 0]}>
            <cylinderGeometry args={[r * 1.12, 0.3, 0.46, 24]} />
            {mat}
          </mesh>
        </group>
      )
  }
}

function Figure({
  id,
  index,
  count,
  rtl,
  selected,
  hovered,
  onPick,
  onHover,
}: {
  id: HeroId
  index: number
  count: number
  rtl: boolean
  selected: boolean
  hovered: boolean
  onPick: (id: HeroId) => void
  onHover: (id: HeroId | null) => void
}) {
  const look = LOOKS[id]
  const group = useRef<THREE.Group>(null)
  const ring = useRef<THREE.MeshBasicMaterial>(null)
  const robe = useMemo(() => robeGeometry(look.height), [look.height])
  const neck = look.height * 0.83
  const headY = neck + 0.12
  const phase = index * 1.3

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const ease = 1 - Math.exp(-delta * 5)
    const x = slotX(index, count, rtl)
    g.position.x += (x - g.position.x) * ease
    g.position.z += ((selected ? STEP : 0) - g.position.z) * ease
    // A slow breath, and the chosen one turns a little towards the viewer.
    const t = state.clock.elapsedTime
    g.scale.y = 1 + Math.sin(t * 1.4 + phase) * 0.006
    g.rotation.y += ((selected ? 0 : -x * 0.06) - g.rotation.y) * ease
    if (ring.current) {
      const target = selected ? 0.9 : hovered ? 0.45 : 0.12
      ring.current.opacity += (target - ring.current.opacity) * ease
    }
  })

  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onPick(id)
  }

  return (
    <group
      ref={group}
      position={[slotX(index, count, rtl), 0, 0]}
      onClick={pick}
      onPointerOver={(e) => {
        e.stopPropagation()
        onHover(id)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        onHover(null)
        document.body.style.cursor = ''
      }}
    >
      <mesh geometry={robe} castShadow receiveShadow>
        <meshStandardMaterial color={look.robe} roughness={0.9} />
      </mesh>
      {/* a sash at the waist */}
      <mesh position-y={look.height * 0.46} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.205, 0.022, 8, 28]} />
        <meshStandardMaterial color={look.sash} roughness={0.8} />
      </mesh>
      <mesh castShadow position-y={headY}>
        <sphereGeometry args={[0.115, 24, 16]} />
        <meshStandardMaterial color={SKIN} roughness={0.75} />
      </mesh>
      <Headwear look={look} top={headY} />
      {/* the light pooled at their feet */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
        <ringGeometry args={[0.42, 0.52, 48]} />
        <meshBasicMaterial ref={ring} color="#f0d48c" transparent opacity={0.12} toneMapped={false} />
      </mesh>
      {/* an easy target for a finger on a small screen */}
      <mesh visible={false} position-y={look.height / 2}>
        <cylinderGeometry args={[0.55, 0.55, look.height + 0.3, 8]} />
      </mesh>
    </group>
  )
}

/** Stone flags of the courtyard. */
function Courtyard() {
  const texture = useMemo(() => {
    const size = 256
    const c = document.createElement('canvas')
    c.width = c.height = size
    const g = c.getContext('2d')!
    g.fillStyle = '#c7a37a'
    g.fillRect(0, 0, size, size)
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const v = 196 + ((x * 7 + y * 13) % 5) * 6
        g.fillStyle = `rgb(${v} ${v - 34} ${v - 74})`
        g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60)
      }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(40, 40)
    tex.anisotropy = 8
    return tex
  }, [])
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[160, 160]} />
      <meshStandardMaterial map={texture} roughness={0.95} />
    </mesh>
  )
}

/** Brass lanterns along the courtyard, glowing warm. */
function Lantern({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={1} castShadow>
        <cylinderGeometry args={[0.04, 0.06, 2, 8]} />
        <meshStandardMaterial color="#3b2a1a" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh position-y={2.15}>
        <octahedronGeometry args={[0.2, 0]} />
        <meshStandardMaterial color="#ffcf7a" emissive="#ffae4a" emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <pointLight position-y={2.15} color="#ffb766" intensity={6} distance={7} decay={2} />
    </group>
  )
}

function CameraRig({ focus, count, rtl }: { focus: number; count: number; rtl: boolean }) {
  const aspect = useThree((s) => s.size.width / s.size.height)
  const look = useRef(new THREE.Vector3(0, 1.1, 0))
  const goalRef = useRef(new THREE.Vector3())
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useFrame((state, delta) => {
    const camera = state.camera as THREE.PerspectiveCamera
    const portrait = aspect < 1
    const fov = portrait ? 52 : 34
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    const goal = goalRef.current
    const fx = focus < 0 ? 0 : slotX(focus, count, rtl)
    const ease = reduced ? 1 : 1 - Math.exp(-delta * 2.2)
    // Desktop: the panel takes one side, so the view leans the other way.
    const lean = portrait ? 0 : (rtl ? -1 : 1) * -1.5
    goal.set(fx * 0.25 + lean, portrait ? 2.6 : 1.9, focus < 0 ? 12.5 : 10.8)
    if (portrait) goal.z += 2.5
    camera.position.lerp(goal, ease)
    goal.set(fx * 0.3 + lean, portrait ? -2.6 : 1.35, 0)
    look.current.lerp(goal, ease)
    camera.lookAt(look.current)
  })
  return null
}

export default function HeroStage({
  heroes,
  selected,
  rtl,
  onPick,
}: {
  heroes: readonly HeroId[]
  selected: HeroId
  rtl: boolean
  onPick: (id: HeroId) => void
}) {
  const [hovered, setHovered] = useState<HeroId | null>(null)
  const sun = SUN_DIRECTION.clone().multiplyScalar(160)
  const focus = heroes.indexOf(selected)

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 34, near: 0.1, far: 900, position: [0, 1.8, 9] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <fogExp2 attach="fog" args={[HORIZON_COLOR, 0.006]} />
      <Environment frames={1} resolution={128}>
        <DuskSky />
      </Environment>
      <DuskSky />
      <Stars radius={500} depth={60} count={1200} factor={6} saturation={0} fade speed={0.3} />

      <hemisphereLight args={['#7d6f9e', '#8a5532', 0.7]} />
      <directionalLight
        position={[6, 9, 7]}
        color="#ffbf7a"
        intensity={2.4}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <directionalLight position={[sun.x, sun.y + 12, sun.z]} color="#ff9a5c" intensity={1.2} />

      <Courtyard />
      <group position={[0, 0, -78]} scale={0.75}>
        <GreatMosque />
      </group>
      <Palm x={-9} z={-6} height={6.5} lean={0.12} seed={1} />
      <Palm x={9.5} z={-8} height={7.2} lean={-0.16} seed={2.4} />
      <Palm x={-14} z={-14} height={8} lean={-0.1} seed={3.1} />
      <Palm x={15} z={-16} height={7.6} lean={0.14} seed={4.7} />
      <Lantern x={-3.9} z={-1.2} />
      <Lantern x={3.9} z={-1.2} />

      {heroes.map((id, i) => (
        <Figure
          key={id}
          id={id}
          index={i}
          count={heroes.length}
          rtl={rtl}
          selected={id === selected}
          hovered={id === hovered}
          onPick={onPick}
          onHover={setHovered}
        />
      ))}

      <Sparkles count={70} scale={[12, 4, 8]} position={[0, 2, -1]} size={2} speed={0.2} color="#ffd9a0" opacity={0.5} />
      <CameraRig focus={focus} count={heroes.length} rtl={rtl} />

      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.8} />
        <Vignette offset={0.3} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  )
}
