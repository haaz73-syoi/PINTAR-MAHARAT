import { Suspense, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, Sparkles, Stars, useGLTF, useTexture } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { DuskSky } from './DuskSky'
import { HORIZON_COLOR, SUN_DIRECTION } from './atmosphere'
import type { HeroId } from '../firebase/heroes'
import { CHARACTERS } from './madinah/characters'
import { GATES, GATE_FAR_MODEL, MASJID, MASJID_MODEL } from './madinah/masjid'
import { useGrain } from './madinah/plaster'
import { Platform, PLATFORM_HEIGHT } from './Platform'

/*
 * The open court before Masjid Nabawi at dusk, where the four travellers wait: the same models that
 * walk in Madinah, and the same masjid (built in Blender). Each stands on a turning platform; the
 * chosen one steps forward and can be turned all the way round by dragging (or with the buttons).
 */

/** How far the chosen one has been turned (radians), shared by the page's buttons and the drag. */
export interface Spin {
  goal: number
}
/** Radians for each pixel dragged: a full turn takes about 500 px. */
const PER_PIXEL = (Math.PI * 2) / 500
/** A press that moved less than this is a click on someone, not a drag. */
const CLICK = 6

const SPACING = 1.55
const STEP = 1.1

function slotX(index: number, count: number, rtl: boolean) {
  const x = (index - (count - 1) / 2) * SPACING
  return rtl ? -x : x
}

/** A character's own model, standing in its Idle clip. */
function Character({ id, phase }: { id: HeroId; phase: number }) {
  const { url, scale } = CHARACTERS[id]
  const gltf = useGLTF(url)
  const model = useMemo(() => {
    const scene = cloneSkinned(gltf.scene)
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.frustumCulled = false
    })
    return scene
  }, [gltf])
  const mixer = useMemo(() => new THREE.AnimationMixer(model), [model])
  useEffect(() => {
    const idle = THREE.AnimationClip.findByName(gltf.animations, 'Idle')
    if (!idle) return
    const action = mixer.clipAction(idle)
    action.play()
    mixer.setTime(phase) // so the four do not breathe in step
    return () => {
      mixer.stopAllAction()
    }
  }, [gltf, mixer, phase])
  useFrame((_, dt) => mixer.update(dt))
  return <primitive object={model} scale={scale} />
}

function Figure({
  id,
  index,
  count,
  rtl,
  selected,
  hovered,
  spin,
  onPick,
  onHover,
}: {
  id: HeroId
  index: number
  count: number
  rtl: boolean
  selected: boolean
  hovered: boolean
  spin: RefObject<Spin>
  onPick: (id: HeroId) => void
  onHover: (id: HeroId | null) => void
}) {
  const height = CHARACTERS[id].scale * 2
  const group = useRef<THREE.Group>(null)
  const turn = useRef<THREE.Group>(null)
  const glow = useRef(0.12)
  const ring = useRef<THREE.MeshStandardMaterial>(null)

  useFrame((_, delta) => {
    const g = group.current
    if (!g) return
    const ease = 1 - Math.exp(-delta * 5)
    const x = slotX(index, count, rtl)
    g.position.x += (x - g.position.x) * ease
    g.position.z += ((selected ? STEP : 0) - g.position.z) * ease
    const t = turn.current
    if (t) {
      // The chosen one follows the hand; the others turn back to face the viewer, the short way round.
      if (!selected) t.rotation.y = Math.atan2(Math.sin(t.rotation.y), Math.cos(t.rotation.y))
      const goal = selected ? spin.current.goal : -x * 0.06
      t.rotation.y += (goal - t.rotation.y) * (1 - Math.exp(-delta * 11))
    }
    glow.current += ((selected ? 2.4 : hovered ? 1 : 0.15) - glow.current) * ease
    if (ring.current) ring.current.emissiveIntensity = glow.current
  })

  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta <= CLICK) onPick(id)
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
      <group ref={turn}>
        <Platform ring={ring} />
        <group position-y={PLATFORM_HEIGHT}>
          <Suspense fallback={null}>
            <Character id={id} phase={index * 1.3} />
          </Suspense>
        </group>
      </group>
      {/* an easy target for a finger on a small screen */}
      <mesh visible={false} position-y={height / 2 + PLATFORM_HEIGHT}>
        <cylinderGeometry args={[0.62, 0.62, height + 0.5, 8]} />
      </mesh>
    </group>
  )
}

const FLOOR = { map: '/textures/madinah/star_tiles_diff.webp', normalMap: '/textures/madinah/star_tiles_nor_gl.webp' }
const COURT = 420

