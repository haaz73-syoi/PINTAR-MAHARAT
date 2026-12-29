import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { Benda, Peringkat, V3 } from '../jenis'
import type { Kerja, Tindakan } from '../langkah'
import { Barang } from './Barang'
import { MEJA_TEX, bahanMeja } from './bahan'
import { KedaiMeja, bukaKedai, useKedai, type Kedai } from './kedai'
import { khatam, tulisanSedia } from './lukis'
import { Main } from './Main'
import { useGambar } from '../../gambar'

/*
 * The table where a mission is done by hand: its own small picture over the world, which rests
 * meanwhile (madinah/still.ts). What is on it comes from a stage (jenis.ts); its models and pictures are
 * fetched the first time a table is opened.
 */
const BARANG = '/models/misi/barang.glb'
const PERABOT = '/models/misi/perabot.glb'

/** What the words beside the table cover, in CSS pixels from each side. */
export interface Ruang {
  kiri: number
  kanan: number
  atas: number
  bawah: number
}
export interface MejaProps {
  p: Peringkat
  s: Kerja
  siap: boolean
  act: (a: Tindakan) => void
  kilau: string | null
  pilih: string | null
  setPilih: (id: string | null) => void
  tenang: boolean
  ruang: Ruang
  onSedia: () => void
}

/* ------------------------------------------------------------------ what there is to see, for the camera */

type Titik = (b: Benda) => V3[]
/** The corners of what a thing takes up, as it lies there. */
const titikBenda = (kedai: Kedai): Titik => (b) => {
  const s = b.s ?? 1
  const k = b.u ? null : kedai.bentuk(b.m)?.kotak
  const [x0, x1, z0, z1, h] = b.u ? [-b.u[0] / 2, b.u[0] / 2, -b.u[1] / 2, b.u[1] / 2, 0] : k ? [k.min.x * s, k.max.x * s, k.min.z * s, k.max.z * s, k.max.y * s] : [-0.05, 0.05, -0.05, 0.05, 0.02]
  const r = ((b.r ?? 0) * Math.PI) / 180
  const [c, i] = [Math.cos(r), Math.sin(r)]
  return [0, h].flatMap((y) => [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, q]): V3 => [b.at[0] + x * c + q * i, b.at[1] + y, b.at[2] - x * i + q * c]))
}
function titikPeringkat(p: Peringkat, titik: Titik): V3[] {
  const di = (at: V3, r: number): V3[] => [[at[0] - r, at[1], at[2] - r], [at[0] + r, at[1], at[2] + r]]
  switch (p.jenis) {
    case 'cari':
      return [...p.tempat.flatMap((t) => titik(t.benda)), ...(p.latar === 'bilik' ? ([[-0.45, 0, 0.78], [0.45, 0, 0.78]] as V3[]) : ([[-0.3, 0, 0.38], [0.3, 0, 0.38]] as V3[]))]
    case 'padan':
      return [...p.keping.flatMap(titik), ...p.slot.flatMap((q) => [...di(q.at, 0.05), ...(q.rupa ? titik(q.rupa) : [])])]
    case 'geser':
      return p.benda.flatMap((g) => [g.dari, g.ke].flatMap((at) => (g.benda.m === 'tali' ? di(at, 0.03) : titik({ ...g.benda, at }))))
    case 'gosok':
      return [...titik(p.helai), [p.helai.at[0] + 0.28, 0, p.helai.at[2] + 0.1], [p.helai.at[0] - 0.24, 0, p.helai.at[2]]]
    case 'tekan':
      return p.titik.flatMap((t) => [...di(t.at, 0.05), ...(t.benda ? titik(t.benda) : []), ...(t.jadi ? titik(t.jadi) : [])])
    case 'isi':
      return [[-0.36, 0, 0.22], [0.42, 0, 0.24], [0, 0.26, -0.16]]
    case 'tolak': {
      const [w, d] = [p.petak[0].length * 0.0625, p.petak.length * 0.0625]
      return [[-w, 0, -d], [w, 0, -d], [-w, 0, d], [w, 0, d], [0, 0.12, -d]]
    }
    case 'ambil':
      return [...p.barang.flatMap(titik), [-0.16, 0, 0.36], [0.16, 0.22, 0.2]]
  }
}

const HALA = { meja: [0, 0.8, 0.6], bilik: [0, 0.55, 0.835], perahu: [0, 0.8, 0.6], pasir: [0, 0.76, 0.65] } as const

