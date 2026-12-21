/*
 * RAWI-Madinah-V2 (pek pemilik, 21 Dis 2026) -> game.
 *
 * Guna:  node tools/aset-v2/proses.mjs <folder pek RAWI-Madinah-V2> <repo>
 *
 * Hasil:
 *   public/models/madinah-v2/<aset>.glb        model penuh, geometri dimampat meshopt (tiada butiran dibuang)
 *   public/models/madinah-v2/<aset>-jauh.glb   siluet jauh pek (far/)
 *   src/world/madinah/tapak-v2.json            kedudukan dalam peta game, kotak fizik, pintu, penanda, kandil
 *
 * Fizik guna `boxes` daripada manifest (bukan mesh collision/): TEKNIKAL.md membenarkan salah satu,
 * dan enjin pemain game berasaskan kotak. Fail source/, preview/ dan tools/ pek tidak disalin ke web.
 *
 * Paksi: manifest (glTF) +X timur, +Y atas, +Z selatan; sama dengan dunia game, jadi tiada penukaran.
 * Peta game dipadatkan (keputusan pemilik, 21 Dis 2026): setiap tempat kekal di arah sebenar dari
 * Nabawi tetapi lebih dekat. Hanya kedudukan mendatar diubah; saiz, yaw dan ketinggian pangkal kekal.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [PACK, REPO] = process.argv.slice(2)
if (!PACK || !REPO) throw new Error('guna: node proses.mjs <pek> <repo>')
const OUT = join(REPO, 'public/models/madinah-v2')
const DATA = join(REPO, 'src/world/madinah/tapak-v2.json')
mkdirSync(OUT, { recursive: true })

/** Aset pek -> id tempat dalam game (sama dengan minimap dan nama kawasan) dan kedudukan (x, z) dalam peta. */
const PLACES = [{ asset: '01-Quba', id: 'quba', at: [60, 300] }]

/** Nod yang disembunyikan: lampu jalan moden (pemilik, 21 Dis 2026: pelita dan obor gaya lama sahaja). */
const HIDE = ['Lampu |']

const manifest = JSON.parse(readFileSync(join(PACK, 'manifest.json'), 'utf8'))
const ROLE = { solid: 0, floor: 1, ramp: 2 }
const r3 = (v) => Math.round(v * 1000) / 1000

function optimize(src, dst) {
  execFileSync(
    'npx',
    ['--yes', '@gltf-transform/cli@4', 'optimize', src, dst, '--compress', 'meshopt', '--texture-compress', 'false', '--simplify', 'false', '--join', 'false', '--flatten', 'false', '--instance', 'false', '--palette', 'false'],
    { stdio: 'ignore' },
  )
}

/** Baca GLB asal (tanpa mampatan) secukupnya untuk mencari kandil: pusat setiap gugusan bucu. */
function chandeliers(path) {
  const f = readFileSync(path)
  const n = f.readUInt32LE(12)
  const g = JSON.parse(f.subarray(20, 20 + n).toString())
  const bin = 20 + n + 8
  const node = g.nodes.find((nd) => /\| Kandil/.test(nd.name ?? ''))
  if (!node) return []
  if (node.translation || node.rotation || node.scale) throw new Error('nod kandil berpindah; kemas kini skrip')
  const pts = []
  for (const p of g.meshes[node.mesh].primitives) {
    const a = g.accessors[p.attributes.POSITION]
    const bv = g.bufferViews[a.bufferView]
    const off = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0)
    for (let i = 0; i < a.count; i++) pts.push([f.readFloatLE(off + i * 12), f.readFloatLE(off + i * 12 + 4), f.readFloatLE(off + i * 12 + 8)])
  }
  // Gugusan: sel 1 m di XZ yang bersambung.
  const cells = new Map()
  for (const p of pts) {
    const k = `${Math.floor(p[0])},${Math.floor(p[2])}`
    if (!cells.has(k)) cells.set(k, [])
    cells.get(k).push(p)
  }
  const seen = new Set()
  const out = []
  for (const k of cells.keys()) {
    if (seen.has(k)) continue
    const stack = [k]
    seen.add(k)
    const group = []
    while (stack.length) {
      const c = stack.pop()
      group.push(...cells.get(c))
      const [i, j] = c.split(',').map(Number)
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const q = `${i + di},${j + dj}`
        if (cells.has(q) && !seen.has(q)) {
          seen.add(q)
          stack.push(q)
        }
      }
    }
    const lo = [Infinity, Infinity, Infinity]
    const hi = [-Infinity, -Infinity, -Infinity]
    for (const p of group) for (let a = 0; a < 3; a++) (lo[a] = Math.min(lo[a], p[a])), (hi[a] = Math.max(hi[a], p[a]))
    out.push([r3((lo[0] + hi[0]) / 2), r3(lo[1]), r3((lo[2] + hi[2]) / 2)])
  }
  return out.sort((a, b) => a[2] - b[2] || a[0] - b[0])
}

