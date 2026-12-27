/* A finger that shares the screen with another one still presses its button (src/app/jari.ts). */
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

class Butang {
  klik = 0
  closest() {
    return this
  }
  click() {
    this.klik++
  }
}
const skrin = new EventTarget()
const lari = new Butang()
const peta = new Butang()

type Isi = { id?: number; utama?: boolean; x?: number; y?: number; pada?: Butang | null; jenis?: string }
function jari(type: string, { id = 1, utama = false, x = 700, y = 300, pada = lari, jenis = 'touch' }: Isi = {}) {
  const e = new Event(type, { cancelable: true })
  for (const [k, v] of Object.entries({ pointerId: id, isPrimary: utama, clientX: x, clientY: y, pointerType: jenis, target: pada })) Object.defineProperty(e, k, { value: v })
  skrin.dispatchEvent(e)
}
beforeAll(async () => {
  vi.stubGlobal('window', skrin)
  vi.stubGlobal('Element', Butang)
  await import('../src/app/jari')
})
beforeEach(() => {
  lari.klik = peta.klik = 0
  // The thumb on the stick: the first finger, on nothing that can be pressed.
  jari('pointerdown', { id: 1, utama: true, x: 80, y: 300, pada: null })
})

test('a second finger presses the button while the first one walks', () => {
  jari('pointerdown', { id: 2 })
  jari('pointerup', { id: 2 })
  expect(lari.klik).toBe(1)
  jari('pointerdown', { id: 3, pada: peta })
  jari('pointerup', { id: 3, pada: peta })
  expect([lari.klik, peta.klik]).toEqual([1, 1])
})

test('a finger that slides, or that the browser takes away, presses nothing', () => {
  jari('pointerdown', { id: 2 })
  jari('pointerup', { id: 2, x: 640 })
  jari('pointerdown', { id: 3 })
  jari('pointercancel', { id: 3 })
  jari('pointerup', { id: 3 })
  expect(lari.klik).toBe(0)
})

test('a button touched first is pressed too, when the other thumb comes down before it is let go', () => {
  jari('pointerup', { id: 1, x: 80, pada: null })
  jari('pointerdown', { id: 4, utama: true })
  jari('pointerdown', { id: 5, x: 80, pada: null })
  jari('pointerup', { id: 4, utama: true })
  expect(lari.klik).toBe(1)
})

test('one finger alone, and the mouse, are left to the browser', () => {
  jari('pointerup', { id: 1, x: 80, pada: null })
  jari('pointerdown', { id: 6, utama: true })
  jari('pointerup', { id: 6, utama: true })
  jari('pointerdown', { id: 7, jenis: 'mouse' })
  jari('pointerup', { id: 7, jenis: 'mouse' })
  expect(lari.klik).toBe(0)
})
