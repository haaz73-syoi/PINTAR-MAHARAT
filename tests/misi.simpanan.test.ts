import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/*
 * Saving the journey: nothing done is lost, and nothing saved is overwritten, however quickly the world is
 * left, opened again, or changed for another character while a write is still on its way.
 */
const awan = vi.hoisted(() => {
  const kosong = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  Object.assign(globalThis, { localStorage: kosong, sessionStorage: kosong, window: globalThis, location: { search: '', hash: '' }, addEventListener: () => undefined, document: { documentElement: {}, addEventListener: () => undefined } })
  return { simpan: new Map<string, { state: { steps: string[] }; rev: number }>(), tulis: 0, putus: false }
})
const lambat = (ms: number) => new Promise((r) => setTimeout(r, ms))
// A slow server that keeps the same rule as firestore.rules: each write is one revision on.
vi.mock('../src/firebase/misi', () => ({
  loadMisi: async (uid: string, hero: string) => {
    await lambat(50)
    if (awan.putus) throw new Error('offline')
    return awan.simpan.get(`${uid}/${hero}`) ?? null
  },
  saveMisi: async (uid: string, hero: string, state: { steps: string[] }, rev: number) => {
    await lambat(200)
    const ada = awan.simpan.get(`${uid}/${hero}`)?.rev ?? 0
    if (awan.putus || rev !== ada + 1) throw new Error('refused')
    awan.tulis++
    awan.simpan.set(`${uid}/${hero}`, { state, rev })
  },
}))
import type { MisiState } from '../src/world/misi/keadaan'
import { useMisi } from '../src/world/misi/store'

const tambah = (langkah: string) => (s: MisiState) => ({ ...s, steps: [...s.steps, langkah] }) as MisiState
const main = () => useMisi.getState()
const buka = async (hero: 'hamzah' | 'asiah' = 'hamzah') => {
  const p = main().start('murid', hero)
  await vi.advanceTimersByTimeAsync(1000)
  await p
}
const ada = (hero = 'hamzah') => awan.simpan.get(`murid/${hero}`)?.state.steps ?? []

describe('misi: simpanan', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    awan.simpan.clear()
    awan.tulis = 0
    awan.putus = false
  })
  afterEach(async () => {
    main().stop()
    await vi.advanceTimersByTimeAsync(5000)
    vi.useRealTimers()
  })

  it('a step is written at once, table work when the hands are still', async () => {
    await buka()
    main().act(tambah('MD-1:a'))
    await vi.advanceTimersByTimeAsync(250)
    expect(ada()).toEqual(['MD-1:a'])
    main().act(tambah('MD-1:b'), true)
    await vi.advanceTimersByTimeAsync(1000)
    expect(ada()).toEqual(['MD-1:a'])
    await vi.advanceTimersByTimeAsync(2000)
    expect(ada()).toEqual(['MD-1:a', 'MD-1:b'])
  })

  it('what is done during a write is written after it', async () => {
    await buka()
    main().act(tambah('MD-1:a'))
    await vi.advanceTimersByTimeAsync(50)
    main().act(tambah('MD-1:b'))
    main().act(tambah('MD-1:bantu'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(ada()).toEqual(['MD-1:a', 'MD-1:b', 'MD-1:bantu'])
    expect(awan.tulis).toBe(2)
  })

  it('leaving the world during a write loses nothing, and opening it again waits for that write', async () => {
    await buka()
    main().act(tambah('MD-1:a'))
    await vi.advanceTimersByTimeAsync(50)
    main().act(tambah('MD-1:b'))
    main().stop()
    await buka()
    expect(main().status).toBe('ready')
    expect(main().state.steps).toEqual(['MD-1:a', 'MD-1:b'])
    main().act(tambah('MD-1:bantu'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(ada()).toEqual(['MD-1:a', 'MD-1:b', 'MD-1:bantu'])
  })

  it('opened and closed again before that write has landed: the blank state never reaches the server', async () => {
    await buka()
    main().act(tambah('MD-1:a'))
    await vi.advanceTimersByTimeAsync(50)
    main().act(tambah('MD-1:b'))
    main().stop()
    const p = main().start('murid', 'asiah')
    main().stop()
    await vi.advanceTimersByTimeAsync(2000)
    await p
    expect(ada()).toEqual(['MD-1:a', 'MD-1:b'])
    expect(awan.simpan.has('murid/asiah')).toBe(false)
  })

  it('two characters keep their own journeys', async () => {
    await buka()
    main().act(tambah('MD-1:a'), true)
    main().stop()
    await buka('asiah')
    expect(main().state.steps).toEqual([])
    main().act(tambah('MD-2:a'))
    await vi.advanceTimersByTimeAsync(1000)
    expect([ada(), ada('asiah')]).toEqual([['MD-1:a'], ['MD-2:a']])
  })

  it('a newer save from another tab is taken, not overwritten', async () => {
    await buka()
    awan.simpan.set('murid/hamzah', { state: { ...main().state, steps: ['MD-1:a', 'MD-1:b'] }, rev: 4 })
    main().act(tambah('MD-1:a'))
    await vi.advanceTimersByTimeAsync(1000)
    expect(ada()).toEqual(['MD-1:a', 'MD-1:b'])
    expect(main().state.steps).toEqual(['MD-1:a', 'MD-1:b'])
    expect(main().rev).toBe(4)
  })

  it('a save that cannot be read is played without writing', async () => {
    awan.simpan.set('murid/hamzah', { state: { ...main().state, steps: ['MD-1:a'] }, rev: 1 })
    awan.putus = true
    await buka()
    awan.putus = false
    expect(main().status).toBe('local')
    main().act(tambah('MD-1:b'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(ada()).toEqual(['MD-1:a'])
  })
})