/** Brings everything on the table into the part of the screen that is free, and glides there. */
function Bingkai({ p, ruang }: { p: Peringkat; ruang: Ruang }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const kedai = useKedai()
  const kini = useRef<number[] | null>(null)
  const hajat = useMemo(() => {
    const arah = new THREE.Vector3(...HALA[p.latar ?? 'meja']).normalize()
    const sudut = titikBenda(kedai)
    const titik = [...titikPeringkat(p, sudut), ...(p.hias ?? []).flatMap(sudut), ...(p.akhir ?? []).flatMap(sudut)].map((v) => new THREE.Vector3(...v))
    const kotak = new THREE.Box3().setFromPoints(titik)
    const c = kotak.getCenter(new THREE.Vector3()).setY(0.02)
    const [bw, bh] = [Math.max(120, size.width - ruang.kiri - ruang.kanan), Math.max(120, size.height - ruang.atas - ruang.bawah)]
    const uji = new THREE.PerspectiveCamera(camera.fov, size.width / size.height, 0.05, 20)
    const v = new THREE.Vector3()
    const ukur = (d: number) => {
      uji.position.copy(c).addScaledVector(arah, d)
      uji.lookAt(c)
      uji.updateMatrixWorld()
      const b = [Infinity, -Infinity, Infinity, -Infinity]
      for (const q of titik) {
        v.copy(q).project(uji)
        const [x, y] = [((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height]
        b[0] = Math.min(b[0], x)
        b[1] = Math.max(b[1], x)
        b[2] = Math.min(b[2], y)
        b[3] = Math.max(b[3], y)
      }
      return b
    }
    let [a, z] = [0.62, 6]
    for (let i = 0; i < 24; i++) {
      const d = (a + z) / 2
      const b = ukur(d)
      if (b[1] - b[0] <= bw * 0.94 && b[3] - b[2] <= bh * 0.92) z = d
      else a = d
    }
    const b = ukur(z)
    return [c.x, c.z, z, (b[0] + b[1]) / 2 - (ruang.kiri + bw / 2), (b[2] + b[3]) / 2 - (ruang.atas + bh / 2)]
  }, [p, ruang, size, camera.fov, kedai])
  // Test builds only: where a point of the table is on the screen.
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS !== '1') return
    ;(window as unknown as { __rawiMejaSkrin?: object }).__rawiMejaSkrin = (at: V3) => {
      const q = new THREE.Vector3(...at).project(camera)
      return [((q.x + 1) / 2) * size.width, ((1 - q.y) / 2) * size.height]
    }
  }, [camera, size])
  const saiz = useRef(size)
  useFrame((_, dt) => {
    // A turned or resized screen: straight to the new framing, no gliding.
    const sama = saiz.current === size
    saiz.current = size
    const k = sama && kini.current && !kedai.tenang ? 1 - Math.exp(-Math.min(dt, 0.05) * 4.5) : 1
    const q = (kini.current ??= [...hajat])
    for (let i = 0; i < 5; i++) q[i] += (hajat[i] - q[i]) * k
    const arah = HALA[p.latar ?? 'meja']
    const l = Math.hypot(...arah)
    camera.position.set(q[0], 0.02 + (arah[1] / l) * q[2], q[1] + (arah[2] / l) * q[2])
    camera.lookAt(q[0], 0.02, q[1])
    camera.setViewOffset(size.width, size.height, q[3], q[4], size.width, size.height)
  })
  return null
}

/* ------------------------------------------------------------------ surfaces */

/** A board with softened edges; its uv in metres. */
function papan(w: number, d: number, h: number, r = 0.03) {
  const [x, y] = [w / 2, d / 2]
  const s = new THREE.Shape()
  s.moveTo(-x + r, -y)
  s.lineTo(x - r, -y)
  s.quadraticCurveTo(x, -y, x, -y + r)
  s.lineTo(x, y - r)
  s.quadraticCurveTo(x, y, x - r, y)
  s.lineTo(-x + r, y)
  s.quadraticCurveTo(-x, y, -x, y - r)
  s.lineTo(-x, -y + r)
  s.quadraticCurveTo(-x, -y, -x + r, -y)
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -h - 0.008).rotateX(-Math.PI / 2)
}

