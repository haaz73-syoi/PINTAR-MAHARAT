/*
 * Bab 1 in the world: the people (stand-in figures until the real characters are modelled),
 * the guesthouse porch, the horses' trough under its palm-leaf shade, the caravan's bench and
 * sacks, the writing desk, what the traveller carries, the hint marker, and the one thing
 * within reach for the E key / tap button.
 */
import { useEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { litByLamps } from '../bahanPasar'
import { bual } from '../bual'
import { EXTRA_SOLIDS } from '../collide'
import { input } from '../input'
import { HOUSE_OF_LEARNING, houseAt, insideHouse, type Box } from '../layout'
import { questNear, questWins, ride } from '../mounts'
import { lampsAt } from '../pasar'
import { playerHand, playerLevel, playerPosition } from '../playerState'
import { BAB1_SOLIDS, BENCH, GUESTHOUSE, PLACES, PORCH, SACKS, TROUGH, placeOf, porchPosts, type Place } from './places'
import { pool, sheet, waterMaterial, waterTime } from '../air'
import { inHand, type TargetId } from './plan'
import { useWorldReady } from '../ready'
import { lessMotion } from '../../../app/settings'
import { activeHint, useBab1 } from './store'

/* ---------------------------------------------------------------- people */

interface Look {
  height: number
  robe: string
  sash: string
  head: 'imamah' | 'kufiyyah' | 'taqiyah'
  headColor: string
}

// Stand-ins: plain robes in sand and earth colours, everyone fully covered.
const LOOKS: Partial<Record<TargetId, Look>> = {
  penjaga: { height: 1.72, robe: '#8a6a48', sash: '#5a4330', head: 'kufiyyah', headColor: '#e6dccb' },
  tuan: { height: 1.68, robe: '#cdbb95', sash: '#7d5a36', head: 'imamah', headColor: '#f1ebdf' },
  kain: { height: 1.66, robe: '#6c7a8c', sash: '#3f4856', head: 'imamah', headColor: '#e8dcc4' },
  manuskrip: { height: 1.7, robe: '#4f5e4b', sash: '#2f3a2c', head: 'taqiyah', headColor: '#efe6d6' },
  guru: { height: 1.74, robe: '#ece4d3', sash: '#b39a6c', head: 'imamah', headColor: '#faf6ee' },
}

const SKIN = '#c99a74'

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
  return new THREE.LatheGeometry(pts, 20)
}

function Headwear({ look, top }: { look: Look; top: number }) {
  const r = 0.115
  const mat = <meshStandardMaterial color={look.headColor} roughness={0.85} />
  if (look.head === 'imamah') {
    return (
      <group position={[0, top + r * 0.8, 0]}>
        <mesh castShadow scale={[1, 0.55, 1]}>
          <sphereGeometry args={[r * 1.18, 18, 12]} />
          {mat}
        </mesh>
        <mesh castShadow rotation-x={Math.PI / 2} position-y={-0.02}>
          <torusGeometry args={[r * 1.02, 0.045, 8, 20]} />
          {mat}
        </mesh>
      </group>
    )
  }
  if (look.head === 'taqiyah') {
    return (
      <mesh castShadow position={[0, top + r * 0.95, 0]}>
        <sphereGeometry args={[r * 1.04, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2.4]} />
        {mat}
      </mesh>
    )
  }
  return (
    <group position={[0, top + r * 0.75, 0]}>
      <mesh castShadow>
        <sphereGeometry args={[r * 1.12, 18, 12, 0, Math.PI * 2, 0, Math.PI / 1.7]} />
        {mat}
      </mesh>
      <mesh castShadow position={[0, -0.2, -0.02]}>
        <cylinderGeometry args={[r * 1.1, 0.2, 0.3, 18, 1, true]} />
        <meshStandardMaterial color={look.headColor} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-y={0.05}>
        <torusGeometry args={[r * 1.1, 0.02, 6, 20]} />
        <meshStandardMaterial color="#1c1a1a" roughness={0.7} />
      </mesh>
    </group>
  )
}

