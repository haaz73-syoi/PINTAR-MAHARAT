import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { Ambil, Benda, Cari, Gerak, Geser, Gosok, Isi, Padan, Peringkat, Tekan, Tolak, V3 } from '../jenis'
import { dermaga, isiSlot, letakDi, type Arah, type Kerja, type Tindakan } from '../langkah'
import { Barang, Kilau, Rupa, TaliLalu } from './Barang'
import { letakAsal, letakBuka, useKedai, type Letak } from './kedai'

/*
 * The eight kinds of play at the table, drawn from a stage (jenis.ts) and how far it has come. All
 * touching ends in one action for the rules (langkah.ts); nothing is decided here.
 */
export interface MainProps<P extends Peringkat = Peringkat> {
  p: P
  s: Kerja
  act: (a: Tindakan) => void
  /** Help points here. */
  kilau: string | null
  /** What has been picked up by a tap, and is waiting for its place. */
  pilih: string | null
  setPilih: (id: string | null) => void
}

/** Follows one finger over a level plane, until it lets go. */
function useSeret() {
  const gl = useThree((q) => q.gl)
  const camera = useThree((q) => q.camera)
  return (e: ThreeEvent<PointerEvent>, tinggi: number, gerak: (at: THREE.Vector3, px: number) => void, lepas: (at: THREE.Vector3, px: number, pada: (y: number) => THREE.Vector3) => void) => {
    const [id, x0, y0] = [e.nativeEvent.pointerId, e.nativeEvent.clientX, e.nativeEvent.clientY]
    const ray = new THREE.Raycaster()
    const satah = new THREE.Plane(new THREE.Vector3(0, 1, 0), -tinggi)
    const at = (ev: PointerEvent, y = tinggi) => {
      satah.constant = -y
      const r = gl.domElement.getBoundingClientRect()
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera)
      return ray.ray.intersectPlane(satah, new THREE.Vector3()) ?? new THREE.Vector3()
    }
    const jauh = (ev: PointerEvent) => Math.hypot(ev.clientX - x0, ev.clientY - y0)
    const onMove = (ev: PointerEvent) => ev.pointerId === id && gerak(at(ev), jauh(ev))
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      lepas(at(ev), ev.type === 'pointercancel' ? 0 : jauh(ev), (y) => at(ev, y))
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }
}
/** A shorter way than this is a tap. */
const TAP_PX = 9
const campur = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/* ------------------------------------------------------------------ look and find */

/** Where the hint's ring goes on something that opens: upright on a drawer's front, on the middle of a lid. */
function cincin({ at: [x, y, z], s = 1 }: Benda, gerak: Gerak): { at: V3; tegak?: boolean } {
  if (gerak === 'laci') return { at: [x, y + 0.066 * s, z + 0.145 * s], tegak: true }
  if (gerak === 'tutup') return { at: [x, y + 0.05 * s, z + 0.145 * s] }
  return { at: [x, y, z] }
}

