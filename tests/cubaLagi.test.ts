import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { JEDA, bolehCubaLagi } from '../src/world/cubaLagi'

const ambil = (url: string) => new Promise<ArrayBuffer>((ok, tidak) => new THREE.FileLoader().setResponseType('arraybuffer').load(url, (d) => ok(d as ArrayBuffer), undefined, tidak))

describe('a weak line', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // Browsers have it, Node does not.
    vi.stubGlobal('ProgressEvent', class extends Event {})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('asks again when the line broke, and goes on as if nothing happened', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValue(new Response(new Uint8Array([1, 2, 3])))
    vi.stubGlobal('fetch', fetch)
    const got = ambil('http://x/a.glb')
    await vi.advanceTimersByTimeAsync(JEDA[0] + JEDA[1] + 10)
    expect((await got).byteLength).toBe(3)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('gives up after the last try', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetch)
    const got = expect(ambil('http://x/b.glb')).rejects.toThrow('Failed to fetch')
    await vi.advanceTimersByTimeAsync(10_000)
    await got
    expect(fetch).toHaveBeenCalledTimes(1 + JEDA.length)
  })

  it('does not ask again for a file that is not there', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('', { status: 404 }))
    vi.stubGlobal('fetch', fetch)
    const got = expect(ambil('http://x/c.glb')).rejects.toThrow('404')
    await vi.advanceTimersByTimeAsync(10_000)
    await got
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(bolehCubaLagi({ response: { status: 503 } })).toBe(true)
  })
})
