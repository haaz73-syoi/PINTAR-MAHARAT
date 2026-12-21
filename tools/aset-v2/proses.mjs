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
 * dan enjin pemain game berasaskan kotak. Bukit (terrain=static-trimesh) diukur dari mesh visualnya
 * menjadi grid ketinggian. Fail source/, preview/ dan tools/ pek tidak disalin ke web.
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

/**
 * Aset pek -> tempat dalam game. `id` ialah kawasan (nama di minimap dan pertukaran zon); `key` unik.
 *   at:      kedudukan asal model (x, z) dalam peta game (masjid)
 *   centre:  pusat bentuk model dalam peta game (konteks: jaraknya daripada masjid induk dipendekkan)
 *   real:    asal model = asal induk dalam game + kedudukan sebenar (latar Uhud, seperti pek)
 *   east/centreZ: latar Sila: pinggir timurnya di x itu (di luar peta), pusatnya di z itu
 *   parent:  dimuat bersama zon induk;  terrain: tanah boleh didaki (grid ketinggian);  backdrop: latar jauh
 * Keputusan susun atur (21 Dis 2026, saiz penuh): lihat public/models/madinah-v2/SUMBER.md.
 */
const PLACES = [
  { asset: '01-Quba', id: 'quba', at: [60, 300] },
  { asset: '02-Qiblatain', id: 'qiblatain', at: [-322, -210] },
  { asset: '03-Al-Ghamamah', id: 'ghamamah', at: [-245, 110] },
  { asset: '04-Abu-Bakar', id: 'abubakar', at: [-306, 66] },
  { asset: '05-Ali-bin-Abi-Talib', id: 'ali', at: [-307, -26] },
  { asset: '06-Sayyid-al-Syuhada', id: 'syuhada', at: [85, -322] },
  { asset: '07-Al-Fath', id: 'fath', at: [-250, -192] },
  { asset: '08-Bir-Ali', id: 'birali', at: [-305, 280] },
  { asset: 'Salman-al-Farisi-konteks', id: 'salman', parent: 'fath', centre: [-252, -160] },
  { asset: 'Masjid-Khandaq-konteks', id: 'khandaq', parent: 'fath', centre: [-226, -105] },
  { asset: 'Bukit-Pemanah', id: 'pemanah', parent: 'syuhada', centre: [92, -224], terrain: true },
  { asset: 'Jabal-Uhud', id: 'uhud', parent: 'syuhada', real: true, backdrop: true },
  { asset: 'Jabal-Sila', id: 'sila', east: -440, centreZ: -150, backdrop: true },
  // Pintu barat (titik asal model) di timur kebun kurma, arah tenggara Nabawi; peta dibesarkan ke timur
  // hingga x +840 untuk saiz penuh (pemilik, 21 Dis 2026). Pek: 249 m dari Nabawi.
  { asset: '17-Jannatul-Baqi', id: 'baqi', at: [215, 26], quiet: true },
]

/** Modul wuduk dan tandas (14): satu di setiap masjid yang ada `facilitiesLocal` dalam manifest. */
const FACILITY = '14-Wuduk-WC'

/** Nod yang disembunyikan: lampu jalan moden (pemilik, 21 Dis 2026: pelita dan obor gaya lama sahaja). */
const HIDE = ['Lampu |']

/** Sel grid ketinggian bukit (m). */
const CELL = 1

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

/** GLB asal (tanpa mampatan): JSON dan pembaca bucu/indeks. */
function glb(path) {
  const f = readFileSync(path)
  const n = f.readUInt32LE(12)
  const g = JSON.parse(f.subarray(20, 20 + n).toString())
  const bin = 20 + n + 8
  const vec3 = (idx) => {
    const a = g.accessors[idx]
    const bv = g.bufferViews[a.bufferView]
    const off = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0)
    const stride = bv.byteStride ?? 12
    const out = []
    for (let i = 0; i < a.count; i++) out.push([f.readFloatLE(off + i * stride), f.readFloatLE(off + i * stride + 4), f.readFloatLE(off + i * stride + 8)])
    return out
  }
  const indices = (idx, count) => {
    if (idx === undefined) return Array.from({ length: count }, (_, i) => i)
    const a = g.accessors[idx]
    const bv = g.bufferViews[a.bufferView]
    const off = bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0)
    const size = { 5121: 1, 5123: 2, 5125: 4 }[a.componentType]
    const read = { 1: (o) => f.readUInt8(o), 2: (o) => f.readUInt16LE(o), 4: (o) => f.readUInt32LE(o) }[size]
    return Array.from({ length: a.count }, (_, i) => read(off + i * size))
  }
  return { g, vec3, indices }
}

