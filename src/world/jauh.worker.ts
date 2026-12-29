import { MeshoptSimplifier } from 'meshoptimizer/simplifier'

/*
 * Works out lighter versions of a model beside the game (jauh.tsx): the same points, fewer triangles.
 * It runs on a thread of its own, so the walk goes on undisturbed.
 */

/** An attribute as it lies in memory: models come packed, several attributes woven into one array. */
export interface Woven {
  array: Float32Array | Int8Array | Uint8Array | Int16Array | Uint16Array
  offset: number
  stride: number
  size: number
  count: number
  normalized: boolean
}
export interface Job {
  id: number
  position: Woven
  /** What must stay in its place as well as the shape: normals, colours; each with its weight. */
  looks: { data: Woven; weight: number }[]
  index: Uint32Array | Uint16Array | null
  /** How far a point may stray, in the model's own measure, for each version. */
  errors: number[]
}
export interface Done {
  id: number
  /** Null where a version would be hardly lighter than the one before it. */
  versions: (Uint32Array<ArrayBuffer> | null)[]
}

const FULL: Record<string, number> = { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }

function unweave(w: Woven, out: Float32Array, at: number, width: number, size = w.size) {
  const k = w.normalized ? 1 / (FULL[w.array.constructor.name] ?? 1) : 1
  for (let i = 0; i < w.count; i++) for (let c = 0; c < size; c++) out[i * width + at + c] = w.array[i * w.stride + w.offset + c] * k
}

const ctx = self as unknown as { postMessage: (m: Done, move: Transferable[]) => void; onmessage: ((e: MessageEvent<Job>) => void) | null }

ctx.onmessage = async ({ data: job }) => {
  await MeshoptSimplifier.ready
  const n = job.position.count
  const position = new Float32Array(n * 3)
  unweave(job.position, position, 0, 3)
  const sizes = job.looks.map((l) => Math.min(l.data.size, 3))
  const width = sizes.reduce((a, b) => a + b, 0)
  const looks = new Float32Array(n * width)
  let at = 0
  job.looks.forEach((l, i) => {
    unweave(l.data, looks, at, width, sizes[i])
    at += sizes[i]
  })
  const weights = job.looks.flatMap((l, i) => Array<number>(sizes[i]).fill(l.weight))
  const index = job.index ? Uint32Array.from(job.index) : Uint32Array.from({ length: n }, (_, i) => i)
  const scale = MeshoptSimplifier.getScale(position, 3) || 1
  let last = index.length
  const versions = job.errors.map((error) => {
    const [light] = MeshoptSimplifier.simplifyWithAttributes(index, position, 3, looks, width, weights, null, 0, error / scale, ['Permissive', 'Prune'])
    if (light.length > last * 0.8 || !light.length) return null
    last = light.length
    return new Uint32Array(light)
  })
  ctx.postMessage(
    { id: job.id, versions },
    versions.flatMap((v) => (v ? [v.buffer] : [])),
  )
}
