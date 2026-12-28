import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, PerformanceMonitor, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { useLessMotion } from '../app/settings'
import { DuskSky } from './DuskSky'
import type { HeroId } from '../firebase/heroes'
import { CHARACTERS } from './madinah/characters'
import { NABAWI, STAGE_LIGHT, STAGE_SKY, STAGE_SUN } from './pentasLight'
import { Platform, PLATFORM_HEIGHT } from './Platform'
import { useGambar } from './gambar'
import './cubaLagi'

/*
 * The open court before Masjid Nabawi on a clear morning, where the four travellers wait: the same
 * models that walk in Madinah. Each stands on a turning platform; the chosen one steps forward and
 * can be turned all the way round by dragging (or with the buttons).
 *
 * The masjid stands 158 m away and never moves, so it is a picture taken of the Blender model
 * (tools/pentas) and not the 330,000-triangle model itself: this screen has to open fast and run
 * smoothly on a phone. Keep it so, with no full-screen effects (bloom and the like) either.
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

/** Paved court. Pale dry stone. */
function Courtyard() {
  const maps = useGambar(FLOOR)
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ ...maps, color: '#e3d8c6', roughness: 1, metalness: 0 })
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
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.85, 0.82) * (0.45 + 0.9 * grey), 0.72);`,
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

const NABAWI_PICTURE = '/textures/pentas/nabawi-pagi.webp'
/** The plane the picture was taken on (printed by tools/pentas/ambil.cjs). */
const PICTURE = { x0: -37, x1: 79, y0: 0, y1: 59, z: -150 }

/** Masjid Nabawi seen from its court. */
function Nabawi({ rtl }: { rtl: boolean }) {
  const picture = useGambar(NABAWI_PICTURE)
  const material = useMemo(() => {
    const map = picture.clone()
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    map.needsUpdate = true
    // Its light and colours are already in the picture.
    return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false })
  }, [picture])
  const x = (PICTURE.x0 + PICTURE.x1) / 2 - (rtl ? NABAWI.side * 2 : 0)
  return (
    <mesh material={material} position={[x, (PICTURE.y0 + PICTURE.y1) / 2, PICTURE.z]}>
      <planeGeometry args={[PICTURE.x1 - PICTURE.x0, PICTURE.y1 - PICTURE.y0]} />
    </mesh>
  )
}

/** Brass lanterns on stone feet along the court, unlit by day. */
const LANTERN = (() => {
  const v = (x: number, y: number) => new THREE.Vector2(x, y)
  const brass = [
    new THREE.CylinderGeometry(0.022, 0.032, 1.5, 12).translate(0, 1.05, 0),
    new THREE.LatheGeometry([v(0.03, 1.74), v(0.06, 1.77), v(0.045, 1.8), v(0.13, 1.84), v(0.14, 1.87), v(0.12, 1.88), v(0.0, 1.88)], 8),
    new THREE.LatheGeometry([v(0.145, 2.24), v(0.15, 2.26), v(0.12, 2.3), v(0.11, 2.36), v(0.06, 2.43), v(0.02, 2.47), v(0.03, 2.5), v(0.012, 2.54), v(0, 2.6)], 8),
    ...Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).map((a) => new THREE.CylinderGeometry(0.007, 0.007, 0.38, 6).translate(Math.sin(a) * 0.137, 2.06, Math.cos(a) * 0.137)),
  ]
  return {
    foot: new THREE.LatheGeometry([v(0.2, 0), v(0.2, 0.12), v(0.17, 0.15), v(0.11, 0.2), v(0.09, 0.3), v(0.05, 0.34)], 8),
    brass: mergeGeometries(brass),
    glass: new THREE.LatheGeometry([v(0.105, 1.88), v(0.135, 2.0), v(0.13, 2.14), v(0.1, 2.24)], 8),
  }
})()

function Lantern({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={LANTERN.foot} castShadow>
        <meshStandardMaterial color="#e4dccd" roughness={0.8} />
      </mesh>
      <mesh geometry={LANTERN.brass} castShadow>
        <meshStandardMaterial color="#b98a3c" metalness={0.85} roughness={0.38} />
      </mesh>
      <mesh geometry={LANTERN.glass}>
        <meshStandardMaterial color="#f3ead6" roughness={0.25} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function CameraRig({ focus, count, rtl }: { focus: number; count: number; rtl: boolean }) {
  const aspect = useThree((s) => s.size.width / s.size.height)
  const look = useRef(new THREE.Vector3(0, 1.1, 0))
  const goalRef = useRef(new THREE.Vector3())
  const reduced = useLessMotion()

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
  const tex = useGambar(PALM_TEX)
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
      { geometry: (nodes.pelepah as THREE.Mesh).geometry, material: new THREE.MeshStandardMaterial({ map: colour(tex.frond), color: '#aeb893', alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 }) },
    ]
  }, [nodes, tex])
  const place = useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return
    const at = new THREE.Object3D()
    COURT_PALMS.forEach(([x, z, turn, scale], i) => {
      at.position.set(x, 0, z)
      at.rotation.y = turn
      at.scale.setScalar(scale)
      at.updateMatrix()
      mesh.setMatrixAt(i, at.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [])
  return (
    <group>
      {parts.map((p, i) => (
        <instancedMesh key={i} ref={place} args={[p.geometry, p.material, COURT_PALMS.length]} />
      ))}
    </group>
  )
}

/** The court and the chosen one are loaded: tell the page after they have been drawn. */
function Ready({ first, onReady }: { first: HeroId; onReady: () => void }) {
  useGLTF(CHARACTERS[first].url)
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
  const focus = heroes.indexOf(selected)
  const [first] = useState(selected)
  // As sharp as the machine can draw smoothly.
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio, 1.75))
  // Leaving while the mouse is on someone would keep the hand cursor on the next screen.
  useEffect(() => () => void (document.body.style.cursor = ''), [])

  return (
    <Canvas
      shadows
      dpr={dpr}
      style={{ touchAction: 'none' }}
      camera={{ fov: 34, near: 0.1, far: 900, position: [0, 1.8, 9] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMappingExposure: STAGE_LIGHT.exposure }}
    >
      <PerformanceMonitor flipflops={2} onDecline={() => setDpr((d) => Math.max(1, d - 0.375))} />
      <fogExp2 attach="fog" args={[STAGE_LIGHT.fog, STAGE_LIGHT.fogDensity]} />
      <Environment frames={1} resolution={128} environmentIntensity={0.55}>
        <DuskSky palette={STAGE_SKY} />
      </Environment>
      <DuskSky palette={STAGE_SKY} />

      <hemisphereLight args={[STAGE_LIGHT.hemiSky, STAGE_LIGHT.hemiGround, STAGE_LIGHT.hemiIntensity]} />
      <directionalLight
        position={STAGE_SUN}
        color={STAGE_LIGHT.sun}
        intensity={STAGE_LIGHT.sunIntensity}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />

      <Suspense fallback={null}>
        <Courtyard />
        <Nabawi rtl={rtl} />
        <CourtPalms />
        <Ready first={first} onReady={onReady} />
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

      <DragToTurn turned={onTurn} />
      <CameraRig focus={focus} count={heroes.length} rtl={rtl} />
    </Canvas>
  )
}

useGLTF.preload([PALM_MODEL, ...Object.values(CHARACTERS).map((c) => c.url)])
useGambar.preload([NABAWI_PICTURE, ...Object.values(FLOOR), ...Object.values(PALM_TEX)])