/** Baca GLB asal secukupnya untuk mencari kandil: pusat setiap gugusan bucu. */
function chandeliers(path) {
  const { g, vec3 } = glb(path)
  const node = g.nodes.find((nd) => /\| Kandil/.test(nd.name ?? ''))
  if (!node) return []
  if (node.translation || node.rotation || node.scale) throw new Error('nod kandil berpindah; kemas kini skrip')
  const pts = g.meshes[node.mesh].primitives.flatMap((p) => vec3(p.attributes.POSITION))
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
  const { g } = glb(path)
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
  const { g } = glb(path)
  return g.nodes.filter((nd) => HIDE.some((h) => (nd.name ?? '').startsWith(h))).map((nd) => [r3(nd.translation?.[0] ?? 0), r3(nd.translation?.[2] ?? 0)])
}

/**
 * Bukit: ketinggian permukaan tertinggi di pusat setiap sel (setempat), dalam cm, -1 di luar bukit.
 * Disimpan sebagai base64 Int16 (little-endian).
 */
function heightGrid(path, foot) {
  const { g, vec3, indices } = glb(path)
  const x0 = Math.floor(foot[0])
  const z0 = Math.floor(foot[1])
  const nx = Math.ceil(foot[2]) - x0
  const nz = Math.ceil(foot[3]) - z0
  const h = new Float32Array(nx * nz).fill(-Infinity)
  for (const nd of g.nodes) {
    if (nd.mesh === undefined) continue
    if (nd.rotation || nd.scale) throw new Error('nod bukit berputar; kemas kini skrip')
    const t = nd.translation ?? [0, 0, 0]
    for (const p of g.meshes[nd.mesh].primitives) {
      const v = vec3(p.attributes.POSITION).map(([x, y, z]) => [x + t[0], y + t[1], z + t[2]])
      const idx = indices(p.indices, v.length)
      for (let k = 0; k < idx.length; k += 3) {
        const [a, b, c] = [v[idx[k]], v[idx[k + 1]], v[idx[k + 2]]]
        const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        if (Math.abs(det) < 1e-9) continue
        const i0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - x0 - CELL / 2))
        const i1 = Math.min(nx - 1, Math.ceil(Math.max(a[0], b[0], c[0]) - x0))
        const j0 = Math.max(0, Math.floor(Math.min(a[2], b[2], c[2]) - z0 - CELL / 2))
        const j1 = Math.min(nz - 1, Math.ceil(Math.max(a[2], b[2], c[2]) - z0))
        for (let j = j0; j <= j1; j++) {
          const pz = z0 + (j + 0.5) * CELL
          for (let i = i0; i <= i1; i++) {
            const px = x0 + (i + 0.5) * CELL
            const l1 = ((b[2] - c[2]) * (px - c[0]) + (c[0] - b[0]) * (pz - c[2])) / det
            const l2 = ((c[2] - a[2]) * (px - c[0]) + (a[0] - c[0]) * (pz - c[2])) / det
            const l3 = 1 - l1 - l2
            if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue
            const y = l1 * a[1] + l2 * b[1] + l3 * c[1]
            if (y > h[j * nx + i]) h[j * nx + i] = y
          }
        }
      }
    }
  }
  const cm = new Int16Array(nx * nz)
  for (let i = 0; i < cm.length; i++) cm[i] = h[i] === -Infinity ? -1 : Math.max(0, Math.round(h[i] * 100))
  return { x0, z0, nx, nz, cell: CELL, h: Buffer.from(cm.buffer).toString('base64') }
}

/** Satu tempat untuk tapak-v2.json. */
function entry(a, key, id, pos, yaw, extra = {}) {
  const posts = extra.posts ?? hiddenAt(join(PACK, a.visual))
  const kept = a.boxes.filter((b) => !(b.role === 'solid' && posts.some(([x, z]) => Math.hypot(b.center[0] - x, b.center[2] - z) < 0.3)))
  const site = {
    key,
    asset: a.id,
    id,
    pos: pos.map(r3),
    yaw,
    far: !!a.far,
    foot: footprint(join(PACK, a.visual)),
    hide: HIDE,
    // [peranan, cx, cy, cz, sx, sy, sz, yaw, rise, tag]: peranan 0 pepejal, 1 lantai, 2 cerun.
    boxes: kept.map((b) => [ROLE[b.role], ...b.center.map(r3), ...b.size.map(r3), r3(b.yaw), r3(b.rise ?? 0), b.tag ?? '']),
    doors: a.doors.map((d) => ({ node: d.node, clip: d.clip, seconds: d.seconds, hinge: d.hinge.map(r3), closedYaw: d.closedYaw, openDelta: d.openDeltaRad, center: d.center.map(r3), size: d.size.map(r3) })),
    markers: a.markers ?? {},
    // Laluan contoh pek (kaki pemain, setempat): ujian unit berjalan di atasnya seperti test-walk.mjs.
    walk: (a.walk ?? []).map((p) => p.map(r3)),
    lamps: chandeliers(join(PACK, a.visual)),
    posts,
    ...extra,
  }
  console.log(key.padEnd(12), a.id.padEnd(26), 'pos', site.pos.join(','), 'kotak', kept.length, 'dibuang', a.boxes.length - kept.length, 'tiang', posts.length, 'pintu', a.doors.length, 'kandil', site.lamps.length)
  return site
}