/** A person: robe, sash, sleeves, head and headwear, breathing a little. */
function Person({ place, look }: { place: Place; look: Look }) {
  const ref = useRef<THREE.Group>(null)
  const robe = useMemo(() => robeGeometry(look.height), [look.height])
  const neck = look.height * 0.83
  const headY = neck + 0.12
  const phase = place.x * 0.37
  useFrame(({ clock }) => {
    if (ref.current) ref.current.scale.y = 1 + Math.sin(clock.elapsedTime * 1.4 + phase) * 0.006
  })
  return (
    <group ref={ref} position={[place.x, 0, place.z]} rotation-y={place.face ?? 0}>
      <mesh geometry={robe} castShadow receiveShadow>
        <meshStandardMaterial color={look.robe} roughness={0.9} />
      </mesh>
      <mesh position-y={look.height * 0.46} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.205, 0.022, 6, 20]} />
        <meshStandardMaterial color={look.sash} roughness={0.8} />
      </mesh>
      {/* sleeves down to the wrists, hands folded in front */}
      {[-1, 1].map((side) => (
        <mesh key={side} castShadow position={[side * 0.2, look.height * 0.6, 0.06]} rotation={[0.35, 0, side * 0.12]}>
          <cylinderGeometry args={[0.055, 0.075, look.height * 0.32, 10]} />
          <meshStandardMaterial color={look.robe} roughness={0.9} />
        </mesh>
      ))}
      <mesh castShadow position={[0, look.height * 0.47, 0.17]}>
        <sphereGeometry args={[0.06, 12, 8]} />
        <meshStandardMaterial color={SKIN} roughness={0.75} />
      </mesh>
      <mesh castShadow position-y={headY}>
        <sphereGeometry args={[0.115, 18, 12]} />
        <meshStandardMaterial color={SKIN} roughness={0.75} />
      </mesh>
      <Headwear look={look} top={headY} />
    </group>
  )
}

/** Salim, the date seller: the owner's Blender model (tools/blender/npc/salim.py), breathing a little. */
const SALIM_MODEL = '/models/npc/salim.glb'

function Salim({ place }: { place: Place }) {
  const gltf = useGLTF(SALIM_MODEL)
  const ref = useRef<THREE.Group>(null)
  const model = useMemo(() => {
    const m = gltf.scene.clone(true)
    const at = [0, 0, 0]
    lampsAt(place.x, 1.35, place.z, at)
    const lamps = new THREE.Vector3().fromArray(at)
    m.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.material = (mesh.material as THREE.Material).clone()
      litByLamps(mesh.material, lamps)
    })
    return m
  }, [gltf.scene, place.x, place.z])
  useFrame(({ clock }) => {
    if (ref.current) ref.current.scale.y = 1 + Math.sin(clock.elapsedTime * 1.4 + place.x * 0.37) * 0.006
  })
  // A step back from the counter, so his bowl clears the baskets on it.
  const face = place.face ?? 0
  return (
    <group ref={ref} position={[place.x - Math.sin(face) * 0.3, 0, place.z - Math.cos(face) * 0.3]} rotation-y={face}>
      <primitive object={model} />
    </group>
  )
}
useGLTF.preload(SALIM_MODEL)

/** People stand where they are: a small solid post so the traveller does not walk through them. */
const PEOPLE_SOLIDS: Box[] = PLACES.filter((p) => p.person).map((p) => ({
  minX: p.x - 0.28,
  maxX: p.x + 0.28,
  minZ: p.z - 0.28,
  maxZ: p.z + 0.28,
  height: 1.8,
}))

/* ---------------------------------------------------------------- things */

const WOOD = '#7a5434'
const PALM = '#a8874f'
const CLAY = '#b4703f'
const SACK = '#bfa676'

function Wood({ p, s, r = 0 }: { p: [number, number, number]; s: [number, number, number]; r?: number }) {
  return (
    <mesh position={p} rotation-y={r} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={WOOD} roughness={0.85} />
    </mesh>
  )
}

