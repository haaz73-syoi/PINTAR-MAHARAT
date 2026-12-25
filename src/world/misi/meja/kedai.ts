import { createContext, useContext } from 'react'
import * as THREE from 'three'
import type { Benda, Gerak, V3 } from '../jenis'
import type { Bahan } from './bahan'
import { lukis } from './lukis'

/*
 * The store the table takes its things from: shapes of barang.glb by name, painted papers, matter. One
 * per open table; everything in it is given back when the table is closed.
 */
export interface Bentuk {
  bahagian: { geometry: THREE.BufferGeometry; bahan: string }[]
  /** Radius on the table and height, metres. */
  jejari: number
  tinggi: number
  kotak: THREE.Box3
}
export interface Rata {
  geometry: THREE.BufferGeometry
  material: THREE.MeshStandardMaterial
  jejari: number
}
export interface Kedai {
  bentuk: (nama: string) => Bentuk | null
  rata: (b: Benda) => Rata
  bahan: Bahan
  /** Things move at once instead of gliding. */
  tenang: boolean
  buang: () => void
}
export const KedaiMeja = createContext<Kedai | null>(null)
export const useKedai = () => useContext(KedaiMeja)!

const lapis = new THREE.Vector3()

export function bukaKedai(models: THREE.Object3D[], bahan: Bahan, tenang: boolean): Kedai {
  const bentuk = new Map<string, Bentuk | null>()
  const rata = new Map<string, Rata>()
  const milik: THREE.BufferGeometry[] = []
  return {
    bahan,
    tenang,
    bentuk: (nama) => {
      if (bentuk.has(nama)) return bentuk.get(nama)!
      const node = models.map((m) => m.getObjectByName(nama)).find(Boolean)
      if (!node) {
        bentuk.set(nama, null)
        return null
      }
      node.updateWorldMatrix(true, true)
      const box = new THREE.Box3()
      const bahagian: Bentuk['bahagian'] = []
      node.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        // The packed shapes are kept in small numbers: undone here, with where they stood.
        const g = longgar(mesh.geometry).applyMatrix4(mesh.matrixWorld)
        g.computeBoundingBox()
        box.union(g.boundingBox!)
        milik.push(g)
        bahagian.push({ geometry: g, bahan: (mesh.material as THREE.Material).name })
      })
      box.getSize(lapis)
      const b = { bahagian, jejari: Math.hypot(lapis.x, lapis.z) / 2, tinggi: box.max.y, kotak: box }
      bentuk.set(nama, b)
      return b
    },
    rata: (b) => {
      const kunci = JSON.stringify([b.id, b.m, b.t, b.k, b.u, b.w])
      let r = rata.get(kunci)
      if (!r) {
        const { canvas, w, d, lut } = lukis(b)
        const map = new THREE.CanvasTexture(canvas)
        map.colorSpace = THREE.SRGBColorSpace
        map.anisotropy = 8
        const g = new THREE.PlaneGeometry(w, d, 12, 12).rotateX(-Math.PI / 2)
        // Paper never lies quite flat: its corners lift by a hair.
        if (['helai', 'label', 'cebis'].includes(b.m)) {
          const p = g.getAttribute('position')
          for (let i = 0; i < p.count; i++) {
            const [x, z] = [(p.getX(i) / w) * 2, (p.getZ(i) / d) * 2]
            p.setY(i, 0.0012 + Math.max(0, Math.abs(x * z) - 0.35) * Math.min(w, d) * 0.035 + (1 + Math.sin(x * 3 + z * 2)) * 0.0006)
          }
          g.computeVertexNormals()
        }
        const cetak = b.m === 'rangka' || b.m === 'tanda' || b.m === 'alur'
        const material = new THREE.MeshStandardMaterial({
          map,
          roughness: b.m === 'nombor' ? 0.4 : 0.92,
          transparent: lut,
          alphaTest: cetak || pola(b, 'surih') ? 0 : lut ? 0.35 : 0,
          side: THREE.DoubleSide,
          polygonOffset: cetak,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
          depthWrite: !cetak && !pola(b, 'surih'),
        })
        milik.push(g)
        r = { geometry: g, material, jejari: Math.hypot(w, d) / 2 }
        rata.set(kunci, r)
      }
      return r
    },
    buang: () => {
      for (const g of milik) g.dispose()
      for (const r of rata.values()) {
        r.material.map?.dispose()
        r.material.dispose()
      }
      bahan.buang()
    },
  }
}
const pola = (b: Benda, k: string) => (b.k ?? '').split(',').includes(k)

/** A shape in plain numbers (meshopt packs positions as integers, which a turn or a shift would spoil). */
function longgar(g: THREE.BufferGeometry) {
  const out = new THREE.BufferGeometry()
  for (const [nama, a] of Object.entries(g.attributes)) {
    const n = new Float32Array(a.count * a.itemSize)
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) n[i * a.itemSize + k] = a.getComponent(i, k)
    out.setAttribute(nama, new THREE.BufferAttribute(n, a.itemSize))
  }
  if (g.index) out.setIndex(g.index.clone())
  return out
}

/** Where a thing goes when it is opened or moved out of the way. */
export interface Letak {
  at: V3
  /** Turns, radians: about the upright, tilt, roll. */
  y: number
  x: number
  z: number
  s: number
}
const D = Math.PI / 180
export const letakAsal = (b: Benda): Letak => ({ at: b.at, y: (b.r ?? 0) * D, x: (b.c ?? 0) * D, z: 0, s: b.s ?? 1 })
const tambah = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export function letakBuka(b: Benda, gerak: Gerak, ke?: V3): Letak {
  const a = letakAsal(b)
  switch (gerak) {
    case 'angkat':
      return { ...a, at: tambah(a.at, ke ?? [0.24, 0, -0.08]), y: a.y + 0.22 }
    case 'geser':
      return { ...a, at: tambah(a.at, ke ?? [0.16, 0, 0]) }
    case 'laci':
      return { ...a, at: tambah(a.at, ke ?? [0, 0, 0.14]) }
    case 'tutup':
      return { ...a, x: a.x - 1.85 }
    case 'buka':
    case 'lipat': {
      // A leaf turned over about one edge: it comes down on the other side, its far edge a little raised.
      const k = ke ?? [0, 0, 0]
      const tegak = Math.abs(k[2]) > Math.abs(k[0])
      const renggang = gerak === 'lipat' ? 0.012 : 0.16
      const naik = ((tegak ? b.u?.[1] : b.u?.[0]) ?? 0.2) * 0.5 * Math.sin(renggang)
      const pusing = Math.PI - renggang
      return { ...a, at: tambah(a.at, [k[0], k[1] + naik, k[2]]), ...(tegak ? { x: a.x + Math.sign(k[2]) * pusing } : { z: a.z - Math.sign(k[0] || 1) * pusing }) }
    }
    case 'gulung':
      return { ...a, at: tambah(a.at, ke ?? [0, 0, -0.2]), x: a.x - 9.4 }
  }
}
