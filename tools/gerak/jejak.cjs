// Gelincir tapak pemain dalam permainan sebenar: berapa cm titik kasut yang menampung berat beralih di atas tanah.
// NODE_PATH=$(npm root -g) node tools/gerak/jejak.cjs <port> [babak,babak] [&tanpa-pijak | &watak=idris]
// Binaan: VITE_USE_EMULATORS=1 npx vite build --outDir <folder>, hidang folder itu pada <port>. Masa dikawal (1/60 saat
// setiap bingkai) dan dunia tidak dilukis, jadi hasilnya sama di mana-mana komputer. Bandingkan dua binaan dengan babak sama.
const { chromium } = require('playwright')
const [, , port, pilih, tambah = ''] = process.argv
const SEMUA = ['jalan', 'lari', 'belok', 'belok-lari', 'dinding', 'dinding-lari', 'naik', 'naik-lari', 'turun', 'berhenti']
const babak = pilih ? pilih.split(',') : SEMUA
;(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await (await b.newContext({ viewport: { width: 480, height: 270 }, serviceWorkers: 'block' })).newPage()
  p.on('pageerror', (e) => console.log('RALAT', e.message.slice(0, 200)))
  await p.addInitScript(() => {
    localStorage['rawi-world-settings'] = '{"time":"day","quality":"low"}'
    const n = performance.now.bind(performance)
    let T = null
    performance.now = () => T ?? n()
    window.__masa = (d) => { T = (T ?? n()) + d }
  })
  await p.goto(`http://localhost:${port}/?fx=lite&buka=semua${tambah}#dunia`)
  await p.waitForFunction(() => window.__rawiPos && window.__rawiGunung?.().length === 2 && !document.querySelector('.world__loading'), null, { timeout: 90000 })
  await p.getByRole('button', { name: /Tidak perlu/ }).first().click({ timeout: 8000 }).catch(() => 0)
  const sedia = await p.evaluate(() => {
    const scene = window.__rawiScene
    const [px, pz] = window.__rawiPos()
    let kaki = null, siapa = null
    const V = scene.position.constructor
    scene.traverse((o) => {
      if (!o.isSkinnedMesh || !o.visible) return
      const names = o.skeleton.bones.map((q) => q.name)
      const L = names.findIndex((q) => /^foot\.?L$/.test(q)), R = names.findIndex((q) => /^foot\.?R$/.test(q))
      if (L < 0 || R < 0) return
      const w = new V().setFromMatrixPosition(o.skeleton.bones[L].matrixWorld)
      if (Math.hypot(w.x - px, w.z - pz) > 1.5) return
      const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ps = g.attributes.position
      const cari = (kuat) => [L, R].map((t) => {
        // Bone rest frame: the lowest points of the shoe, then the rearmost (heel) and foremost (toe) of those.
        const v = new V(), sini = []
        let low = Infinity
        // Asiah's hem hides her shoes, and shares their weight with it: take what the foot holds most of.
        for (let i = 0; i < ps.count; i++) {
          let k = 0
          for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === t) k += sw.getComponent(i, c)
          if (k < kuat) continue
          v.fromBufferAttribute(ps, i).applyMatrix4(o.bindMatrix)
          sini.push([i, v.x, v.y, v.z])
          low = Math.min(low, v.y)
        }
        const t2 = sini.filter((q) => q[2] < low + 0.012)
        if (!t2.length) return null
        t2.sort((a, c) => a[3] - c[3])
        return [t2[0][0], t2[t2.length - 1][0]]
      })
      let pilihan = cari(0.85)
      for (const k of [0.6, 0.4]) if (!pilihan[0] || !pilihan[1]) pilihan = cari(k)
      if (pilihan[0] && pilihan[1]) { kaki = pilihan; siapa = o }
    })
    if (!kaki) return null
    const akar = siapa
    // The body itself (turned and leaning): heights are measured along it, or a lean on a slope hides half of each step.
    let tubuh = siapa
    while (tubuh.parent && tubuh.rotation.order !== 'YXZ') tubuh = tubuh.parent
    const balik = siapa.matrixWorld.clone()
    window.__kaki = () => {
      const [x, z, y] = window.__rawiPos()
      const out = [], tinggi = []
      balik.copy(tubuh.matrixWorld).invert()
      akar.skeleton.bones[0].parent?.updateWorldMatrix(true, true)
      akar.updateWorldMatrix(true, false)
      akar.skeleton.update()
      for (const f of kaki) for (const i of f) {
        const v = new V()
        akar.getVertexPosition(i, v)
        v.applyMatrix4(akar.matrixWorld)
        out.push([v.x, v.y, v.z])
        tinggi.push(v.applyMatrix4(balik).y)
      }
      return { x, z, y, t: out, h: tinggi }
    }
    return { mesh: siapa.name, segi: (siapa.geometry.index?.count ?? 0) / 3, tinggi: +siapa.getWorldScale(new V()).y.toFixed(2), kaki }
  })
  if (!sedia) { console.log('GAGAL: kasut pemain tidak dijumpai (jubah Asiah menutup kaki, modelnya tiada kasut)'); process.exit(1) }
  // No drawing: only the movement is measured.
  await p.evaluate(() => { window.__rawiCam.layers.disableAll() })
  // Slopes and a straight wall, found on the ground itself.
  const tempat = await p.evaluate(() => {
    const f = window.__rawiSolid.floor, push = window.__rawiSolid.push
    // A hillside (Bukit Pemanah or Uhud): 10 m climbing steadily.
    let cerun = null
    for (let z = -190; z >= -900 && !cerun; z -= 4) for (let x = -300; x <= 460 && !cerun; x += 4) for (let k = 0; k < 8 && !cerun; k++) {
      const a = (k * Math.PI) / 4, dx = Math.sin(a), dz = Math.cos(a), naik = f(x + dx * 10, z + dz * 10) - f(x, z)
      if (naik < 2 || naik > 5.5) continue
      let ok = true
      for (let s = 0; s <= 10 && ok; s++) {
        const g = f(x + dx * (s + 0.5), z + dz * (s + 0.5)) - f(x + dx * (s - 0.5), z + dz * (s - 0.5))
        if (g < 0.08 || g > 0.75 || push(x + dx * s, z + dz * s, 0, 0.6) > 0) ok = false
      }
      if (ok) cerun = { x, z, a, naik: +naik.toFixed(1) }
    }
    // A wall running north-south at least 14 m, free ground on its east side.
    let dinding = null
    for (let z = -60; z <= 150 && !dinding; z += 4) for (let x = -70; x <= 70 && !dinding; x += 0.5) {
      let ok = true
      for (let s = 0; s <= 14 && ok; s += 0.5) if (!(push(x, z + s, 0, 0.3) > 0.02 && push(x + 0.5, z + s, 0, 0.3) === 0 && push(x + 2, z + s, 0, 0.3) === 0)) ok = false
      if (ok) dinding = { x: x + 0.6, z }
    }
    return { cerun, dinding }
  })
  console.log('tempat', JSON.stringify(tempat), 'model', sedia.mesh, sedia.segi, 'segi, skala', sedia.tinggi)
  const jalan = async (n, dt = 1000 / 60) => p.evaluate(async ([n, dt]) => {
    const out = []
    for (let i = 0; i < n; i++) {
      window.__masa(dt)
      await new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(q)))
      out.push(window.__kaki())
    }
    return out
  }, [n, dt])
  const kira = (r) => {
    // Height of each point over the body's own feet level; the ground contact is near the lowest it ever gets.
    const h = r.map((q) => q.h)
    const min = [0, 1, 2, 3].map((k) => Math.min(...h.map((q) => q[k])))
    const tapak = []
    for (const kk of [[0, 1], [2, 3]]) {
      let kini = null
      for (let i = 1; i < r.length; i++) {
        const k = h[i][kk[0]] - min[kk[0]] <= h[i][kk[1]] - min[kk[1]] ? kk[0] : kk[1]
        const kena = h[i][k] - min[k] < 0.018 && h[i - 1][k] - min[k] < 0.018
        if (kena) {
          kini ??= []
          kini.push([r[i].t[k][0] - r[i - 1].t[k][0], r[i].t[k][2] - r[i - 1].t[k][2]])
        }
        if (kini && (!kena || i === r.length - 1)) {
          // Without the moments of landing and lifting, when the sole passes just over the ground.
          const buang = Math.min(6, Math.floor(kini.length * 0.2))
          const isi = kini.slice(buang, kini.length - buang)
          let [x, z, jauh] = [0, 0, 0]
          for (const [dx, dz] of isi) { x += dx; z += dz; jauh = Math.max(jauh, Math.hypot(x, z)) }
          if (kini.length >= 6) tapak.push(jauh * 100)
          if (process.env.RINCI && kini.length >= 6 && jauh > 0.05) console.log(`  bingkai ${i - kini.length}-${i} titik ${k} gelincir ${(jauh * 100).toFixed(1)} cm, tinggi ${kini.map((_, q) => ((h[i - kini.length + q][kk[0]] - min[kk[0]]) * 100).toFixed(1) + '/' + ((h[i - kini.length + q][kk[1]] - min[kk[1]]) * 100).toFixed(1)).filter((_, q) => q % 4 === 0).join(' ')}`)
          kini = null
        }
      }
    }
    tapak.sort((a, c) => a - c)
    let badan = 0, sentak = 0
    for (let i = 1; i < r.length; i++) badan += Math.hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z)
    for (let i = 2; i < r.length; i++) for (let k = 0; k < 4; k++) {
      const d = (j) => [0, 1, 2].map((c) => r[j].t[k][c] - (c === 1 ? r[j].y : c ? r[j].z : r[j].x))
      const a = d(i), m = d(i - 1), c = d(i - 2)
      sentak = Math.max(sentak, Math.hypot(...a.map((v, q) => v - 2 * m[q] + c[q])) * 100)
    }
    const pada = (f) => (tapak.length ? tapak[Math.min(tapak.length - 1, Math.floor(tapak.length * f))].toFixed(1) : '-')
    return `badan ${badan.toFixed(1).padStart(5)} m | tapak ${String(tapak.length).padStart(3)} | gelincir median ${pada(0.5).padStart(5)} cm, p90 ${pada(0.9).padStart(5)} cm, terburuk ${(tapak.at(-1) ?? 0).toFixed(1).padStart(5)} cm | sentakan ${sentak.toFixed(1)} cm`
  }
  const K = p.keyboard
  const ke = (x, z, a) => p.evaluate(([x, z, a]) => window.__rawiTeleport(x, z, a + Math.PI, 0.3, a, 0), [x, z, a])
  const lepas = async () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) await K.up(k) }
  for (const n of babak) {
    await lepas()
    const lari = n.endsWith('lari')
    const c = tempat.cerun, d = tempat.dinding
    if (/naik|turun/.test(n) && !c) { console.log(n.padEnd(13), 'tiada cerun'); continue }
    if (/dinding/.test(n) && !d) { console.log(n.padEnd(13), 'tiada dinding'); continue }
    if (/naik/.test(n)) await ke(c.x, c.z, c.a)
    else if (n === 'turun') await ke(c.x + Math.sin(c.a) * 9.5, c.z + Math.cos(c.a) * 9.5, c.a + Math.PI)
    // Facing 40 degrees into the wall (towards -x), walking along it to +z.
    else if (/dinding/.test(n)) await ke(d.x, d.z, -0.7)
    else await ke(0, 150, Math.PI)
    await jalan(20)
    if (lari) await K.down('ShiftLeft')
    await K.down('KeyW')
    await jalan(/naik|turun/.test(n) ? 20 : lari ? 45 : 40)
    let r
    if (/belok/.test(n)) {
      r = await jalan(20)
      await K.down('KeyD'); r.push(...(await jalan(45)))
      await K.up('KeyW'); r.push(...(await jalan(45)))
      await K.up('KeyD'); await K.down('KeyA'); r.push(...(await jalan(60)))
      await K.up('KeyA')
    } else if (n === 'berhenti') {
      r = []
      for (let i = 0; i < 4; i++) { await K.up('KeyW'); r.push(...(await jalan(30))); await K.down('KeyW'); r.push(...(await jalan(40 + i * 7))) }
    } else r = await jalan(/naik|turun/.test(n) ? (lari ? 70 : 200) : lari ? 100 : 240)
    console.log(n.padEnd(13), kira(r))
  }
  await b.close()
})().catch((e) => { console.log('GAGAL', e.message.slice(0, 400)); process.exit(1) })