/** A clay jar on a lathe. */
const JAR = (() => {
  const pts = [
    [0, 0],
    [0.11, 0],
    [0.17, 0.08],
    [0.2, 0.2],
    [0.18, 0.32],
    [0.1, 0.4],
    [0.075, 0.44],
    [0.09, 0.47],
    [0.075, 0.47],
    [0.065, 0.44],
    [0, 0.44],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  return new THREE.LatheGeometry(pts, 18)
})()

function Jar({ p, s = 1 }: { p: [number, number, number]; s?: number }) {
  return (
    <mesh geometry={JAR} position={p} scale={s} castShadow receiveShadow>
      <meshStandardMaterial color={CLAY} roughness={0.9} />
    </mesh>
  )
}

/** A rounded sack of dates. */
function Sack({ p, r = 0, s = 1 }: { p: [number, number, number]; r?: number; s?: number }) {
  return (
    <group position={p} rotation-y={r} scale={s}>
      <mesh castShadow receiveShadow position-y={0.28} scale={[0.34, 0.3, 0.26]}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color={SACK} roughness={1} />
      </mesh>
      <mesh castShadow position-y={0.6} scale={[0.1, 0.08, 0.1]}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color={SACK} roughness={1} />
      </mesh>
    </group>
  )
}

/** A flat shade of palm leaves on four posts. */
function Shade({ x, z, w, d, h, r = 0 }: { x: number; z: number; w: number; d: number; h: number; r?: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={r}>
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([a, b]) => (
        <Wood key={`${a}${b}`} p={[(a * w) / 2, h / 2, (b * d) / 2]} s={[0.12, h, 0.12]} />
      ))}
      <mesh position-y={h + 0.05} castShadow receiveShadow>
        <boxGeometry args={[w + 0.6, 0.1, d + 0.6]} />
        <meshStandardMaterial color={PALM} roughness={1} />
      </mesh>
    </group>
  )
}

/** The horses' trough: a hollow stone basin; water shows once it has been filled. */
const TROUGH_WATER = sheet(TROUGH.width - 0.2, TROUGH.length - 0.2, 0.6, 0.45, 0.12)

function Trough() {
  const filled = useBab1((s) => ['poured', 'returned', 'paid'].includes(s.state.water))
  const L = TROUGH.length
  const Wd = TROUGH.width
  const h = 0.62
  const t = 0.1
  const stone = <meshStandardMaterial color="#b9a487" roughness={0.95} />
  return (
    <group>
      <Shade x={TROUGH.x - 0.2} z={TROUGH.z} w={2.2} d={3.6} h={2.4} />
      <group position={[TROUGH.x, 0, TROUGH.z]}>
        <mesh castShadow receiveShadow position-y={0.06}>
          <boxGeometry args={[Wd, 0.12, L]} />
          {stone}
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={`x${side}`} castShadow receiveShadow position={[(side * (Wd - t)) / 2, h / 2, 0]}>
            <boxGeometry args={[t, h, L]} />
            {stone}
          </mesh>
        ))}
        {[-1, 1].map((side) => (
          <mesh key={`z${side}`} castShadow receiveShadow position={[0, h / 2, (side * (L - t)) / 2]}>
            <boxGeometry args={[Wd - 2 * t, h, t]} />
            {stone}
          </mesh>
        ))}
        {filled ? (
          <mesh position-y={h - 0.1} geometry={TROUGH_WATER} material={waterMaterial()} />
        ) : (
          <mesh position-y={0.125} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[Wd - 2 * t, L - 2 * t]} />
            <meshStandardMaterial color="#6b5843" roughness={1} />
          </mesh>
        )}
      </group>
    </group>
  )
}

/** The caravan's bench, a free rest. */
function Bench() {
  return (
    <group position={[BENCH.x, 0, BENCH.z]}>
      <Wood p={[0, 0.42, 0]} s={[0.5, 0.08, BENCH.length]} />
      <Wood p={[0, 0.2, -BENCH.length / 2 + 0.2]} s={[0.42, 0.4, 0.08]} />
      <Wood p={[0, 0.2, BENCH.length / 2 - 0.2]} s={[0.42, 0.4, 0.08]} />
    </group>
  )
}

function Sacks() {
  return (
    <group position={[SACKS.x + 0.9, 0, SACKS.z]}>
      <Sack p={[0, 0, -0.45]} r={0.3} />
      <Sack p={[0.05, 0, 0.35]} r={-0.4} />
      <Sack p={[0, 0.5, -0.05]} r={1.2} s={0.9} />
    </group>
  )
}

