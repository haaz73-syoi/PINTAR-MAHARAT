/**
 * Procedural desert terrain: long wind-shaped dune ridges, a winding
 * caravan road towards the city, and a flat plateau where the city stands.
 * Pure functions so the same height can be sampled when placing objects.
 */

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = smooth(x - xi)
  const yf = smooth(y - yi)
  const a = hash(xi, yi)
  const b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1)
  const d = hash(xi + 1, yi + 1)
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf
}

function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq)
    freq *= 2
    amp *= 0.5
  }
  return sum
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Where the caravan road runs at depth z. */
export function roadX(z: number): number {
  return Math.sin(z * 0.025) * 7
}

export const CITY_Z = -170
export const CITY_HEIGHT = 2

export function terrainHeight(x: number, z: number): number {
  const warp = fbm(x * 0.008, z * 0.008) * 3
  // Wind-shaped crests: sharp on one side, soft on the other.
  const ridge = 1 - Math.abs(Math.sin(x * 0.045 + z * 0.018 + warp))
  const dunes = Math.pow(ridge, 2.2) * 9 + fbm(x * 0.02, z * 0.02) * 5
  const ripples = fbm(x * 0.35, z * 0.12, 2) * 0.25

  // Keep the road low and gentle so the eye travels down it to the city.
  const roadMask = smoothstep(4, 26, Math.abs(x - roadX(z)))
  let h = dunes * (0.15 + 0.85 * roadMask) + ripples

  // Settle the land into a plateau under the city.
  const cityMask = 1 - smoothstep(70, 120, Math.hypot(x * 0.55, (z - CITY_Z) * 1.1))
  h = h * (1 - cityMask) + CITY_HEIGHT * cityMask

  return h
}
