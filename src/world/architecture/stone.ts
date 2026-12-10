import * as THREE from 'three'

/**
 * Shared materials for the city. Textures are painted once on a canvas,
 * so no image files are downloaded. UVs on every stone surface are in world
 * units (see `withWorldUV`), so one texture tiles evenly on every wall.
 */

const TILE = 8 // world units covered by one repeat of the stone texture

function rand(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/** Dressed sandstone: courses of blocks with fine grain, plus a matching bump map. */
function paintSandstone(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512
  const colour = document.createElement('canvas')
  const height = document.createElement('canvas')
  colour.width = colour.height = height.width = height.height = size
  const c = colour.getContext('2d')!
  const h = height.getContext('2d')!
  const r = rand(11)

  c.fillStyle = '#d2b48a'
  c.fillRect(0, 0, size, size)
  h.fillStyle = '#c8c8c8'
  h.fillRect(0, 0, size, size)

  const course = 32
  for (let row = 0; row < size / course; row++) {
    const y = row * course
    let x = row % 2 === 0 ? 0 : -r() * 60
    while (x < size) {
      const w = 56 + r() * 64
      const tint = 0.88 + r() * 0.2
      c.fillStyle = `rgb(${Math.round(210 * tint)} ${Math.round(180 * tint)} ${Math.round(138 * tint)})`
      c.fillRect(x + 1, y + 1, w - 2, course - 2)
      h.fillStyle = `rgb(${Math.round(190 + r() * 30)} ${Math.round(190 + r() * 30)} ${Math.round(190 + r() * 30)})`
      h.fillRect(x + 1, y + 1, w - 2, course - 2)
      x += w
    }
    // Mortar joints read as fine dark lines.
    c.fillStyle = 'rgb(120 96 70 / 0.55)'
    c.fillRect(0, y, size, 1.5)
    h.fillStyle = '#5a5a5a'
    h.fillRect(0, y, size, 2)
  }
  // Grain and weathering.
  for (let i = 0; i < 9000; i++) {
    const x = r() * size
    const y = r() * size
    const a = r() * 0.12
    c.fillStyle = r() > 0.5 ? `rgb(255 240 210 / ${a})` : `rgb(90 60 40 / ${a})`
    c.fillRect(x, y, 1 + r() * 2, 1 + r() * 2)
  }
  const grad = c.createLinearGradient(0, 0, 0, size)
  grad.addColorStop(0, 'rgb(0 0 0 / 0)')
  grad.addColorStop(1, 'rgb(80 50 30 / 0.12)')
  c.fillStyle = grad
  c.fillRect(0, 0, size, size)

  const make = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(canvas)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1 / TILE, 1 / TILE)
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  return { map: make(colour, true), bump: make(height, false) }
}

let cache: ReturnType<typeof createMaterials> | null = null

function createMaterials() {
  const { map, bump } = paintSandstone()
  const stone = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: 0.92 })
  const stoneWarm = stone.clone()
  stoneWarm.color = new THREE.Color('#f0d2b0')
  const stoneShade = stone.clone()
  stoneShade.color = new THREE.Color('#9c8670')
  return {
    stone,
    stoneWarm,
    stoneShade,
    /** Deep recesses behind arches: almost unlit, so the arches read as openings. */
    recess: new THREE.MeshStandardMaterial({ color: '#2a1d1a', roughness: 1 }),
    gold: new THREE.MeshStandardMaterial({ color: '#e0a94a', metalness: 1, roughness: 0.28 }),
    goldDome: new THREE.MeshStandardMaterial({ color: '#d99f45', metalness: 0.95, roughness: 0.34 }),
    marble: new THREE.MeshStandardMaterial({ color: '#efe4d2', roughness: 0.6 }),
    /** Lamplight: bright enough to bloom. */
    lamp: new THREE.MeshBasicMaterial({ color: '#ffcf85', toneMapped: false }),
    lampSoft: new THREE.MeshBasicMaterial({ color: '#f5a85a', toneMapped: false }),
  }
}

export function cityMaterials() {
  cache ??= createMaterials()
  return cache
}

/** Rescale a geometry's UVs from 0..1 to world units, so stone tiles evenly. */
export function scaleUV(geometry: THREE.BufferGeometry, su: number, sv: number) {
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
  uv.needsUpdate = true
  return geometry
}

/** A box whose six faces carry world-unit UVs. */
export function stoneBox(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  const faceSize: [number, number][] = [
    [d, h], [d, h], [w, d], [w, d], [w, h], [w, h],
  ]
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v
      uv.setXY(i, uv.getX(i) * faceSize[f][0], uv.getY(i) * faceSize[f][1])
    }
  }
  uv.needsUpdate = true
  return g
}