/** The guesthouse porch: posts and a palm-leaf shade, a bench along the wall, two jars. */
function Porch() {
  const p = GUESTHOUSE
  const [a, b] = porchPosts()
  const z1 = p.bz1
  const benchMid = (PORCH.benchFrom + PORCH.benchTo) / 2
  const benchLen = Math.abs(PORCH.benchTo - PORCH.benchFrom)
  const roofW = b - a + 0.5
  const roofZ = z1 + PORCH.depth / 2
  return (
    <group position={[p.x, 0, p.z]} rotation-y={p.rot}>
      <Wood p={[a, 1.3, z1 + PORCH.depth]} s={[0.16, 2.6, 0.16]} />
      <Wood p={[b, 1.3, z1 + PORCH.depth]} s={[0.16, 2.6, 0.16]} />
      <Wood p={[(a + b) / 2, 2.62, z1 + PORCH.depth]} s={[b - a + 0.3, 0.14, 0.16]} />
      <mesh position={[(a + b) / 2, 2.72, roofZ]} rotation-x={-0.08} castShadow receiveShadow>
        <boxGeometry args={[roofW, 0.08, PORCH.depth + 0.3]} />
        <meshStandardMaterial color={PALM} roughness={1} />
      </mesh>
      {/* the bench along the front wall */}
      <Wood p={[benchMid, 0.42, z1 + 0.28]} s={[benchLen, 0.08, 0.46]} />
      <Wood p={[benchMid - benchLen / 2 + 0.15, 0.2, z1 + 0.28]} s={[0.08, 0.4, 0.4]} />
      <Wood p={[benchMid + benchLen / 2 - 0.15, 0.2, z1 + 0.28]} s={[0.08, 0.4, 0.4]} />
      {/* two water jars on the other side of the door */}
      <Jar p={[p.doorX - PORCH.side * 1.05, 0, z1 + 0.35]} s={1.3} />
      <Jar p={[p.doorX - PORCH.side * 1.5, 0, z1 + 0.4]} s={1.1} />
    </group>
  )
}

/** A low writing desk in the house of learning, with an inkwell. */
function Desk() {
  const d = placeOf('meja')
  return (
    <group position={[d.x, 0, d.z]}>
      <Wood p={[0, 0.36, 0]} s={[1.1, 0.06, 0.6]} />
      {[
        [-0.48, -0.24],
        [0.48, -0.24],
        [-0.48, 0.24],
        [0.48, 0.24],
      ].map(([x, z]) => (
        <Wood key={`${x}${z}`} p={[x, 0.17, z]} s={[0.06, 0.34, 0.06]} />
      ))}
      <mesh position={[0.3, 0.43, 0.1]}>
        <cylinderGeometry args={[0.04, 0.05, 0.08, 10]} />
        <meshStandardMaterial color="#1d1a18" roughness={0.4} />
      </mesh>
      <mesh position={[-0.1, 0.395, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.42, 0.3]} />
        <meshStandardMaterial color="#e9dcbc" roughness={0.95} />
      </mesh>
    </group>
  )
}

/* ---------------------------------------------------------------- the load in hand */

const tmp = new THREE.Vector3()

/** The clay container (empty or full) or a sack, held in the right hand. */
/** The water carrier's jar: wide at the mouth, so the water in it is seen. */
const OPEN_JAR = new THREE.LatheGeometry(
  [
    [0, 0],
    [0.1, 0],
    [0.16, 0.07],
    [0.19, 0.18],
    [0.182, 0.28],
    [0.142, 0.35],
    [0.136, 0.38],
    [0.158, 0.412],
    [0.15, 0.42],
    [0.138, 0.414],
    [0.122, 0.38],
    [0.128, 0.34],
    [0.16, 0.26],
    [0.09, 0.05],
    [0, 0.04],
  ].map(([x, y]) => new THREE.Vector2(x, y)),
  24,
)
/** The jar hangs this far below the hand, by a loop of rope tied round its neck. */
const HANG = 0.56
const ROPE = (() => {
  const loop = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([[-0.145, 0.365], [-0.135, 0.44], [-0.05, 0.54], [0, 0.56], [0.05, 0.54], [0.135, 0.44], [0.145, 0.365]].map(([x, y]) => new THREE.Vector3(0, y, x))),
    18,
    0.009,
    6,
  )
  const neck = new THREE.TorusGeometry(0.146, 0.011, 6, 22).rotateX(Math.PI / 2).translate(0, 0.362, 0)
  return mergeGeometries([loop, neck])!
})()
const JAR_WATER = pool(0.124, 0.55, -0.4, 5, 24)
const LEVEL = 0.385
const DROPS = 12

