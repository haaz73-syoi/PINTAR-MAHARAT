// Imbas dunia Madinah (atau KOTA=kufah|makkah|basrah|damsyik|fustat|baghdad): setiap permukaan yang dilukis setinggi badan dibandingkan dengan peta perlanggaran.
// Senaraikan apa yang boleh ditembusi. Guna binaan ujian (VITE_USE_EMULATORS=1):
//   node tools/uji/imbas-pepejal.cjs http://127.0.0.1:4176 [keluar.json]
// RENDAH=1: hanya aras lutut (tilam duduk, bangku rendah), yang terlepas daripada potongan setinggi badan.
const { chromium } = require('playwright')
const [url = 'http://127.0.0.1:4176', out] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage({ viewport: { width: 200, height: 120 } })
  const kota = process.env.KOTA
  await p.goto(kota ? `${url}/?fx=lite&buka=semua#kota=${kota}` : `${url}/?fx=lite#dunia`)
  await p.waitForFunction((kota) => window.__rawiHerd?.[0].view && (kota || window.__rawiGunung?.().length === 2) && !document.querySelector('.world__loading'), kota, { timeout: 90000 })
  await p.evaluate(() => window.__rawiWorld.getState().setQuality('low'))
  await p.waitForTimeout(3000)
  const res = await p.evaluate(([X0, X1, rendah]) => {
    const SLICES = rendah ? [0.2] : [0.5, 0.95, 1.4], LO = rendah ? 0.15 : 0.4, HI = 1.5, STEP = 0.12, NEAR = 0.15
    const { push, floor } = window.__rawiSolid
    let scene = window.__rawiHerd[0].view.root
    const herd = new Set(window.__rawiHerd.map((a) => a.view.root))
    while (scene.parent) scene = scene.parent
    scene.updateMatrixWorld(true)
    const M4 = scene.matrixWorld.constructor
    const bad = new Map(), seen = new Set()
    let tris = 0, pts = 0
    const titik = []
    const nameOf = (o) => { const n = []; for (let q = o; q && n.length < 4; q = q.parent) if (q.name) n.push(q.name); const t = `${n.reverse().join('/') || o.type}|${[].concat(o.material)[0]?.name || ''}`; if (n.length) return t; const v = o.geometry.boundingBox.max.clone().sub(o.geometry.boundingBox.min); return `${t} [${v.x.toFixed(1)}x${v.y.toFixed(1)}x${v.z.toFixed(1)}${o.isInstancedMesh ? ' x' + o.count : ''} ${[].concat(o.material)[0]?.color?.getHexString?.() || ''} bucu${o.geometry.attributes.position.count} @${o.matrixWorld.elements.slice(12, 15).map((q) => q.toFixed(0))}]` }
    const test = (x, z, y, who) => {
      const key = `${Math.round(x / STEP)},${Math.round(z / STEP)}`
      if (seen.has(key)) return
      seen.add(key); pts++
      if (push(x, z, 0, 0.3) >= NEAR || push(x, z, 0, 0.15) > 0.03) return
      // Muka tangga dan tepi lantai tinggi: itu lantai (lihat v2Ledge), bukan dinding.
      for (const [a, b] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) if (floor(x + a, z + b) >= y - 0.12) return
      const cell = `${Math.floor(x / 2) * 2},${Math.floor(z / 2) * 2}`
      if (!bad.has(who)) bad.set(who, new Map())
      const m = bad.get(who); m.set(cell, (m.get(cell) || 0) + 1)
      if (!/^Mesh\|/.test(who) || /Mesh\|(agave|cactus)/.test(who)) titik.push([+x.toFixed(2), +z.toFixed(2), +(y - floor(x, z)).toFixed(2), who])
    }
    const tri = (a, b, c, who) => {
      const y0 = Math.min(a[1], b[1], c[1]), y1 = Math.max(a[1], b[1], c[1])
      if (y1 < LO - 0.1 || y0 > 6) return
      const mx = (a[0] + b[0] + c[0]) / 3; if (mx < X0 || mx >= X1) return
      tris++
      // Potongan mendatar pada tiga ketinggian badan: setiap segi tiga menjadi garis pada pelan.
      const f = floor(mx, (a[2] + b[2] + c[2]) / 3)
      for (const h of SLICES) {
        const y = f + h
        if (y < y0 || y > y1) continue
        const q = []
        for (const [s, t] of [[a, b], [b, c], [c, a]]) if ((s[1] < y) !== (t[1] < y)) { const k = (y - s[1]) / (t[1] - s[1]); q.push([s[0] + (t[0] - s[0]) * k, s[2] + (t[2] - s[2]) * k]) }
        if (q.length < 2) continue
        const n = Math.min(800, Math.ceil(Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) / STEP))
        for (let i = 0; i <= n; i++) { const k = n ? i / n : 0; test(q[0][0] + (q[1][0] - q[0][0]) * k, q[0][1] + (q[1][1] - q[0][1]) * k, y, who) }
      }
    }
    const skipped = {}
    const walk = (o) => {
      if (herd.has(o) || o.name === 'orang-ramai') return
      if (o.isMesh && o.geometry?.attributes.position && !o.isSkinnedMesh) {
        const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox()
        const who = nameOf(o), P = g.attributes.position, I = g.index, n = I ? I.count : P.count
        const inst = o.isInstancedMesh ? o.count : 1, im = new M4(), m = new M4()
        const size = g.boundingBox.max.clone().sub(g.boundingBox.min).length()
        if (size > 5000 || /LOD-/.test(who)) { skipped[who] = 1 } else
        for (let k = 0; k < inst; k++) {
          if (o.isInstancedMesh) { o.getMatrixAt(k, im); m.multiplyMatrices(o.matrixWorld, im) } else m.copy(o.matrixWorld)
          const bb = g.boundingBox.clone().applyMatrix4(m)
          if (bb.max.y < LO || bb.min.y > 6 || bb.max.x < X0 || bb.min.x > X1) continue
          const e = m.elements, W = new Float32Array(P.count * 3)
          for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); W[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; W[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; W[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14] }
          const at = (i) => { const q = (I ? I.getX(i) : i) * 3; return [W[q], W[q + 1], W[q + 2]] }
          for (let i = 0; i + 2 < n; i += 3) tri(at(i), at(i + 1), at(i + 2), who)
        }
      }
      for (const c of o.children) walk(c)
    }
    const t0 = Date.now(); walk(scene)
    const list = [...bad].map(([who, m]) => ({ who, n: [...m.values()].reduce((a, c) => a + c, 0), petak: m.size, contoh: [...m].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, k]) => `${c}:${k}`), semua: [...m] })).sort((a, b) => b.n - a.n)
    return { titik, tris, pts, saat: (Date.now() - t0) / 1000, list, skipped: Object.keys(skipped).filter((k) => !/LOD-/.test(k)) }
  }, [...(process.env.JALUR || '-9999,9999').split(',').map(Number), process.env.RENDAH === '1'])
  if (out) require('fs').writeFileSync(out, JSON.stringify(res))
  console.log(`${res.tris} segi tiga, ${res.pts} titik, ${res.saat} s; langkau: ${res.skipped.join('; ')}`)
  for (const r of res.list.slice(0, 70)) console.log(r.n, r.petak, r.who, r.contoh.join(' '))
  await b.close()
})().catch((e) => { console.error('FAIL', e.message.slice(0, 400)); process.exit(1) })
