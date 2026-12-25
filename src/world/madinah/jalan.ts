import * as THREE from 'three'

/** A road: a flat strip along the points, with its width in the vertices so the sand can creep over its edges (sand.ts). */
export function ribbon(points: [number, number][], width: number) {
  const pos: number[] = []
  const uv: number[] = []
  const wide: number[] = []
  const idx: number[] = []
  // Densify so corners are smooth.
  const pts: THREE.Vector2[] = []
  const curve = new THREE.SplineCurve(points.map(([x, z]) => new THREE.Vector2(x, z)))
  const n = points.length * 12
  for (let i = 0; i <= n; i++) pts.push(curve.getPoint(i / n))
  let along = 0
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(pts.length - 1, i + 1)]
    const dir = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize()
    const nrm = new THREE.Vector2(-dir.y, dir.x)
    if (i > 0) along += p.distanceTo(pts[i - 1])
    pos.push(p.x + nrm.x * width / 2, 0.03, p.y + nrm.y * width / 2, p.x - nrm.x * width / 2, 0.03, p.y - nrm.y * width / 2)
    uv.push(0, along, width, along)
    wide.push(width, width)
    if (i < pts.length - 1) {
      const k = i * 2
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  })
  // Where a tight bend folds the strip, turn the folded triangles to face up again.
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]
    const cross = (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2])
    if (cross < 0) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]]
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  // How wide the road is, so the material can fade its edges into the sand.
  g.setAttribute('width', new THREE.Float32BufferAttribute(wide, 1))
  g.setIndex(idx)
  // Flat road: normals straight up, so tight bends that fold the strip never shade dark.
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return g
}