/** How the water in the (one) carried jar moves, and its drops in the air. */
const slosh = {
  tilt: new THREE.Vector2(),
  swing: new THREE.Vector2(),
  was: new THREE.Vector2(NaN, 0),
  pace: new THREE.Vector2(),
  next: 0,
  fly: Array.from({ length: DROPS }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), life: 0 })),
}

/** The water leans back as the carrier sets off, swings to and fro, and splashes over at a run. */
function WaterJar({ full }: { full: boolean }) {
  const water = useRef<THREE.Mesh>(null)
  const drops = useRef<THREE.InstancedMesh>(null)
  useFrame((_, step) => {
    if (!full || !water.current || !drops.current || lessMotion()) return
    const dt = Math.min(step, 0.05)
    const { x, z } = playerPosition
    if (Number.isNaN(slosh.was.x)) slosh.was.set(x, z)
    const vx = THREE.MathUtils.clamp((x - slosh.was.x) / Math.max(step, 1e-3), -12, 12)
    const vz = THREE.MathUtils.clamp((z - slosh.was.y) / Math.max(step, 1e-3), -12, 12)
    slosh.was.set(x, z)
    const pace = Math.hypot(vx, vz)
    // A sprung surface: pushed by every change of speed and by the carrier's steps.
    const t = waterTime.value
    const shake = Math.min(pace, 6) * 0.9
    const push = [vx - slosh.pace.x, vz - slosh.pace.y]
    slosh.pace.set(vx, vz)
    slosh.swing.x += (-slosh.tilt.x * 95 - slosh.swing.x * 2.6 + Math.sin(t * 9.4) * shake) * dt - push[0] * 0.11
    slosh.swing.y += (-slosh.tilt.y * 95 - slosh.swing.y * 2.6 + Math.cos(t * 8.1) * shake) * dt - push[1] * 0.11
    slosh.tilt.addScaledVector(slosh.swing, dt).clampLength(0, 0.3)
    // The surface rises on the side the water is thrown to.
    water.current.rotation.set(-slosh.tilt.y, 0, slosh.tilt.x)
    slosh.next -= dt * Math.max(pace - 2.4, 0)
    slosh.fly.forEach((d, i) => {
      if (d.life <= 0 && slosh.next <= 0) {
        const a = Math.random() * Math.PI * 2
        d.p.set(Math.cos(a) * 0.12, LEVEL + 0.03, Math.sin(a) * 0.12)
        d.v.set(Math.cos(a) * 0.5 - vx * 0.25, 1 + Math.random() * 0.7, Math.sin(a) * 0.5 - vz * 0.25)
        d.life = 0.7
        slosh.next = 0.45
      }
      d.life -= dt
      d.v.y -= 9.8 * dt
      d.p.addScaledVector(d.v, dt)
      const size = d.life > 0 ? 0.011 : 0
      drops.current!.setMatrixAt(i, dropAt.makeScale(size, size * 1.5, size).setPosition(d.p))
    })
    drops.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group>
      <mesh geometry={OPEN_JAR} castShadow receiveShadow>
        <meshStandardMaterial color={CLAY} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={ROPE} castShadow>
        <meshStandardMaterial color="#a98a5c" roughness={1} />
      </mesh>
      {full && (
        <>
          <mesh ref={water} position-y={LEVEL} geometry={JAR_WATER} material={waterMaterial()} />
          <instancedMesh ref={drops} args={[undefined, undefined, DROPS]} frustumCulled={false}>
            <sphereGeometry args={[1, 6, 5]} />
            <meshStandardMaterial color="#a9cbd6" roughness={0.1} />
          </instancedMesh>
        </>
      )}
    </group>
  )
}
const dropAt = new THREE.Matrix4()

function HandProp() {
  const held = useBab1((s) => inHand(s.state))
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const g = ref.current
    const bone = playerHand.bone
    if (!g || !bone) return
    bone.updateWorldMatrix(true, false)
    bone.getWorldPosition(tmp)
    g.position.set(tmp.x, tmp.y - (held === 'sack' ? 0.42 : HANG), tmp.z)
  })
  if (!held) return null
  return (
    <group ref={ref}>
      {held === 'sack' ? (
        <Sack p={[0, 0, 0]} s={0.7} />
      ) : (
        <WaterJar full={held === 'full'} />
      )}
    </group>
  )
}

