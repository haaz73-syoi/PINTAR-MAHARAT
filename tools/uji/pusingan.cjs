// Pusingan fungsi: rumah, kasut di Masjid Nabawi, naik dan turun kuda, dengan binaan ujian (VITE_USE_EMULATORS=1).
//   node tools/uji/pusingan.cjs <port> <folder gambar> [rumah,kasut,kuda] [&watak=idris]
// Dunia disorok semasa bergerak supaya mesin tanpa kad grafik pun cukup laju; ditunjuk semula hanya untuk gambar.
const { chromium } = require('playwright')
const [, , port, folder, senarai = 'rumah,kasut,kuda', tambah = ''] = process.argv
const buat = new Set(senarai.split(','))
let gagal = 0
const kata = (ok, apa, bukti = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', apa, bukti) }
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage({ viewport: { width: 640, height: 360 } })
  const ralat = []
  p.on('pageerror', (e) => ralat.push(String(e).slice(0, 200)))
  p.on('console', (m) => m.type() === 'error' && !/emulator|ERR_|Failed to load resource/i.test(m.text()) && ralat.push(m.text().slice(0, 200)))
  await p.addInitScript(() => { localStorage['rawi-solat'] = '{"wanted":false}'; localStorage['rawi-world-settings'] = '{"time":"day","quality":"low"}' })
  await p.goto(`http://localhost:${port}/?fx=lite&buka=semua${tambah}#dunia`)
  await p.waitForFunction(() => window.__rawiHerd && window.__rawiDoors && window.__rawiScene && !document.querySelector('.world__loading'), null, { timeout: 80000 })
  const nampak = (v) => p.evaluate((v) => { window.__rawiScene.visible = v }, v)
  const pos = () => p.evaluate(() => window.__rawiPos())
  const ke = (...a) => p.evaluate((a) => window.__rawiTeleport(...a), a)
  const gambar = async (nama) => { await nampak(true); await p.waitForTimeout(1200); await p.screenshot({ path: `${folder}/${nama}.png` }); await nampak(false) }
  const tekan = async (k, ms) => { await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k) }
  await nampak(false)

  if (buat.has('rumah')) {
    const d = await p.evaluate(() => { const a = window.__rawiDoors().map((d, i) => ({ ...d, i })).filter((d) => !d.gate && !d.level && !d.dynamic && Math.hypot(d.x, d.z) > 60 && Math.hypot(d.x, d.z) < 220); return a[Math.floor(a.length / 2)] })
    const x = d.x + d.ox * 1.5, z = d.z + d.oz * 1.5, yaw = Math.atan2(x - d.x, z - d.z)
    let masuk = false
    for (const s of [1, -1]) {
      const X = d.x + d.ox * 1.5 * s, Z = d.z + d.oz * 1.5 * s, Y = Math.atan2(X - d.x, Z - d.z)
      await ke(X, Z, Y, 0.2, Y + Math.PI); await p.waitForTimeout(500)
      if (await p.evaluate((i) => window.__rawiDoors()[i].t < 0.5, d.i)) await p.keyboard.press('e')
      await p.waitForFunction((i) => window.__rawiDoors()[i].t > 0.9, d.i, { timeout: 9000 }).catch(() => 0)
      await p.keyboard.down('w')
      const lalu = await p.waitForFunction(([x, z, ox, oz, s]) => { const q = window.__rawiPos(); return ((q[0] - x) * ox + (q[1] - z) * oz) * s < -0.6 }, [d.x, d.z, d.ox, d.oz, s], { timeout: 12000 }).then(() => true, () => false)
      await p.keyboard.up('w')
      masuk = lalu
      kata(lalu, `pintu rumah ${d.style ?? ''} dari sisi ${s}`)
      if (s === 1) await gambar('rumah-1'); else await gambar('rumah-2')
    }
  }

  if (buat.has('kasut')) {
    const r = await p.evaluate(() => window.__rawiShoes.RACKS[0])
    const dx = Math.sin(r.rotY), dz = Math.cos(r.rotY)
    for (const s of [1, -1]) {
      await ke(r.x + dx * 0.95 * s, r.z + dz * 0.95 * s, Math.atan2(dx * s, dz * s), 0.25, Math.atan2(dx * s, dz * s) + Math.PI); await p.waitForTimeout(700)
      if (await p.evaluate(() => window.__rawiShoes.useShoes.getState().prompt)) break
    }
    await p.keyboard.press('e')
    const simpan = await p.waitForFunction(() => window.__rawiShoes.useShoes.getState().storedIn !== null && !window.__rawiShoes.change.rack, null, { timeout: 15000 }).then(() => true, () => false)
    kata(simpan, 'kasut disimpan di rak', JSON.stringify(await p.evaluate(() => window.__rawiShoes.useShoes.getState().storedIn)))
    await tekan('s', 1800)
    await gambar('kasut-tanpa')
    const a = await pos(); await tekan('w', 1500); const c = await pos()
    kata(Math.hypot(c[0] - a[0], c[1] - a[1]) > 0.3, 'berjalan tanpa kasut', `${Math.hypot(c[0] - a[0], c[1] - a[1]).toFixed(1)} m`)
    await ke(r.x + dx * 0.95, r.z + dz * 0.95, Math.atan2(dx, dz), 0.25, Math.atan2(dx, dz) + Math.PI); await p.waitForTimeout(700)
    await p.keyboard.press('e')
    kata(await p.waitForFunction(() => window.__rawiShoes.useShoes.getState().storedIn === null && !window.__rawiShoes.change.rack, null, { timeout: 15000 }).then(() => true, () => false), 'kasut dipakai semula')
  }

  if (buat.has('kuda')) {
    for (const jenis of ['kuda', 'unta']) {
      const a = await p.evaluate((jenis) => { const h = window.__rawiHerd.find((h) => (jenis === 'unta' ? /unta|camel/i : /kuda|horse|barq/i).test(h.id + h.kind) && !h.busy); if (!h) return null; h.tiedTo = null; h.busy = false; h.kneel = 0; h.pos.set(-60, 0, 180); h.home.copy(h.pos); h.heading = Math.PI; h.wander.mode = 'rest'; h.wander.timer = 999; return h.id }, jenis)
      if (!a) { kata(false, 'tiada ' + jenis); continue }
      await ke(-58.4, 180, 0.7, 0.1); await p.waitForTimeout(700)
      await p.keyboard.press('e')
      const naik = await p.waitForFunction(() => window.__rawiRide().phase === 'riding', null, { timeout: 25000 }).then(() => true, () => false)
      kata(naik, `naik ${a}`)
      if (!naik) continue
      const x = await pos(); await p.keyboard.down('Shift'); await tekan('w', 3000); await p.keyboard.up('Shift'); const y = await pos()
      kata(Math.hypot(y[0] - x[0], y[1] - x[1]) > 1, `menunggang ${a}`, `${Math.hypot(y[0] - x[0], y[1] - x[1]).toFixed(1)} m`)
      await gambar(`tunggang-${jenis}`)
      await p.waitForFunction(() => window.__rawiPos()[4] < 0.1, null, { timeout: 8000 }).catch(() => 0)
      await p.keyboard.press('e')
      kata(await p.waitForFunction(() => window.__rawiRide().phase === 'none', null, { timeout: 25000 }).then(() => true, () => false), `turun dari ${a}`)
      const k = await pos(); await tekan('w', 1500); const l = await pos()
      kata(Math.hypot(k[0] - l[0], k[1] - l[1]) > 0.2, 'berjalan selepas turun'); await gambar(`turun-${jenis}`)
    }
  }
  kata(ralat.length === 0, 'tiada ralat konsol', ralat.slice(0, 3).join(' | '))
  await b.close()
  console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS')
  process.exit(gagal ? 1 : 0)
})().catch((e) => { console.log('GAGAL', e.message.slice(0, 300)); process.exit(1) })
