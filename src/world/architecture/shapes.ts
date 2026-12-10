import * as THREE from 'three'

/**
 * A pointed (two-centred) arch outline, the signature of Islamic architecture.
 * `spring` is the height where the curve begins; `r` sets how pointed it is
 * (0.5 = round, larger = sharper).
 */
export function archPath(path: THREE.Path, cx: number, y0: number, w: number, spring: number, r = 0.8) {
  const half = w / 2
  const radius = r * w
  const offset = radius - half
  const leftCx = cx - half + radius
  const rightCx = cx + half - radius
  const yS = y0 + spring
  const apexLeft = Math.acos(-offset / radius)
  const apexRight = Math.acos(offset / radius)
  path.moveTo(cx - half, y0)
  path.lineTo(cx - half, yS)
  path.absarc(leftCx, yS, radius, Math.PI, apexLeft, true)
  path.absarc(rightCx, yS, radius, apexRight, 0, true)
  path.lineTo(cx + half, y0)
  path.lineTo(cx - half, y0)
  return path
}

export function archShape(w: number, spring: number, r = 0.8) {
  return archPath(new THREE.Shape(), 0, 0, w, spring, r) as THREE.Shape
}

/** Height of an arch's apex above its base. */
export function archHeight(w: number, spring: number, r = 0.8) {
  const radius = r * w
  const offset = radius - w / 2
  return spring + Math.sqrt(radius * radius - offset * offset)
}

export interface Opening {
  cx: number
  w: number
  spring: number
  y0?: number
}

/** A flat wall with pointed-arch openings cut through it. */
export function arcadeGeometry(width: number, height: number, depth: number, openings: Opening[], bevel = 0.08) {
  const shape = new THREE.Shape()
  shape.moveTo(-width / 2, 0)
  shape.lineTo(width / 2, 0)
  shape.lineTo(width / 2, height)
  shape.lineTo(-width / 2, height)
  shape.lineTo(-width / 2, 0)
  for (const o of openings) shape.holes.push(archPath(new THREE.Path(), o.cx, o.y0 ?? 0, o.w, o.spring))
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    curveSegments: 10,
  })
  g.translate(0, 0, -depth / 2)
  return g
}

/** A frame around a pointed arch: used in nested layers for a deep, carved portal. */
export function archFrameGeometry(outerW: number, outerH: number, w: number, spring: number, depth: number) {
  return arcadeGeometry(outerW, outerH, depth, [{ cx: 0, w, spring }], 0.04)
}

/** Profile of a slightly bulbous, pointed dome, for LatheGeometry. */
export function domeProfile(radius: number, height: number, bulge = 0.08, tip = 0.18, steps = 28) {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2)
    const x = radius * Math.cos(a) * (1 + bulge * Math.sin(2 * a))
    const y = height * Math.sin(a) + tip * height * Math.pow(Math.sin(a), 12)
    pts.push(new THREE.Vector2(Math.max(x, 0.001), y))
  }
  pts.push(new THREE.Vector2(0, pts[pts.length - 1].y))
  return pts
}

/** The finial atop a dome: stacked orbs rising to a crescent. */
export function finialProfile(scale: number) {
  const p = (x: number, y: number) => new THREE.Vector2(x * scale, y * scale)
  return [
    p(0.001, 0), p(0.32, 0), p(0.32, 0.1), p(0.12, 0.2), p(0.12, 0.35),
    p(0.3, 0.55), p(0.3, 0.7), p(0.1, 0.9), p(0.1, 1.0), p(0.22, 1.15),
    p(0.22, 1.3), p(0.06, 1.45), p(0.06, 1.75), p(0.001, 1.8),
  ]
}

/** A stepped merlon (shurafa) for the crenellated parapets. */
export function merlonGeometry(w: number, h: number, depth: number) {
  const s = new THREE.Shape()
  const step = w / 6
  s.moveTo(-w / 2, 0)
  s.lineTo(w / 2, 0)
  s.lineTo(w / 2, h * 0.45)
  s.lineTo(w / 2 - step, h * 0.45)
  s.lineTo(w / 2 - step, h * 0.75)
  s.lineTo(w / 2 - 2 * step, h * 0.75)
  s.lineTo(w / 2 - 2 * step, h)
  s.lineTo(-w / 2 + 2 * step, h)
  s.lineTo(-w / 2 + 2 * step, h * 0.75)
  s.lineTo(-w / 2 + step, h * 0.75)
  s.lineTo(-w / 2 + step, h * 0.45)
  s.lineTo(-w / 2, h * 0.45)
  s.lineTo(-w / 2, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false })
  g.translate(0, 0, -depth / 2)
  return g
}
