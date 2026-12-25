import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { Benda, V3 } from '../jenis'
import { isRata } from './lukis'
import { letakAsal, useKedai, type Letak } from './kedai'

/** One thing as it looks, at the origin of whatever holds it. */
export function Rupa({ b, bayang = false }: { b: Benda; bayang?: boolean }) {
  const kedai = useKedai()
  if (isRata(b.m)) {
    const r = kedai.rata(b)
    return <mesh geometry={r.geometry} material={bayang ? kedai.bahan.bayang : r.material} castShadow={r.material.depthWrite} receiveShadow renderOrder={r.material.depthWrite ? 0 : 1} />
  }
  if (b.m === 'tali') return <Tali b={b} />
  const bentuk = kedai.bentuk(b.m)
  if (!bentuk) return null
  return (
    <>
      {bentuk.bahagian.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={bayang ? kedai.bahan.bayang : kedai.bahan.ambil(p.bahan, dyed(p.bahan, b.w))} castShadow={!bayang} receiveShadow={!bayang} />
      ))}
      {b.k && !bayang && <Lambang b={b} tinggi={bentuk.tinggi} />}
    </>
  )
}
/** Only cloth, ribbon and paper are dyed; wood and brass keep their own colour. */
const dyed = (bahan: string, w?: string) => (w && ['kain', 'tali', 'kertas', 'lilin'].includes(bahan) ? w : undefined)

/** The sign a thing carries: a brass leaf, star or wave on a lid, a number on a volume. */
function Lambang({ b, tinggi }: { b: Benda; tinggi: number }) {
  const kedai = useKedai()
  const k = b.k!.split(',')[0]
  const lid = b.m === 'kes_tutup'
  const at: V3 = [0, tinggi, lid ? 0.13 : 0]
  if (/^\d+$/.test(k)) return <group position={at}><Rupa b={{ id: `${b.id}-no`, m: 'nombor', at: [0, 0, 0], k, u: [0.052, 0.052] }} /></group>
  const lambang = kedai.bentuk(`lambang_${k}`)
  if (!lambang) return null
  return (
    <group position={at} scale={b.m === 'token' ? 0.72 : 1.15}>
      {lambang.bahagian.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={kedai.bahan.ambil(p.bahan)} castShadow receiveShadow />
      ))}
    </group>
  )
}

/** A length of cord lying along x from its left end, a little slack. */
function Tali({ b }: { b: Benda }) {
  const kedai = useKedai()
  const l = b.u?.[0] ?? 0.2
  const geometry = useMemo(() => {
    const pts = Array.from({ length: 9 }, (_, i) => new THREE.Vector3((l * i) / 8, 0.004, Math.sin(i * 1.3) * 0.0012))
    return taliBentuk(pts, 0.0036)
  }, [l])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} material={kedai.bahan.ambil('tali', b.w ?? '#a4532f')} castShadow receiveShadow />
}
function taliBentuk(pts: THREE.Vector3[], r: number) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(8, pts.length * 5), r, 7)
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(1), 3))
  return g
}

/** A cord through points: round pegs, through holes, along a guide. */
export function TaliLalu({ titik, warna, r = 0.0036 }: { titik: V3[]; warna: string; r?: number }) {
  const kedai = useKedai()
  const kunci = titik.flat().join()
  const geometry = useMemo(() => (titik.length < 2 ? null : taliBentuk(kunci.split(',').reduce<THREE.Vector3[]>((a, v, i) => (i % 3 ? (a[a.length - 1].setComponent(i % 3, +v), a) : [...a, new THREE.Vector3(+v, 0, 0)]), []), r)), [kunci, r, titik.length])
  useEffect(() => () => geometry?.dispose(), [geometry])
  return geometry && <mesh geometry={geometry} material={kedai.bahan.ambil('tali', warna)} castShadow receiveShadow />
}

const lompat = (dist: number) => Math.min(0.16, dist * 0.42)

/** A thing that glides to where it should be; lifted in the hand, it follows the finger. */
export function Barang({
  b,
  ke,
  diangkat = false,
  bayang = false,
  hilang = false,
  rendah = false,
  onTap,
  onAmbil,
  children,
}: {
  b: Benda
  ke?: Letak
  /** Held: it is up off the table and keeps close to `ke`. */
  diangkat?: boolean
  bayang?: boolean
  /** Shrinks away. */
  hilang?: boolean
  /** Slides without being lifted. */
  rendah?: boolean
  onTap?: () => void
  onAmbil?: (e: ThreeEvent<PointerEvent>) => void
  children?: ReactNode
}) {
  const kedai = useKedai()
  const ref = useRef<THREE.Group>(null)
  const t = ke ?? letakAsal(b)
  const lalu = useRef<{ x: number; y: number; z: number } | null>(null)
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    if (!lalu.current) {
      lalu.current = { x: t.at[0], y: t.at[1], z: t.at[2] }
      g.position.set(...t.at)
      g.rotation.set(t.x, t.y, t.z, 'YXZ')
      g.scale.setScalar(hilang ? 0.001 : t.s)
      return
    }
    const k = kedai.tenang ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * (diangkat ? 22 : 8.5))
    const p = lalu.current
    const jauh = Math.hypot(t.at[0] - p.x, t.at[2] - p.z)
    p.x += (t.at[0] - p.x) * k
    p.y += (t.at[1] + (diangkat ? 0.045 : 0) - p.y) * k
    p.z += (t.at[2] - p.z) * k
    g.position.set(p.x, p.y + (rendah || diangkat || kedai.tenang ? 0 : lompat(jauh)), p.z)
    g.rotation.x += (t.x - g.rotation.x) * k
    // The short way round.
    g.rotation.y += (((t.y - g.rotation.y + Math.PI * 9) % (Math.PI * 2)) - Math.PI) * k
    g.rotation.z += (t.z - g.rotation.z) * k
    const s = hilang ? 0.001 : t.s
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * k)
    g.visible = g.scale.x > 0.01
  })
  const boleh = !!(onTap || onAmbil)
  return (
    <group
      ref={ref}
      onClick={onTap && ((e) => (e.stopPropagation(), onTap()))}
      onPointerDown={onAmbil && ((e) => (e.stopPropagation(), onAmbil(e)))}
      onPointerOver={boleh ? (e) => (e.stopPropagation(), (document.body.style.cursor = 'pointer')) : undefined}
      onPointerOut={boleh ? () => (document.body.style.cursor = '') : undefined}
    >
      <Rupa b={b} bayang={bayang} />
      {children}
    </group>
  )
}

/** A soft gold ring on the table: something to touch, or the help pointing. */
export function Kilau({ at, r = 0.05, kuat = 1 }: { at: V3; r?: number; kuat?: number }) {
  const kedai = useKedai()
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const m = ref.current?.material as THREE.MeshBasicMaterial | undefined
    if (!m) return
    const n = kedai.tenang ? 0.8 : 0.62 + 0.38 * Math.sin(clock.elapsedTime * 3.4)
    m.opacity = n * 0.85 * kuat
  })
  return (
    <mesh ref={ref} position={[at[0], at[1] + 0.004, at[2]]} rotation-x={-Math.PI / 2} renderOrder={4}>
      <ringGeometry args={[r, r + Math.max(0.0035, r * 0.09), 56]} />
      <meshBasicMaterial color="#ffd98a" transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </mesh>
  )
}