function CariMain({ p, s, act, kilau }: MainProps<Cari>) {
  const ada = p.tempat.filter((t) => t.isi)
  const bilik = p.latar === 'bilik'
  // A room is seen from further off than a table: on a phone a fingertip covers more of it.
  const telefon = useThree((q) => q.size.height < 480)
  // The tray for what is found: outlines first, then the things themselves.
  const jarak = bilik ? 0.24 : 0.17
  const dulang: V3 = bilik ? [0, 0.012, 0.62] : [0, 0.002, 0.27]
  const tempatDulang = (i: number): V3 => [dulang[0] + (i - (ada.length - 1) / 2) * jarak, dulang[1] + 0.012, dulang[2]]
  return (
    <>
      <group position={dulang} scale={bilik ? 1.5 : 1.02}>
        <Rupa b={{ id: 'dulang', m: 'dulang', at: [0, 0, 0] }} />
      </group>
      {ada.map((t, i) => {
        const isi = t.isi!
        const jumpa = s.ok.includes(isi.id)
        const buka = s.ok.includes(t.id)
        const ke: Letak = jumpa ? { at: tempatDulang(i), y: 0, x: 0, z: 0, s: Math.min(isi.s ?? 1, 1) * (bilik ? 1.15 : 1) } : { ...letakAsal(isi), ...(buka && t.gerak === 'laci' && { at: letakBuka(isi, 'laci', t.ke).at }) }
        return (
          <group key={isi.id}>
            {!jumpa && (
              <group position={tempatDulang(i)} scale={[bilik ? 1.15 : 1, 0.02, bilik ? 1.15 : 1]}>
                <Rupa b={isi} bayang />
              </group>
            )}
            <Barang b={isi} ke={ke} rendah={!jumpa} onTap={jumpa ? undefined : () => act({ buat: 'tekan', id: buka ? isi.id : t.id })} />
            {buka && !jumpa && (
              <>
                <Kilau at={ke.at} r={0.055 * (bilik ? 1.4 : 1)} kuat={0.8} />
                <Sentuh at={ke.at} r={0.06 * (bilik ? (telefon ? 1.85 : 1.4) : 1)} onTap={() => act({ buat: 'tekan', id: isi.id })} />
              </>
            )}
          </group>
        )
      })}
      {p.tempat.map((t) => {
        const buka = s.ok.includes(t.id)
        return (
          <group key={t.id}>
            <Barang b={t.benda} ke={buka ? letakBuka(t.benda, t.gerak, t.ke) : undefined} rendah={t.gerak !== 'angkat'} onTap={buka ? undefined : () => act({ buat: 'tekan', id: t.id })} />
            {kilau === t.id && !buka && <Kilau {...cincin(t.benda, t.gerak)} r={t.gerak === 'laci' ? 0.06 * (t.benda.s ?? 1) : bilik ? 0.17 : 0.1} />}
          </group>
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ fit pieces */

function PadanMain({ p, s, act, kilau, pilih, setPilih }: MainProps<Padan>) {
  const kedai = useKedai()
  const mula = useSeret()
  const [seret, setSeret] = useState<{ id: string; at: V3 } | null>(null)
  /** The free place under the finger, each looked for at its own height (drawers stand one above another). */
  const dekat = (pada: (y: number) => THREE.Vector3) => {
    let best: string | null = null
    let d = 0.13
    for (const q of p.slot) {
      const f = pada(q.at[1])
      const l = Math.hypot(q.at[0] - f.x, q.at[2] - f.z)
      if (l < d && !isiSlot(s, q.id)) [best, d] = [q.id, l]
    }
    return best
  }
  const atas = p.susun ? p.keping.find((k) => !letakDi(s, k.id))?.id : undefined
  const tap = (id: string) => {
    if (pilih !== id) return setPilih(id)
    if (p.putar && id in p.putar) act({ buat: 'putar', id })
    else setPilih(null)
  }
  return (
    <>
      {p.slot.map((q) => {
        const penuh = isiSlot(s, q.id)
        const r = q.rupa ? (kedai.bentuk(q.rupa.m)?.jejari ?? 0.07) * (q.rupa.s ?? 1) : 0.05
        return (
          <group key={q.id}>
            {/* An outline has done its work once the piece lies in it. */}
            {q.rupa && <Barang b={{ ...q.rupa, at: q.rupa.at }} hilang={!!penuh && q.rupa.m === 'rangka'} onTap={!penuh && pilih ? () => (act({ buat: 'letak', id: pilih, ke: q.id }), setPilih(null)) : undefined} rendah />}
            {/* A finger finds the place even where nothing solid marks it. */}
            {!penuh && pilih && (
              <mesh position={[q.at[0], q.at[1] + 0.01, q.at[2]]} rotation-x={-Math.PI / 2} onClick={(e) => (e.stopPropagation(), act({ buat: 'letak', id: pilih, ke: q.id }), setPilih(null))}>
                <circleGeometry args={[Math.max(0.055, Math.min(r, 0.11)), 24]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            )}
            {!penuh && (pilih || seret) && <Kilau at={q.at} r={Math.max(0.035, Math.min(r * 0.6, 0.08))} kuat={0.55} tegak={q.c === 90} />}
          </group>
        )
      })}
      {p.keping.map((b) => {
        const slot = p.slot.find((q) => q.id === letakDi(s, b.id))
        const asal = letakAsal(b)
        const putar = p.putar && b.id in p.putar ? ((s.n[b.id] ?? 0) * Math.PI) / 2 : 0
        const dipegang = seret?.id === b.id
        const ke: Letak = slot
          ? { ...asal, at: slot.at, y: ((slot.r ?? 0) * Math.PI) / 180, x: ((slot.c ?? 0) * Math.PI) / 180 }
          : dipegang
            ? { ...asal, at: seret.at, y: asal.y + putar }
            : { ...asal, at: pilih === b.id ? [b.at[0], b.at[1] + 0.012, b.at[2]] : b.at, y: asal.y + putar }
        return (
          <group key={b.id}>
            <Barang
              b={b}
              ke={ke}
              diangkat={dipegang}
              onAmbil={
                slot || (p.susun && b.id !== atas)
                  ? undefined
                  : (e) =>
                      mula(
                        e,
                        b.at[1] + 0.03,
                        (at, px) => px > TAP_PX && setSeret({ id: b.id, at: [at.x, b.at[1], at.z] }),
                        (_, px, pada) => {
                          setSeret(null)
                          if (px <= TAP_PX) return tap(b.id)
                          setPilih(null)
                          const q = dekat(pada)
                          if (q) act({ buat: 'letak', id: b.id, ke: q })
                        },
                      )
              }
            />
            {!slot && !dipegang && (pilih === b.id || kilau === b.id) && <Kilau at={b.at} r={Math.min(0.12, 0.02 + (b.u ? Math.hypot(...b.u) / 2 : (kedai.bentuk(b.m)?.jejari ?? 0.05) * (b.s ?? 1)))} />}
          </group>
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ slide into line */

function GeserMain({ p, s, act, kilau }: MainProps<Geser>) {
  const mula = useSeret()
  return (
    <>
      {p.benda.map((g) => {
        const siap = s.ok.includes(g.id)
        const v = s.n[g.id] ?? g.mula
        const w = s.n[`${g.id}~`] ?? 0
        const at = campur(g.dari, g.ke, v)
        if (g.lintang) for (const i of [0, 1, 2]) at[i] += g.lintang.ke[i] * w
        const asal = letakAsal(g.benda)
        const nilai = (q: THREE.Vector3, dx: number, dz: number) => {
          const unjur = (k: V3) => ((q.x - dx) * k[0] + (q.z - dz) * k[2]) / (k[0] ** 2 + k[2] ** 2)
          act({ buat: 'nilai', id: g.id, nilai: unjur([g.ke[0] - g.dari[0], 0, g.ke[2] - g.dari[2]]) })
          if (g.lintang) act({ buat: 'nilai', id: `${g.id}~`, nilai: unjur(g.lintang.ke) })
        }
        const ulur = g.benda.m === 'tali'
        // The hand keeps hold of the spot it took, wherever on the thing that was.
        const ambil = (e: ThreeEvent<PointerEvent>) => {
          const [ox, oz] = [e.point.x - at[0] + g.dari[0], e.point.z - at[2] + g.dari[2]]
          mula(e, e.point.y, (q) => nilai(q, ox, oz), () => undefined)
        }
        return (
          <group key={g.id}>
            {ulur && <TaliLalu titik={[g.dari, campur(g.dari, at, 0.5), at]} warna={g.benda.w ?? '#a4532f'} />}
            <Barang
              b={ulur ? { id: `${g.id}-hujung`, m: 'pasak', at, s: 0.7 } : g.benda}
              ke={{ ...asal, at, s: ulur ? 0.7 : asal.s }}
              rendah
              onAmbil={siap ? undefined : ambil}
            />
            {!siap && <Kilau at={at} r={0.042} kuat={kilau === g.id ? 1 : 0.45} />}
            {!siap && <Sentuh at={at} r={0.055} onAmbil={ambil} />}
          </group>
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ rub until it shows */

function GosokMain({ p, s, act, kilau }: MainProps<Gosok>) {
  const kedai = useKedai()
  const mula = useSeret()
  const [tangan, setTangan] = useState<V3 | null>(null)
  const [w, d] = p.helai.u ?? [0.2, 0.28]
  const [c, r] = p.petak
  const semua = s.ok.length >= c * r * 0.8
  const topeng = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const t = new THREE.CanvasTexture(canvas)
    return { canvas, t, segar: () => void (t.needsUpdate = true) }
  }, [])
  const tutup: Benda = { ...p.helai, id: `${p.helai.id}-tutup`, t: undefined, k: p.kotor ?? 'tua,tanda' }
  const rata = kedai.rata(tutup)
  const material = useMemo(() => {
    const m = rata.material.clone()
    m.alphaMap = topeng.t
    m.transparent = true
    m.alphaTest = 0
    m.depthWrite = false
    m.polygonOffset = true
    m.polygonOffsetFactor = -1
    return m
  }, [rata, topeng])
  useEffect(() => {
    const ctx = topeng.canvas.getContext('2d')!
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 256, 256)
    const [px, py] = [256 / c, 256 / r]
    for (const id of semua ? ['semua'] : s.ok) {
      if (id === 'semua') {
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, 256, 256)
        break
      }
      const [i, j] = id.split('-').map(Number)
      const [x, y, q] = [(i + 0.5) * px, (j + 0.5) * py, Math.max(px, py) * 1.05]
      const g = ctx.createRadialGradient(x, y, q * 0.25, x, y, q)
      g.addColorStop(0, 'rgb(0 0 0 / 1)')
      g.addColorStop(1, 'rgb(0 0 0 / 0)')
      ctx.fillStyle = g
      ctx.fillRect(x - q, y - q, q * 2, q * 2)
    }
    topeng.segar()
  }, [topeng, s.ok, semua, c, r])
  useEffect(
    () => () => {
      topeng.t.dispose()
      material.dispose()
    },
    [topeng, material],
  )
  const [hx, hy, hz] = p.helai.at
  const gosok = (q: THREE.Vector3) => {
    const [i, j] = [Math.floor(((q.x - hx) / w + 0.5) * c), Math.floor(((q.z - hz) / d + 0.5) * r)]
    setTangan([q.x, hy + 0.004, q.z])
    // A hand is broader than one square.
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (i + a >= 0 && j + b >= 0 && i + a < c && j + b < r) act({ buat: 'tekan', id: `${i + a}-${j + b}` })
  }
  const alat: Benda = p.alat === 'berus' ? { id: 'berus', m: 'berus', at: [0, 0, 0], r: 35 } : { id: 'kain', m: 'kain_lipat', at: [0, 0, 0], s: 0.34, r: 18, w: '#e9dfc6' }
  const rehat: V3 = [hx + w / 2 + 0.1, 0.002, hz + 0.05]
  return (
    <>
      <Barang b={p.helai} />
      <mesh
        geometry={rata.geometry}
        material={material}
        position={[hx, hy + 0.0012, hz]}
        renderOrder={2}
        onPointerDown={(e) => {
          e.stopPropagation()
          if (semua) return
          gosok(e.point)
          mula(e, hy, gosok, () => setTangan(null))
        }}
      />
      <Barang b={alat} ke={{ ...letakAsal(alat), at: tangan ?? rehat }} diangkat={!!tangan} rendah />
      {!semua && !tangan && <Kilau at={[hx, hy, hz]} r={0.05} kuat={kilau ? 1 : 0.5} />}
    </>
  )
}

/** The whole of the gold ring takes the finger, not only the thin thing lying in it. */
function Sentuh({ at, r, onTap, onAmbil }: { at: V3; r: number; onTap?: () => void; onAmbil?: (e: ThreeEvent<PointerEvent>) => void }) {
  return (
    <mesh
      visible={false}
      position={[at[0], at[1] + 0.006, at[2]]}
      rotation-x={-Math.PI / 2}
      onClick={onTap && ((e) => (e.stopPropagation(), onTap()))}
      onPointerDown={onAmbil && ((e) => (e.stopPropagation(), onAmbil(e)))}
    >
      <circleGeometry args={[r, 20]} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ touch points: folds, ties, latches */

function TekanMain({ p, s, act, kilau }: MainProps<Tekan>) {
  const jalan = p.tali && [...(p.tali.mula ? [p.tali.mula] : []), ...p.titik.filter((t) => s.ok.includes(t.id) !== !!p.tali!.lepas).map((t) => t.at)]
  const semua = p.titik.every((t) => s.ok.includes(t.id))
  return (
    <>
      {p.titik.map((t) => {
        const siap = s.ok.includes(t.id)
        const tekan = siap ? undefined : () => act({ buat: 'tekan', id: t.id })
        return (
          <group key={t.id}>
            {t.benda && <Barang b={t.benda} ke={siap && t.gerak ? letakBuka(t.benda, t.gerak, t.ke) : undefined} hilang={siap && !!t.jadi} rendah={!['angkat', 'buka', 'lipat'].includes(t.gerak ?? '')} onTap={tekan} />}
            {t.jadi && <Barang b={t.jadi} hilang={!siap} rendah />}
            {!siap && (
              <>
                <Kilau at={t.at} r={0.026} kuat={kilau === t.id ? 1 : 0.6} />
                <Sentuh at={t.at} r={0.042} onTap={tekan!} />
              </>
            )}
          </group>
        )
      })}
      {p.tali && jalan && !(semua && p.tali.lepas) && <TaliLalu titik={jalan.map(([x, y, z]) => [x, y + 0.006, z] as V3)} warna={p.tali.w} />}
    </>
  )
}

/* ------------------------------------------------------------------ fill to the line */

/** Inside of the vessel (barang.py: bekas_air): how wide it is at a height. */
const lebarBekas = (y: number) => (y < 0.05 ? 0.082 + (y - 0.014) * 0.83 : y < 0.11 ? 0.112 + (y - 0.05) * 0.27 : 0.128)
const paras = (n: number, penuh: number) => 0.016 + (n / penuh) * 0.178

function IsiMain({ p, s, act, kilau }: MainProps<Isi>) {
  const kedai = useKedai()
  const air = useRef<THREE.Mesh>(null)
  const [tuang, setTuang] = useState<'besar' | 'kecil' | null>(null)
  const n = s.n.air ?? 0
  const y = paras(n, p.penuh)
  useFrame(({ clock }, dt) => {
    const m = air.current
    if (!m) return
    const k = kedai.tenang ? 1 : 1 - Math.exp(-dt * 5)
    m.position.y += (y - m.position.y) * k
    m.scale.setScalar(lebarBekas(m.position.y) * (kedai.tenang ? 1 : 1 + Math.sin(clock.elapsedTime * 4) * 0.0015))
    m.visible = m.position.y > 0.018
  })
  useEffect(() => {
    if (!tuang) return
    const id = window.setTimeout(() => setTuang(null), 620)
    return () => window.clearTimeout(id)
  }, [tuang])
  const cedok = (jenis: 'besar' | 'kecil') => {
    setTuang(jenis)
    act({ buat: 'tukar', id: 'air', tambah: jenis === 'besar' ? p.besar : p.kecil })
  }
  const tanda = paras(p.tanda, p.penuh)
  const alat = (jenis: 'besar' | 'kecil', b: Benda) => (
    <>
      <Barang b={b} ke={tuang === jenis ? { ...letakAsal(b), at: [jenis === 'besar' ? 0.17 : 0.13, 0.27, 0.02], y: 0, z: 0.9 } : undefined} rendah onTap={() => cedok(jenis)} />
      <Kilau at={b.at} r={jenis === 'besar' ? 0.055 : 0.038} kuat={kilau === jenis ? 1 : 0.45} />
      <Sentuh at={b.at} r={jenis === 'besar' ? 0.07 : 0.055} onTap={() => cedok(jenis)} />
    </>
  )
  return (
    <>
      <Barang b={{ id: 'bekas', m: 'bekas_air', at: [0, 0, 0] }} />
      <mesh ref={air} position={[0, y, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[1, 48]} />
        <meshStandardMaterial color="#5f9ba3" roughness={0.08} metalness={0.1} transparent opacity={0.86} />
      </mesh>
      <mesh position={[0, tanda, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[lebarBekas(tanda) - 0.001, 0.0019, 8, 64]} />
        <meshStandardMaterial color="#ffe0a0" emissive="#c98a2b" emissiveIntensity={0.5} roughness={0.4} />
      </mesh>
      {alat('besar', { id: 'senduk', m: 'senduk', at: [0.28, 0.002, 0.13], r: 25 })}
      {alat('kecil', { id: 'cawan', m: 'cawan_ukur', at: [-0.27, 0.002, 0.15], r: 200 })}
    </>
  )
}

/* ------------------------------------------------------------------ push the crates */

const PETAK = 0.125
function TolakMain({ p, s, act, kilau }: MainProps<Tolak>) {
  const kini = useMemo(() => dermaga(p, s.ok), [p, s.ok])
  const [lebar, tinggi] = [p.petak[0].length, p.petak.length]
  const at = (x: number, y: number, h = 0): V3 => [(x - (lebar - 1) / 2) * PETAK, h, (y - (tinggi - 1) / 2) * PETAK]
  const jalan = (x: number, y: number) => {
    const [dx, dy] = [x - kini.x, y - kini.y]
    if (Math.abs(dx) + Math.abs(dy) !== 1) return
    act({ buat: 'jalan', arah: (dx === 1 ? 'T' : dx === -1 ? 'B' : dy === 1 ? 'S' : 'U') as Arah })
  }
  return (
    <>
      {p.petak.flatMap((b, y) =>
        [...b].map((c, x) =>
          c === '#' ? null : (
            <group key={`${x}-${y}`}>
              <mesh position={at(x, y, 0.0025)} rotation-x={-Math.PI / 2} receiveShadow onClick={(e) => (e.stopPropagation(), jalan(x, y))}>
                <planeGeometry args={[PETAK * 0.96, PETAK * 0.96]} />
                <meshStandardMaterial color={(x + y) % 2 ? '#c49a67' : '#b98d5a'} roughness={0.95} />
              </mesh>
              {c === 'o' && (
                <group position={at(x, y, 0.004)}>
                  <Rupa b={{ id: 'sasar', m: 'rangka', at: [0, 0, 0], k: 'kotak', u: [PETAK * 0.8, PETAK * 0.8] }} />
                </group>
              )}
            </group>
          ),
        ),
      )}
      {p.peti.map((_, i) => {
        const [x, y] = kini.peti[i]
        return <Barang key={i} b={{ id: `peti${i}`, m: 'peti_kayu', at: at(x, y, 0.003), s: 0.36 }} rendah onTap={() => jalan(x, y)} />
      })}
      {/* The one who pushes: a handcart's square cloth pad, seen from above. */}
      <Barang b={{ id: 'saya', m: 'token', at: at(kini.x, kini.y, 0.003), s: 1.35, k: 'bintang' }} rendah />
      <Kilau at={at(kini.x, kini.y, 0.02)} r={0.05} kuat={kilau ? 1 : 0.5} />
    </>
  )
}

/* ------------------------------------------------------------------ take from the counter */

function AmbilMain({ p, s, act, kilau }: MainProps<Ambil>) {
  return (
    <>
      <Barang b={{ id: 'bakul', m: 'bakul', at: [0, 0, 0.2], s: 0.9 }} />
      {p.barang.map((b) => {
        const n = s.n[b.id] ?? 0
        return (
          <group key={b.id}>
            <Barang b={b} onTap={() => act({ buat: 'tukar', id: b.id, tambah: 1 })} />
            <Kilau at={b.at} r={0.06} kuat={kilau === b.id ? 1 : 0.4} />
            <Sentuh at={b.at} r={0.07} onTap={() => act({ buat: 'tukar', id: b.id, tambah: 1 })} />
            {Array.from({ length: n }, (_, i) => (
              <DalamBakul key={i} b={b} i={i} jenis={p.barang.indexOf(b)} onTap={() => act({ buat: 'tukar', id: b.id, tambah: -1 })} />
            ))}
          </group>
        )
      })}
    </>
  )
}
/** Flies from the counter into the basket. */
function DalamBakul({ b, i, jenis, onTap }: { b: Benda; i: number; jenis: number; onTap: () => void }) {
  const [masuk, setMasuk] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setMasuk(true))
    return () => cancelAnimationFrame(id)
  }, [])
  const a = jenis * 2.1 + i * 0.9
  const ke: Letak = { at: [Math.cos(a) * 0.045, 0.12 + i * 0.018, 0.2 + Math.sin(a) * 0.045], y: a, x: 0.35, z: 0.2 * (i % 2 ? 1 : -1), s: (b.s ?? 1) * 0.62 }
  return <Barang b={b} ke={masuk ? ke : undefined} onTap={onTap} />
}

export function Main(props: MainProps) {
  const { p } = props
  switch (p.jenis) {
    case 'cari':
      return <CariMain {...props} p={p} />
    case 'padan':
      return <PadanMain {...props} p={p} />
    case 'geser':
      return <GeserMain {...props} p={p} />
    case 'gosok':
      return <GosokMain {...props} p={p} />
    case 'tekan':
      return <TekanMain {...props} p={p} />
    case 'isi':
      return <IsiMain {...props} p={p} />
    case 'tolak':
      return <TolakMain {...props} p={p} />
    case 'ambil':
      return <AmbilMain {...props} p={p} />
  }
}
