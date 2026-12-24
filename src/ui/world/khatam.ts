/** The outline of an eight-pointed star (two squares), its points at radius r. */
export function khatam(cx: number, cy: number, r: number) {
  const inner = r * 0.7654
  let d = ''
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2
    const q = i % 2 ? inner : r
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * q).toFixed(2)} ${(cy + Math.sin(a) * q).toFixed(2)}`
  }
  return `${d}Z`
}
