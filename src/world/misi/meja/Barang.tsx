import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { Benda, V3 } from '../jenis'
import { isRata } from './lukis'
import { letakAsal, useKedai, type Letak } from './kedai'

/** One thing as it looks, at the origin of whatever holds it, with all that is fastened to it. */
export function Rupa({ b, bayang = false }: { b: Benda; bayang?: boolean }) {
  return (
    <>
      <Sendiri b={b} bayang={bayang} />
      {b.lekat?.map((q) => {
        const l = letakAsal(q)
        return (
          <group key={q.id} position={l.at} rotation={[l.x, l.y, l.z, 'YXZ']} scale={l.s}>
            <Sendiri b={q} bayang={bayang} />
          </group>
        )
      })}
    </>
  )
}
function Sendiri({ b, bayang }: { b: Benda; bayang: boolean }) {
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

const POLA = ['polos', 'belang', 'titik']
/** A patterned strap round a bundle or a chest: over its top and down its front. */
function Pengikat({ b, k }: { b: Benda; k: string }) {
  const kotak = useKedai().bentuk(b.m)!.kotak
  const [dalam, tinggi, lebar] = [kotak.max.z - kotak.min.z, kotak.max.y - kotak.min.y, Math.min(0.06, (kotak.max.x - kotak.min.x) * 0.26)]
  const jalur = (id: string, l: number): Benda => ({ id: `${b.id}-${id}`, m: 'jalur', at: [0, 0, 0], k, u: [l, lebar], w: b.w })
  return (
    <>
      <group position={[0, kotak.max.y + 0.0018, (kotak.max.z + kotak.min.z) / 2]} rotation-y={Math.PI / 2}>
        <Rupa b={jalur('atas', dalam + 0.003)} />
      </group>
      <group position={[0, kotak.min.y + tinggi / 2, kotak.max.z + 0.0018]} rotation={[Math.PI / 2, 0, 0]}>
        <group rotation-y={Math.PI / 2}>
          <Rupa b={jalur('depan', tinggi)} />
        </group>
      </group>
    </>
  )
}

/** The sign a thing carries: a brass leaf, star or wave on a lid, a number on a volume. */
function Lambang({ b, tinggi }: { b: Benda; tinggi: number }) {
  const kedai = useKedai()
  const k = b.k!.split(',')[0]
  const lid = b.m === 'kes_tutup'
  // A drawer wears its number on its face, beside the knob.
  const laci = b.m === 'almari_laci'
  const at: V3 = laci ? [0.066, 0.068, 0.138] : [0, tinggi, lid ? 0.13 : 0]
  if (/^\d+$/.test(k)) return <group position={at} rotation-x={laci ? Math.PI / 2 : 0}><Rupa b={{ id: `${b.id}-no`, m: 'nombor', at: [0, 0, 0], k, u: [0.052, 0.052] }} /></group>
  if (POLA.includes(k)) return <Pengikat b={b} k={k} />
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

/** A finger is wider than a pen: a little ground round a thing counts as the thing. (Never drawn, only felt.) */
function Tapak({ b }: { b: Benda }) {
  const k = useKedai().bentuk(b.m)?.kotak
  const kecil = useThree((s) => s.size.height < 480)
  if (!k) return null
  const s = b.s ?? 1
  // On a phone the table is small and the finger as wide as ever.
  const luas = (a: number, z: number) => Math.max(z - a + (kecil ? 0.05 : 0.03) / s, (kecil ? 0.13 : 0.08) / s)
  return (
    <mesh visible={false} position={[(k.min.x + k.max.x) / 2, k.min.y + 0.002, (k.min.z + k.max.z) / 2]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[luas(k.min.x, k.max.x), luas(k.min.z, k.max.z)]} />
    </mesh>
  )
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
      {boleh && <Tapak b={b} />}
      {children}
    </group>
  )
}

/** A soft gold ring on the table: something to touch, or the help pointing. */
export function Kilau({ at, r = 0.05, kuat = 1, tegak = false }: { at: V3; r?: number; kuat?: number; tegak?: boolean }) {
  const kedai = useKedai()
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const m = ref.current?.material as THREE.MeshBasicMaterial | undefined
    if (!m) return
    const n = kedai.tenang ? 0.8 : 0.62 + 0.38 * Math.sin(clock.elapsedTime * 3.4)
    m.opacity = n * 0.85 * kuat
  })
  return (
    <mesh ref={ref} position={tegak ? [at[0], at[1], at[2] + 0.004] : [at[0], at[1] + 0.004, at[2]]} rotation-x={tegak ? 0 : -Math.PI / 2} renderOrder={4}>
      <ringGeometry args={[r, r + Math.max(0.0035, r * 0.09), 56]} />
      <meshBasicMaterial color="#ffd98a" transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </mesh>
  )
}