/** Sempadan mendatar model (setempat): [minX, minZ, maxX, maxZ]. */
function footprint(path) {
  const f = readFileSync(path)
  const n = f.readUInt32LE(12)
  const g = JSON.parse(f.subarray(20, 20 + n).toString())
  let b = [Infinity, Infinity, -Infinity, -Infinity]
  for (const nd of g.nodes) {
    if (nd.mesh === undefined || (nd.name ?? '').startsWith('Pokok-Kurma')) continue
    const t = nd.translation ?? [0, 0, 0]
    for (const p of g.meshes[nd.mesh].primitives) {
      const a = g.accessors[p.attributes.POSITION]
      b = [Math.min(b[0], a.min[0] + t[0]), Math.min(b[1], a.min[2] + t[2]), Math.max(b[2], a.max[0] + t[0]), Math.max(b[3], a.max[2] + t[2])]
    }
  }
  return b.map(r3)
}

/**
 * Kedudukan (setempat x, z) nod yang disembunyikan. Kotak fizik di situ dibuang (tiada dinding
 * halimunan), dan game memasang tiang pelita gaya lama di tempat yang sama (`posts`).
 */
function hiddenAt(path) {
  const f = readFileSync(path)
  const n = f.readUInt32LE(12)
  const g = JSON.parse(f.subarray(20, 20 + n).toString())
  return g.nodes.filter((nd) => HIDE.some((h) => (nd.name ?? '').startsWith(h))).map((nd) => [r3(nd.translation?.[0] ?? 0), r3(nd.translation?.[2] ?? 0)])
}

const sites = []
for (const place of PLACES) {
  const a = manifest.assets.find((x) => x.id === place.asset)
  if (!a) throw new Error(`tiada ${place.asset} dalam manifest`)
  optimize(join(PACK, a.visual), join(OUT, `${a.id}.glb`))
  if (a.far) copyFileSync(join(PACK, a.far), join(OUT, `${a.id}-jauh.glb`))
  if (a.far) optimize(join(OUT, `${a.id}-jauh.glb`), join(OUT, `${a.id}-jauh.glb`))
  const posts = hiddenAt(join(PACK, a.visual))
  const kept = a.boxes.filter((b) => !(b.role === 'solid' && posts.some(([x, z]) => Math.hypot(b.center[0] - x, b.center[2] - z) < 0.3)))
  sites.push({
    asset: a.id,
    id: place.id,
    pos: [place.at[0], r3(a.position[1]), place.at[1]],
    yaw: a.yaw,
    real: [r3(a.position[0]), r3(a.position[2])],
    far: !!a.far,
    foot: footprint(join(PACK, a.visual)),
    hide: HIDE,
    // [peranan, cx, cy, cz, sx, sy, sz, yaw, rise, tag]: peranan 0 pepejal, 1 lantai, 2 cerun.
    boxes: kept.map((b) => [ROLE[b.role], ...b.center.map(r3), ...b.size.map(r3), r3(b.yaw), r3(b.rise ?? 0), b.tag ?? '']),
    doors: a.doors.map((d) => ({ node: d.node, clip: d.clip, seconds: d.seconds, hinge: d.hinge.map(r3), closedYaw: d.closedYaw, openDelta: d.openDeltaRad, center: d.center.map(r3), size: d.size.map(r3) })),
    markers: a.markers,
    lamps: chandeliers(join(PACK, a.visual)),
    posts,
  })
  console.log(a.id, 'kotak', kept.length, 'dibuang', a.boxes.length - kept.length, 'tiang', posts.length, 'pintu', a.doors.length, 'kandil', sites.at(-1).lamps.length)
}

writeFileSync(DATA, JSON.stringify({ _nota: 'Dijana oleh tools/aset-v2/proses.mjs daripada manifest pek RAWI-Madinah-V2. Jangan sunting dengan tangan.', sites }, null, 0))
console.log('DATA', DATA)