/* ---------------------------------------------------------------- the hint marker */

/** The second hint: a soft column of light over the person or thing (only that one). */
function HintBeam() {
  const target = useBab1((s) => {
    const h = activeHint(s)
    return h.level >= 2 && h.goal ? h.goal.target : null
  })
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (mat.current) mat.current.opacity = 0.22 + Math.sin(clock.elapsedTime * 2.2) * 0.08
  })
  if (!target) return null
  const p = placeOf(target)
  return (
    <group position={[p.x, 0, p.z]}>
      <mesh position-y={6}>
        <cylinderGeometry args={[0.35, 0.6, 12, 18, 1, true]} />
        <meshBasicMaterial ref={mat} color="#f6d27a" transparent opacity={0.25} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
        <ringGeometry args={[0.75, 0.95, 32]} />
        <meshBasicMaterial color="#f6d27a" transparent opacity={0.7} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------------------------------------------------------- what is within reach */

const insideLearning = (x: number, z: number) =>
  x > HOUSE_OF_LEARNING.minX && x < HOUSE_OF_LEARNING.maxX && z > HOUSE_OF_LEARNING.minZ && z < HOUSE_OF_LEARNING.maxZ

/** The nearest person or thing within reach, on the ground, on foot, on the same side of a wall. */
function nearest(): { place: Place; dist: number } | null {
  if (ride.phase !== 'none' || playerLevel.value !== 0) return null
  const { x, z } = playerPosition
  const home = insideHouse(x, z) ? houseAt(x, z) : null
  const learning = insideLearning(x, z)
  let best: { place: Place; dist: number } | null = null
  for (const p of PLACES) {
    const d = Math.hypot(x - p.x, z - p.z)
    if (d > p.reach || (best && d >= best.dist)) continue
    if (p.indoor ? home !== GUESTHOUSE : home !== null) continue
    if (insideLearning(p.x, p.z) !== learning) continue
    best = { place: p, dist: d }
  }
  return best
}

/** Share of the real distance used when a person or thing competes with a door or an animal. */
const QUEST_BIAS = 0.7

function Reach() {
  useFrame(() => {
    const st = useBab1.getState()
    const on = (st.status === 'ready' || st.status === 'local') && st.panel === null && !input.paused
    const hit = on ? nearest() : null
    bual.bab1 = st.panel === 'talk' ? (PLACES.find((p) => p.person && p.id === st.target) ?? null) : null
    // A little ahead of an animal at the same distance: the caravan's people and the trough
    // stand among the camels and the horse, and should not be hard to reach.
    questNear.bab1 = hit ? hit.dist * QUEST_BIAS : Infinity
    // One prompt at a time: shown only when this beats a door or an animal nearby.
    const wins = hit !== null && questWins('bab1')
    st.setPrompt(wins ? hit.place.id : null)
    if (wins && input.interact) {
      input.interact = false
      st.interact(hit.place.id)
    }
  })
  return null
}

export function Bab1World() {
  // The townspeople's models stand here (ramai.ts); these plain figures only if those could not be fetched.
  const plain = useWorldReady((s) => s.people === 'failed')
  useEffect(() => {
    const added = [...BAB1_SOLIDS, ...PEOPLE_SOLIDS]
    EXTRA_SOLIDS.push(...added)
    return () => {
      for (const b of added) {
        const i = EXTRA_SOLIDS.indexOf(b)
        if (i >= 0) EXTRA_SOLIDS.splice(i, 1)
      }
      questNear.bab1 = Infinity
      bual.bab1 = null
    }
  }, [])

  return (
    <group>
      {PLACES.filter((p) => p.person).map((p) => {
        if (p.id === 'kurma') return <Salim key={p.id} place={p} />
        const look = LOOKS[p.id]
        return look && plain ? <Person key={p.id} place={p} look={look} /> : null
      })}
      <Porch />
      <Trough />
      <Bench />
      <Sacks />
      <Desk />
      <HandProp />
      <HintBeam />
      <Reach />
    </group>
  )
}
