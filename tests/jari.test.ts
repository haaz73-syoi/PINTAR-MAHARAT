/* A finger that shares the screen with another one still presses its button (src/app/jari.ts). */
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'

class Butang {
  klik = 0
  closest() {
    return this
  }
  /** Of the two only Lari belongs to what one presses while playing. */
  matches(dipilih: string) {
    return dipilih === '.main' && this === lari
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

test('asked for (the Twilax edition), a button of play acts as the finger lands, and only once', async () => {
  const { actOnTouch } = await import('../src/app/jari')
  actOnTouch('.main')
  jari('pointerup', { id: 1, x: 80, pada: null })
  jari('pointerdown', { id: 8, utama: true })
  expect(lari.klik).toBe(1)
  jari('pointerup', { id: 8, utama: true })
  // The browser's own click comes after that: nobody else hears it.
  const klik = new Event('click', { cancelable: true })
  for (const [k, v] of Object.entries({ isTrusted: true, clientX: 700, clientY: 300 })) Object.defineProperty(klik, k, { value: v })
  let sampai = 0
  skrin.addEventListener('click', () => sampai++)
  skrin.dispatchEvent(klik)
  expect([lari.klik, sampai, klik.defaultPrevented]).toEqual([1, 0, true])
  // Beside the thumb on the stick as well, and what is not a button of play waits for the finger to leave.
  jari('pointerdown', { id: 1, utama: true, x: 80, pada: null })
  jari('pointerdown', { id: 9 })
  jari('pointerup', { id: 9 })
  jari('pointerdown', { id: 10, pada: peta })
  expect([lari.klik, peta.klik]).toEqual([2, 0])
  jari('pointerup', { id: 10, pada: peta })
  expect([lari.klik, peta.klik]).toEqual([2, 1])
  actOnTouch('')
})

test('a press that takes its own button away counts once, even when the browser never says the finger left', async () => {
  const { actOnTouch } = await import('../src/app/jari')
  actOnTouch('.main')
  const klik = (x: number) => {
    const e = new Event('click', { cancelable: true })
    for (const [k, v] of Object.entries({ isTrusted: true, clientX: x, clientY: 300 })) Object.defineProperty(e, k, { value: v })
    skrin.dispatchEvent(e)
    return e.defaultPrevented
  }
  // (Whatever the test before this one left behind.)
  klik(700)
  jari('pointerup', { id: 1, x: 80, pada: null })
  jari('pointerdown', { id: 11, utama: true })
  expect([lari.klik, klik(700)]).toEqual([1, true])
  // That one is dealt with: the next click is a click, also when the browser kept the last one to itself.
  expect(klik(700)).toBe(false)
  jari('pointerdown', { id: 12, utama: true })
  jari('pointerdown', { id: 13, utama: true, jenis: 'mouse' })
  expect(klik(700)).toBe(false)
  actOnTouch('')
})