/** Paved court. The paving is dry stone, so the low sun does not mirror in it. */
function Courtyard() {
  const maps = useTexture(FLOOR)
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ ...maps, color: '#e2d3bf', roughness: 1, metalness: 0 })
    for (const t of Object.values(maps)) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(COURT / 1.6, COURT / 1.6)
      t.anisotropy = 16
      t.needsUpdate = true
    }
    m.map!.colorSpace = THREE.SRGBColorSpace
    // Marble slabs show between the stars' colours: the pattern is kept quiet under the figures.
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.52, 0.40) * (0.45 + 0.9 * grey), 0.62);`,
      )
    }
    return m
  }, [maps])
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow material={material}>
      <planeGeometry args={[COURT, COURT]} />
    </mesh>
  )
}

/** Masjid Nabawi, the model of the world outside, seen from its court. Only its outside is drawn. */
function Nabawi({ rtl }: { rtl: boolean }) {
  const masjid = useGLTF(MASJID_MODEL)
  const gate = useGLTF(GATE_FAR_MODEL)
  useGrain(masjid.scene, gate.scene)
  const outside = useMemo(() => {
    const model = masjid.scene.clone(true)
    for (const o of model.children) if (o.name.startsWith('Dalam')) o.visible = false
    return model
  }, [masjid])
  const gates = useMemo(() => GATES.map(() => gate.scene.clone(true)), [gate])
  return (
    <group position={[rtl ? -NABAWI.side : NABAWI.side, 0, NABAWI.back]} rotation-y={NABAWI.turn}>
      <primitive object={outside} dispose={null} />
      {GATES.map((g, i) => (
        <primitive key={g.id} object={gates[i]} position={[g.x, 0, g.z - MASJID.centreZ]} rotation-y={g.rotY} dispose={null} />
      ))}
    </group>
  )
}
/** Far enough for the minarets to stand whole in the picture, on the side the panel leaves open. */
const NABAWI = { side: 22, back: -158, turn: 0.72 }

/** Brass lanterns on stone feet along the court, glowing warm. */
const LANTERN = (() => {
  const v = (x: number, y: number) => new THREE.Vector2(x, y)
  return {
    foot: new THREE.LatheGeometry([v(0.2, 0), v(0.2, 0.12), v(0.17, 0.15), v(0.11, 0.2), v(0.09, 0.3), v(0.05, 0.34)], 8),
    post: new THREE.CylinderGeometry(0.022, 0.032, 1.5, 12).translate(0, 1.05, 0),
    brass: new THREE.LatheGeometry([v(0.03, 1.74), v(0.06, 1.77), v(0.045, 1.8), v(0.13, 1.84), v(0.14, 1.87), v(0.12, 1.88), v(0.0, 1.88)], 8),
    glass: new THREE.LatheGeometry([v(0.105, 1.88), v(0.135, 2.0), v(0.13, 2.14), v(0.1, 2.24)], 8),
    cap: new THREE.LatheGeometry([v(0.145, 2.24), v(0.15, 2.26), v(0.12, 2.3), v(0.11, 2.36), v(0.06, 2.43), v(0.02, 2.47), v(0.03, 2.5), v(0.012, 2.54), v(0, 2.6)], 8),
    bar: new THREE.CylinderGeometry(0.007, 0.007, 0.38, 6),
  }
})()

function Lantern({ x, z }: { x: number; z: number }) {
  const brass = <meshStandardMaterial color="#a8742c" metalness={0.85} roughness={0.38} />
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={LANTERN.foot} castShadow>
        <meshStandardMaterial color="#cbb795" roughness={0.8} />
      </mesh>
      {(['post', 'brass', 'cap'] as const).map((k) => (
        <mesh key={k} geometry={LANTERN[k]} castShadow>
          {brass}
        </mesh>
      ))}
      <mesh geometry={LANTERN.glass}>
        <meshStandardMaterial color="#ffd9a0" emissive="#ff9d3c" emissiveIntensity={1.7} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).map((a) => (
        <mesh key={a} geometry={LANTERN.bar} position={[Math.sin(a) * 0.137, 2.06, Math.cos(a) * 0.137]}>
          {brass}
        </mesh>
      ))}
      <pointLight position-y={2.05} color="#ffb766" intensity={6} distance={7} decay={2} />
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
    // The panel takes one side, so the camera follows the chosen one from the other side:
    // whoever is chosen always stands in the open, close enough to see the face.
    const lean = portrait ? 0 : (rtl ? -1 : 1) * -1.3
    const follow = portrait ? 0.25 : 1
    goal.set(fx * follow + lean, portrait ? 2.8 : 1.75, focus < 0 ? 12.5 : portrait ? 10.8 : 7.6)
    if (portrait) goal.z += 2.5
    camera.position.lerp(goal, ease)
    goal.set(fx * (portrait ? 0.3 : 1) + lean, portrait ? -2.4 : 1.32, 0)
    look.current.lerp(goal, ease)
    camera.lookAt(look.current)
  })
  return null
}

const PALM_MODEL = '/models/alam/kurma-rendah.glb'
const PALM_TEX = { bark: '/textures/madinah/kurma_batang_diff.webp', frond: '/textures/madinah/kurma_pelepah_diff.webp' }
/** x, z, turn, scale. */
const COURT_PALMS = [[-19, -26, 0.4, 1.35], [-27, -40, 2.1, 1.5], [21, -29, 1.3, 1.4], [30, -43, 3.6, 1.55], [38, -60, 5, 1.6], [-38, -58, 4.2, 1.6]]

/** The date palms of the world outside (built in Blender), at the sides of the court. */
function CourtPalms() {
  const { nodes } = useGLTF(PALM_MODEL)
  const tex = useTexture(PALM_TEX)
  const parts = useMemo(() => {
    const colour = (t: THREE.Texture) => {
      const c = t.clone()
      c.wrapS = c.wrapT = THREE.RepeatWrapping
      c.colorSpace = THREE.SRGBColorSpace
      c.anisotropy = 8
      c.needsUpdate = true
      return c
    }
    return [
      { geometry: (nodes.batang as THREE.Mesh).geometry, material: new THREE.MeshStandardMaterial({ map: colour(tex.bark), color: new THREE.Color(1.3, 1.22, 1.12), roughness: 0.95 }) },
      { geometry: (nodes.pelepah as THREE.Mesh).geometry, material: new THREE.MeshStandardMaterial({ map: colour(tex.frond), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 }) },
    ]
  }, [nodes, tex])
  return (
    <group>
      {COURT_PALMS.map(([x, z, turn, scale]) => (
        <group key={x} position={[x, 0, z]} rotation-y={turn} scale={scale}>
          {parts.map((p, i) => (
            <mesh key={i} geometry={p.geometry} material={p.material} />
          ))}
        </group>
      ))}
    </group>
  )
}

/** The masjid and its court are loaded: tell the page after they have been drawn. */
function Ready({ onReady }: { onReady: () => void }) {
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 3) onReady()
  })
  return null
}

/** Dragging anywhere on the stage turns the chosen one. */
function DragToTurn({ turned }: { turned: (radians: number) => void }) {
  const canvas = useThree((s) => s.gl.domElement)
  useEffect(() => {
    let last: number | null = null
    let moved = 0
    const down = (e: PointerEvent) => {
      if (!e.isPrimary) return
      last = e.clientX
      moved = 0
    }
    const move = (e: PointerEvent) => {
      if (last === null || !e.isPrimary) return
      const dx = e.clientX - last
      last = e.clientX
      moved += Math.abs(dx)
      if (moved > CLICK) turned(dx * PER_PIXEL)
    }
    const up = () => {
      last = null
    }
    canvas.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [canvas, turned])
  return null
}

export default function HeroStage({
  heroes,
  selected,
  rtl,
  spin,
  onTurn,
  onPick,
  onReady,
}: {
  heroes: readonly HeroId[]
  selected: HeroId
  rtl: boolean
  spin: RefObject<Spin>
  onTurn: (radians: number) => void
  onPick: (id: HeroId) => void
  onReady: () => void
}) {
  const [hovered, setHovered] = useState<HeroId | null>(null)
  const sun = SUN_DIRECTION.clone().multiplyScalar(160)
  const focus = heroes.indexOf(selected)

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      style={{ touchAction: 'none' }}
      camera={{ fov: 34, near: 0.1, far: 900, position: [0, 1.8, 9] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <fogExp2 attach="fog" args={[HORIZON_COLOR, 0.0032]} />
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

      <Suspense fallback={null}>
        <Courtyard />
        <Nabawi rtl={rtl} />
        <CourtPalms />
        <Ready onReady={onReady} />
      </Suspense>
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
          spin={spin}
          onPick={onPick}
          onHover={setHovered}
        />
      ))}

      <Sparkles count={70} scale={[12, 4, 8]} position={[0, 2, -1]} size={2} speed={0.2} color="#ffd9a0" opacity={0.5} />
      <DragToTurn turned={onTurn} />
      <CameraRig focus={focus} count={heroes.length} rtl={rtl} />

      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.8} />
        <Vignette offset={0.3} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  )
}

useGLTF.preload([MASJID_MODEL, GATE_FAR_MODEL, PALM_MODEL, ...Object.values(CHARACTERS).map((c) => c.url)])
useTexture.preload(Object.values(FLOOR))
