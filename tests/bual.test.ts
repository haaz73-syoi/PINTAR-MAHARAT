/* The camera while two people talk: beside them, both faces seen, never through a wall. */
import { afterEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { bual, lawanBual, rayBox, sudutBual } from '../src/world/madinah/bual'
import { EXTRA_SOLIDS } from '../src/world/madinah/collide'
import { groundHeight, type Box } from '../src/world/madinah/layout'

// Open desert: nothing solid within ten metres.
const [X, Z] = [0, 170]
const y = groundHeight(X, Z)
const p = { x: X, z: Z }
const tembok = (x: number, z: number, hx: number, hz: number): Box => ({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, height: 4 })
const letak = (...b: Box[]) => void EXTRA_SOLIDS.push(...b)

afterEach(() => {
  EXTRA_SOLIDS.length = 0
  bual.bab1 = null
  bual.misi = null
})
/** Where a point comes on the screen: x from -1 (left) to 1. */
function skrin(s: { sasar: THREE.Vector3; mata: THREE.Vector3 }, o: { x: number; z: number }, tinggi: number) {
  const c = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100)
  c.position.copy(s.mata)
  c.lookAt(s.sasar)
  c.updateMatrixWorld()
  return new THREE.Vector3(o.x, y + tinggi, o.z).project(c)
}

describe('kamera perbualan', () => {
  it('pemain di kiri, lawan di kanan, kepala kedua-duanya di atas kotak, dari mana-mana arah', () => {
    for (let a = 0; a < 6.28; a += 0.4)
      for (const d of [1.2, 1.8, 3]) {
        const q = { x: X + Math.sin(a) * d, z: Z + Math.cos(a) * d }
        const s = sudutBual(p, q, y)
        expect(s).not.toBeNull()
        const [kiri, kanan] = [skrin(s!, p, 1.4), skrin(s!, q, 1.6)]
        expect(kiri.x).toBeLessThan(-0.1)
        expect(kanan.x).toBeGreaterThan(0.1)
        for (const k of [kiri, kanan]) {
          expect(Math.abs(k.x)).toBeLessThan(0.85)
          // Between the task plate and the top of a tall box (57% down the screen).
          expect(k.y).toBeGreaterThan(0)
          expect(k.y).toBeLessThan(0.75)
        }
      }
  })
  it('tembok di sebelah: kamera di sebelah lagi, tidak di dalam atau di belakang tembok', () => {
    const q = { x: X + 1.8, z: Z }
    const bebas = sudutBual(p, q, y)!
    const sisi = Math.sign(bebas.mata.z - Z)
    const t = tembok(X + 0.9, Z + sisi * 1.4, 6, 0.2)
    letak(t)
    const s = sudutBual(p, q, y)!
    expect(Math.sign(s.mata.z - Z)).toBe(-sisi)
    for (const o of [p, q]) {
      const dari = new THREE.Vector3(o.x, y + 1.4, o.z)
      const arah = s.mata.clone().sub(dari)
      expect(rayBox(dari, arah.clone().normalize(), t)).toBeGreaterThan(arah.length())
    }
  })
  it('lorong sempit di kedua-dua belah: kamera biasa kekal', () => {
    letak(tembok(X + 0.9, Z + 1, 6, 0.2), tembok(X + 0.9, Z - 1, 6, 0.2), tembok(X - 1.4, Z, 0.2, 1), tembok(X + 3.2, Z, 0.2, 1))
    expect(sudutBual(p, { x: X + 1.8, z: Z }, y)).toBeNull()
  })
  it('hanya apabila mereka berdiri bersama', () => {
    bual.misi = { x: X + 2, z: Z }
    expect(lawanBual(X, Z)).toBe(bual.misi)
    expect(lawanBual(X + 40, Z)).toBeNull()
  })
})