/** The cloth one works on: dark green wool with a woven gold border, so that whatever lies on it stands out. */
function lukisAlas(w: number, d: number) {
  const s = 900
  const c = document.createElement('canvas')
  c.width = w * s
  c.height = d * s
  const ctx = c.getContext('2d')!
  const [W, H] = [c.width, c.height]
  ctx.fillStyle = '#1d3d34'
  ctx.fillRect(0, 0, W, H)
  for (let y = 0; y < H; y += 3) {
    ctx.fillStyle = y % 2 ? 'rgb(255 255 255 / 0.022)' : 'rgb(0 0 0 / 0.07)'
    ctx.fillRect(0, y, W, 1.5)
  }
  for (let x = 0; x < W; x += 3) {
    ctx.fillStyle = x % 2 ? 'rgb(255 255 255 / 0.018)' : 'rgb(0 0 0 / 0.06)'
    ctx.fillRect(x, 0, 1.5, H)
  }
  const bingkai = (m: number, l: number, warna: string) => {
    ctx.strokeStyle = warna
    ctx.lineWidth = l * s
    ctx.strokeRect(m * s, m * s, W - 2 * m * s, H - 2 * m * s)
  }
  bingkai(0.011, 0.01, '#7c5c24')
  bingkai(0.045, 0.0022, '#c69d50')
  bingkai(0.022, 0.0016, '#c69d50')
  ctx.fillStyle = '#c69d50'
  const jarak = 0.0335 * s
  for (const [panjang, tetap] of [[W, 0], [H, 1]] as const) {
    const n = Math.round((panjang - 0.09 * s) / (0.03 * s))
    for (let i = 0; i <= n; i++) {
      const p = 0.045 * s + ((panjang - 0.09 * s) * i) / n
      for (const q of [jarak, (tetap ? W : H) - jarak]) {
        khatam(ctx, tetap ? q : p, tetap ? p : q, 0.0062 * s)
        ctx.fill()
      }
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function Alas({ w = 1.16, d = 0.72, z = 0 }: { w?: number; d?: number; z?: number }) {
  const map = useMemo(() => lukisAlas(w, d), [w, d])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.0012, z]} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial map={map} roughness={0.95} polygonOffset polygonOffsetFactor={0} polygonOffsetUnits={-2} />
    </mesh>
  )
}

function bentukPermukaan() {
  const g = {
    // Wider than the eye goes at any size of screen.
    meja: papan(4.4, 2.8, 0.05),
    lantai: papan(5, 3.6, 0.04),
    dinding: new THREE.PlaneGeometry(6, 2.6).translate(0, 1.3, 0),
    kaki_dinding: papan(6, 0.05, 0.12),
    geladak: papan(2.4, 1.02, 0.04),
    rusuk: papan(0.055, 1.06, 0.03, 0.01),
    tepi: papan(2.6, 0.07, 0.17, 0.02),
    pasir: new THREE.PlaneGeometry(6, 5, 60, 50).rotateX(-Math.PI / 2),
  }
  // uv in metres on the plain planes, and a little unevenness in the sand.
  for (const [q, w, h] of [[g.dinding, 6, 2.6], [g.pasir, 6, 5]] as const) {
    const uv = q.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h)
  }
  const pos = g.pasir.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)]
    const luar = Math.max(0, Math.max(Math.abs(x) - 0.72, Math.abs(z) - 0.46))
    pos.setY(i, -0.012 + Math.min(0.06, luar * 0.12) * (0.6 + 0.4 * Math.sin(x * 3.1 + z * 4.3)))
  }
  g.pasir.computeVertexNormals()
  return g
}

function Permukaan({ latar }: { latar: NonNullable<Peringkat['latar']> }) {
  const kedai = useKedai()
  const { permukaan } = kedai.bahan
  const g = useMemo(() => bentukPermukaan(), [])
  useEffect(() => () => Object.values(g).forEach((q) => q.dispose()), [g])
  if (latar === 'bilik')
    return (
      <>
        <mesh geometry={g.lantai} material={permukaan('lantai')} receiveShadow />
        <mesh geometry={g.dinding} material={permukaan('dinding')} position-z={-0.86} receiveShadow />
        <mesh geometry={g.kaki_dinding} material={permukaan('lantai')} position={[0, 0.12, -0.84]} receiveShadow castShadow />
      </>
    )
  if (latar === 'pasir')
    return (
      <>
        <mesh geometry={g.pasir} material={permukaan('pasir')} receiveShadow />
        <Alas w={1.36} d={0.84} />
      </>
    )
  if (latar === 'perahu')
    return (
      <>
        <mesh geometry={g.geladak} material={permukaan('lantai')} receiveShadow />
        {[-1.05, -0.7, 0.7, 1.05].map((x) => (
          <mesh key={x} geometry={g.rusuk} material={permukaan('meja')} position={[x, 0.034, 0]} castShadow receiveShadow />
        ))}
        {[-0.53, 0.53].map((z) => (
          <mesh key={z} geometry={g.tepi} material={permukaan('meja')} position={[0, 0.13, z]} castShadow receiveShadow />
        ))}
        <mesh rotation-x={-Math.PI / 2} position-y={-0.12}>
          <planeGeometry args={[12, 12]} />
          <meshStandardMaterial color="#24504f" roughness={0.18} />
        </mesh>
      </>
    )
  return (
    <>
      <mesh geometry={g.meja} material={permukaan('meja')} receiveShadow />
      <Alas />
    </>
  )
}