const sites = []
const at = {}
const done = new Set()
for (const place of PLACES) {
  const a = manifest.assets.find((x) => x.id === place.asset)
  if (!a) throw new Error(`tiada ${place.asset} dalam manifest`)
  optimize(join(PACK, a.visual), join(OUT, `${a.id}.glb`))
  if (a.far) copyFileSync(join(PACK, a.far), join(OUT, `${a.id}-jauh.glb`))
  if (a.far) optimize(join(OUT, `${a.id}-jauh.glb`), join(OUT, `${a.id}-jauh.glb`))
  done.add(a.id)
  const foot = footprint(join(PACK, a.visual))
  const mid = [(foot[0] + foot[2]) / 2, (foot[1] + foot[3]) / 2]
  let pos
  if (place.at) pos = [place.at[0], a.position[1], place.at[1]]
  else if (place.centre) {
    if (a.yaw) throw new Error(`${a.id}: konteks berputar; kemas kini skrip`)
    pos = [place.centre[0] - mid[0], a.position[1], place.centre[1] - mid[1]]
  } else if (place.real) {
    const p = at[place.parent]
    const real = manifest.assets.find((x) => x.id === PLACES.find((q) => q.id === place.parent).asset).position
    pos = [p[0] + a.position[0] - real[0], a.position[1], p[2] + a.position[2] - real[2]]
  } else pos = [place.east - foot[2], a.position[1], place.centreZ - mid[1]]
  at[place.id] = pos
  const extra = {}
  if (place.parent) extra.parent = place.parent
  if (place.backdrop) extra.backdrop = true
  if (place.terrain) extra.grid = heightGrid(join(PACK, a.visual), foot)
  // Baqi': sempadan setempat pek (tiada tunggangan di dalamnya) dan zon tenang.
  // Tiang lampu jalan dua tanglung di pintu barat berada dalam mesh pintu (bukan nod `Lampu |`): segi tiganya
  // dibuang ketika dimuat (`cut`, isipadu setempat) dan tiang pelita gaya lama berdiri di tempatnya (`posts`);
  // pada waktu malam hanya pelita itu menyala di Baqi'.
  if (place.quiet) {
    const lamps = a.boxes.filter((b) => b.tag === 'lamp')
    Object.assign(extra, {
      quiet: true,
      boundary: a.boundaryXZ.map((p) => p.map(r3)),
      posts: lamps.map((b) => [b.center[0], b.center[2]].map(r3)),
      cut: lamps.map((b) => [b.center[0] - 0.45, -0.05, b.center[2] - 1, b.center[0] + 0.45, 5, b.center[2] + 1].map(r3)),
    })
  }
  sites.push(entry(a, place.id, place.id, pos, a.yaw, extra))
}

// Wuduk dan tandas: offset cadangan pek dari setiap masjid (paras tanah), berputar bersama masjid.
const fac = manifest.assets.find((x) => x.id === FACILITY)
optimize(join(PACK, fac.visual), join(OUT, `${fac.id}.glb`))
done.add(fac.id)
for (const [asset, [lx, ly, lz]] of Object.entries(manifest.facilitiesLocal)) {
  const host = sites.find((s) => s.asset === asset)
  if (!host) throw new Error(`tiada masjid ${asset} untuk kemudahan`)
  const c = Math.cos(host.yaw)
  const s = Math.sin(host.yaw)
  const pos = [host.pos[0] + lx * c + lz * s, host.pos[1] + ly, host.pos[2] - lx * s + lz * c]
  sites.push(entry(fac, `${host.id}-wc`, host.id, pos, host.yaw, { shared: true }))
}

writeFileSync(DATA, JSON.stringify({ _nota: 'Dijana oleh tools/aset-v2/proses.mjs daripada manifest pek RAWI-Madinah-V2. Jangan sunting dengan tangan.', sites }, null, 0))
console.log('DATA', DATA)
console.log('tidak dipakai:', manifest.assets.filter((x) => !done.has(x.id)).map((x) => x.id).join(', '))
