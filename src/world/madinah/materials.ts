import * as THREE from 'three'

/*
 * Materials for Madinah, painted once on canvases (no image downloads).
 * Surfaces use world-unit UVs (see stoneBox), so `repeat` sets metres per tile.
 */

function rand(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function canvasTexture(size: number, paint: (c: CanvasRenderingContext2D, r: () => number) => void, seed: number, metres: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d')!, rand(seed))
  const t = new THREE.CanvasTexture(canvas)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / metres, 1 / metres)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Mud plaster: warm, uneven, with soft blotches and straw flecks. */
function paintPlaster(base: [number, number, number]) {
  return (c: CanvasRenderingContext2D, r: () => number) => {
    const s = c.canvas.width
    c.fillStyle = `rgb(${base.join(' ')})`
    c.fillRect(0, 0, s, s)
    for (let i = 0; i < 260; i++) {
      const x = r() * s
      const y = r() * s
      const rad = 10 + r() * 60
      const g = c.createRadialGradient(x, y, 0, x, y, rad)
      const light = r() > 0.5
      g.addColorStop(0, light ? 'rgb(255 236 200 / 0.12)' : 'rgb(110 70 40 / 0.1)')
      g.addColorStop(1, 'rgb(0 0 0 / 0)')
      c.fillStyle = g
      c.fillRect(x - rad, y - rad, rad * 2, rad * 2)
    }
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = r() > 0.5 ? 'rgb(255 245 220 / 0.18)' : 'rgb(80 52 30 / 0.16)'
      c.fillRect(r() * s, r() * s, 1 + r() * 3, 1)
    }
  }
}

/** Packed sand with pebbles and wind streaks. */
function paintSand(c: CanvasRenderingContext2D, r: () => number) {
  const s = c.canvas.width
  c.fillStyle = 'rgb(206 174 128)'
  c.fillRect(0, 0, s, s)
  for (let i = 0; i < 700; i++) {
    const x = r() * s
    const y = r() * s
    const rad = 8 + r() * 40
    const g = c.createRadialGradient(x, y, 0, x, y, rad)
    g.addColorStop(0, r() > 0.5 ? 'rgb(232 206 160 / 0.12)' : 'rgb(160 118 76 / 0.12)')
    g.addColorStop(1, 'rgb(0 0 0 / 0)')
    c.fillStyle = g
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  // Wind ripples: faint curved streaks.
  c.lineWidth = 1.2
  for (let i = 0; i < 160; i++) {
    const y = r() * s
    const x = r() * s
    const len = 40 + r() * 120
    c.strokeStyle = r() > 0.5 ? 'rgb(150 110 70 / 0.10)' : 'rgb(245 228 196 / 0.12)'
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + len / 2, y + (r() - 0.5) * 14, x + len, y)
    c.stroke()
  }
  for (let i = 0; i < 9000; i++) {
    const tone = r()
    c.fillStyle = tone > 0.6 ? 'rgb(112 84 58 / 0.32)' : 'rgb(248 232 204 / 0.22)'
    const d = 0.8 + r() * 1.8
    c.fillRect(r() * s, r() * s, d, d)
  }
}

let cache: ReturnType<typeof create> | null = null

function create() {
  const plaster = canvasTexture(512, paintPlaster([201, 165, 118]), 3, 6)
  const plasterLight = canvasTexture(512, paintPlaster([226, 204, 168]), 5, 6)
  const sand = canvasTexture(1024, paintSand, 9, 7)
  const road = canvasTexture(512, paintPlaster([188, 160, 122]), 13, 6)
  return {
    mud: new THREE.MeshStandardMaterial({ map: plaster, roughness: 0.96 }),
    mudDark: new THREE.MeshStandardMaterial({ map: plaster, color: '#c8b096', roughness: 0.96 }),
    limewash: new THREE.MeshStandardMaterial({ map: plasterLight, roughness: 0.9 }),
    sand: new THREE.MeshStandardMaterial({ map: sand, roughness: 1, vertexColors: true }),
    road: new THREE.MeshStandardMaterial({ map: road, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
    wood: new THREE.MeshStandardMaterial({ color: '#7a5434', roughness: 0.85 }),
    palmTrunk: new THREE.MeshStandardMaterial({ color: '#5a3f28', roughness: 1 }),
    frond: new THREE.MeshStandardMaterial({ color: '#56702f', roughness: 0.85, side: THREE.DoubleSide }),
    lava: new THREE.MeshStandardMaterial({ color: '#3d3430', roughness: 1, flatShading: true }),
    water: new THREE.MeshStandardMaterial({ color: '#2f5a62', roughness: 0.15, metalness: 0.1 }),
    gold: new THREE.MeshStandardMaterial({ color: '#e0a94a', metalness: 1, roughness: 0.3 }),
    glow: new THREE.MeshBasicMaterial({ color: '#ffd58a', toneMapped: false, transparent: true, opacity: 0.5, depthWrite: false }),
  }
}

export function madinahMaterials() {
  cache ??= create()
  return cache
}