/* ------------------------------------------------------------------ the whole */

function Cahaya({ bilik }: { bilik: boolean }) {
  const m = bilik ? 1.9 : 1
  return (
    <>
      <hemisphereLight args={['#fff0dc', '#3b2a1c', 0.9]} />
      <directionalLight
        position={[-0.9 * m, 1.9 * m, 0.75 * m]}
        intensity={2.7}
        color="#ffe8c6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.006}
        shadow-radius={5}
        shadow-camera-left={-1 * m}
        shadow-camera-right={1 * m}
        shadow-camera-top={0.9 * m}
        shadow-camera-bottom={-0.9 * m}
        shadow-camera-near={0.3}
        shadow-camera-far={5 * m}
      />
      <directionalLight position={[1.4, 0.9, -0.8]} intensity={0.55} color="#a9c7dd" />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#2a1a0e']} />
        <Lightformer form="rect" intensity={3.2} color="#ffe2b5" position={[-2, 3, 1.5]} scale={[3, 2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.1} color="#bcd4e6" position={[3, 1.6, -1.5]} scale={[1.6, 2.4, 1]} target={[0, 0, 0]} />
        <Lightformer form="circle" intensity={5} color="#ffb765" position={[1.2, 1.1, 2.4]} scale={0.5} target={[0, 0, 0]} />
      </Environment>
    </>
  )
}

/** Fetches the things, sets up their store, and says when all is there. */
function Isi({ tenang, onSedia, children }: { tenang: boolean; onSedia: () => void; children: ReactNode }) {
  const [barang, perabot] = useGLTF([BARANG, PERABOT])
  const tex = useGambar(MEJA_TEX)
  const [huruf, setHuruf] = useState(false)
  const kedai = useMemo(() => bukaKedai([barang.scene, perabot.scene], bahanMeja(tex), tenang), [barang, perabot, tex, tenang])
  useEffect(() => () => kedai.buang(), [kedai])
  useEffect(() => {
    let ada = true
    void tulisanSedia().then(() => ada && setHuruf(true))
    return () => {
      ada = false
    }
  }, [])
  useEffect(() => {
    if (huruf) onSedia()
  }, [huruf, onSedia])
  return huruf ? <KedaiMeja.Provider value={kedai}>{children}</KedaiMeja.Provider> : null
}

export default function Meja({ p, s, siap, act, kilau, pilih, setPilih, tenang, ruang, onSedia }: MejaProps) {
  const latar = p.latar ?? 'meja'
  useEffect(() => () => void (document.body.style.cursor = ''), [])
  return (
    <Canvas shadows="soft" dpr={[1, 2]} camera={{ fov: 32, near: 0.05, far: 30, position: [0, 1, 0.8] }} onPointerMissed={() => setPilih(null)}>
      <color attach="background" args={['#130a05']} />
      <Suspense fallback={null}>
        <Isi tenang={tenang} onSedia={onSedia}>
          <Cahaya bilik={latar === 'bilik'} />
          <Bingkai p={p} ruang={ruang} />
          <Permukaan latar={latar} />
          {p.hias?.map((b) => <Barang key={b.id} b={b} />)}
          <Main p={p} s={s} act={act} kilau={siap ? null : kilau} pilih={pilih} setPilih={setPilih} />
          {p.akhir?.map((b) => <Muncul key={b.id} b={b} ada={siap} />)}
        </Isi>
      </Suspense>
    </Canvas>
  )
}

/** Rises into view once the stage is done. */
function Muncul({ b, ada }: { b: Benda; ada: boolean }) {
  return <Barang b={b} hilang={!ada} rendah />
}
