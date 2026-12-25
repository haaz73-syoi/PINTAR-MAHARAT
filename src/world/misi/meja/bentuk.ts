/*
 * Shapes the game cuts out of paper itself, as plain numbers: how a page is torn, where each piece's
 * middle lies on the whole page. Used by the drawings (lukis.ts) and by the missions' content, which has
 * to say where the pieces belong. No three.js here.
 */
export type Titik = [number, number]

/** The same torn edge every time: small numbers that look like chance. */
const kasar = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v) - 0.5
}
/** A torn line from a to b, with its two ends as they are. */
function koyak(a: Titik, b: Titik, benih: number, kuat: number, n = 13): Titik[] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const l = Math.hypot(dx, dy)
  const out: Titik[] = [a]
  for (let i = 1; i < n; i++) {
    const t = i / n
    const d = (Math.sin(t * Math.PI * 2.3 + benih) * 0.55 + kasar(benih * 17 + i) * 0.9) * kuat
    out.push([a[0] + dx * t - (dy / l) * d, a[1] + dy * t + (dx / l) * d])
  }
  return [...out, b]
}

/**
 * A page of w by d torn in three (or in two): outlines from its middle, x to the right, y down the page.
 * `lain` tears a page in two along another line, deeper: tags whose halves fit only their own.
 */
export function koyakan([w, d]: [number, number], n: 2 | 3, lain = 0): Titik[][] {
  const [x, y] = [w / 2, d / 2]
  const kuat = Math.min(w, d) * 0.055
  if (n === 2) {
    const miring = [0.08, -0.1, 0.02, 0.12][lain % 4]
    const g = koyak([w * miring, -y], [-w * miring * 0.75, y], 2.2 + lain * 1.9, kuat * (lain ? 2.4 : 1))
    return [
      [[-x, -y], ...g, [-x, y]],
      [...g, [x, y], [x, -y]],
    ]
  }
  const atas = koyak([-x, -d * 0.1], [x, -d * 0.2], 1.3, kuat)
  const tengah = atas[7]
  const bawah = koyak(tengah, [w * 0.02, y], 4.1, kuat, 9)
  return [
    [[-x, -y], [x, -y], ...[...atas].reverse()],
    [...atas.slice(0, 8), ...bawah.slice(1), [-x, y]],
    [...atas.slice(7), [x, y], ...[...bawah].reverse().slice(0, -1)],
  ]
}
export const kotakBentuk = (s: Titik[]) => {
  const xs = s.map((q) => q[0])
  const ys = s.map((q) => q[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, d: y1 - y0 }
}
/** Where a piece's middle lies, from the middle of the whole page. */
export const pusatCebis = (u: [number, number], n: 2 | 3, i: number, lain = 0): Titik => {
  const k = kotakBentuk(koyakan(u, n, lain)[i])
  return [k.x, k.y]
}

/** How far a printed mark (rangka, tanda, alur) is drawn above where it is put. */
export const ANGKAT_CETAK = 0.0015
/** Paper never lies quite flat: how high a sheet of w by d stands at (x, z), each from -1 to 1 across it. */
export const angkatKertas = (x: number, z: number, w: number, d: number) => 0.0012 + Math.max(0, Math.abs(x * z) - 0.35) * Math.min(w, d) * 0.035 + (1 + Math.sin(x * 3 + z * 2)) * 0.0006
