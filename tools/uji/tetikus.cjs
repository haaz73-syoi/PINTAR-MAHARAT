/*
 * Melihat sekeliling dengan tetikus sahaja, penunjuk sentiasa nampak, dan Esc, dalam pelayar sebenar: node tools/uji/tetikus.cjs <port> [folder gambar]
 * Perlu binaan ujian (VITE_USE_EMULATORS=1) yang dihidangkan pada port itu.
 */
const { chromium } = require('playwright')
const [, , PORT, OUT] = process.argv
const gagal = []
const semak = (nama, ok, isi = '') => {
  console.log(ok ? 'LULUS' : 'GAGAL', nama, isi)
  if (!ok) gagal.push(nama)
}
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const buka = async (opsyen) => {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block', ...opsyen })).newPage()
    p.ralat = []
    p.on('pageerror', (e) => p.ralat.push(e.message.slice(0, 300)))
    await p.addInitScript(() => {
      localStorage.setItem('rawi-world-settings', '{"time":"day","quality":"low"}')
      localStorage.setItem('rawi.language', 'ms')
      localStorage.setItem('rawi-solat', '{"wanted":false}')
    })
    await p.goto(`http://localhost:${PORT}/?fx=lite&buka=semua#dunia`)
    await p.waitForFunction(() => !document.querySelector('.world__loading') && window.__rawiPos && window.__rawiPenduduk, null, { timeout: 120000 })
    await p.evaluate(() => {
      window.__rawiBab1.getState().start(null, 'hamzah')
      const gl = window.__rawiGl()
      if (!location.search.includes('lukis')) gl.render = () => {}
    })
    await p.waitForTimeout(600)
    return p
  }
  const yaw = (p) => p.evaluate(() => window.__rawiInput().yaw)
  /** Penunjuk mesti sentiasa ada: tidak dipegang pelayar dan tidak disembunyikan. */
  const nampak = (p) => p.evaluate(() => document.pointerLockElement === null && ![...document.querySelectorAll('.world, .world__canvas, .world canvas')].some((e) => getComputedStyle(e).cursor === 'none'))
  const tetapan = (p) => p.locator('.settings').count()
  const p = await buka({})
  // 1. Geser tanpa klik: ke kanan, ke kiri, ke atas.
  await p.mouse.move(500, 300)
  let a = await yaw(p)
  await p.mouse.move(620, 300, { steps: 6 })
  let c = await yaw(p)
  semak('geser ke kanan memusingkan pandangan', Math.abs(a - c - 120 * 0.0026) < 0.01, `${a.toFixed(2)} -> ${c.toFixed(2)}`)
  await p.mouse.move(500, 300, { steps: 6 })
  semak('geser balik mengembalikan pandangan', Math.abs((await yaw(p)) - a) < 0.01)
  semak('penunjuk nampak', await nampak(p))
  // 2. Selepas menekan kekunci dan klik, penunjuk masih ada dan geser masih berfungsi.
  await p.keyboard.press('KeyW')
  await p.mouse.click(500, 300)
  await p.waitForTimeout(400)
  a = await yaw(p)
  await p.mouse.move(400, 300, { steps: 6 })
  c = await yaw(p)
  semak('selepas kekunci dan klik: geser berfungsi, penunjuk nampak', c > a + 0.1 && (await nampak(p)), `${a.toFixed(2)} -> ${c.toFixed(2)}`)
  // 3. Di tengah skrin pandangan diam; di tepi ia terus berpusing; kembali ke tengah ia berhenti.
  const lama = async () => {
    const q = await yaw(p)
    await p.waitForTimeout(1200)
    return (await yaw(p)) - q
  }
  semak('tetikus berhenti: pandangan diam', (await lama()) === 0)
  await p.mouse.move(1279, 330, { steps: 8 })
  let d = await lama()
  semak('di tepi kanan pandangan terus berpusing', d < -0.05, d.toFixed(2))
  await p.mouse.move(0, 330, { steps: 8 })
  d = await lama()
  semak('di tepi kiri pandangan terus berpusing', d > 0.05, d.toFixed(2))
  await p.mouse.move(640, 330, { steps: 8 })
  semak('kembali ke tengah: berhenti', (await lama()) === 0)
  // 4. Butang HUD boleh terus diklik, tanpa menahan apa-apa kekunci.
  const gear = p.locator('.world__hud button').filter({ has: p.locator('svg, img') })
  semak('ada butang HUD', (await gear.count()) > 0)
  // 5. Dialog: penunjuk ada, pandangan tidak berpusing, butang boleh diklik.
  await p.evaluate(() => window.__rawiBab1.getState().interact('penjaga'))
  await p.waitForSelector('.dlg')
  a = await yaw(p)
  await p.mouse.move(300, 200, { steps: 4 })
  semak('dialog terbuka: pandangan diam, penunjuk nampak', a === (await yaw(p)) && (await nampak(p)))
  if (OUT) await p.screenshot({ path: `${OUT}/dialog.png` })
  await p.click('.dlg__tutup')
  await p.waitForSelector('.dlg', { state: 'detached' })
  // 6. Esc: buka, tutup, buka, tutup. Selepas setiap kali tutup, tunggu: ia tidak boleh terbuka semula sendiri.
  for (let i = 1; i <= 3; i++) {
    await p.keyboard.press('Escape')
    await p.waitForSelector('.settings', { timeout: 15000 }).catch(() => {})
    const buka = await tetapan(p)
    await p.waitForTimeout(500)
    await p.keyboard.press('Escape')
    await p.waitForSelector('.settings', { state: 'detached', timeout: 15000 }).catch(() => {})
    await p.waitForTimeout(1200)
    semak(`Esc membuka dan menutup Tetapan, kali ${i}`, buka === 1 && (await tetapan(p)) === 0 && (await nampak(p)))
  }
  await p.keyboard.down('Escape')
  for (let i = 0; i < 6; i++) await p.keyboard.down('Escape')
  await p.waitForSelector('.settings', { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(800)
  semak('Esc ditahan: Tetapan terbuka sekali dan kekal', (await tetapan(p)) === 1)
  await p.keyboard.up('Escape')
  await p.keyboard.press('Escape')
  await p.waitForSelector('.settings', { state: 'detached', timeout: 15000 }).catch(() => {})
  await p.mouse.move(600, 300)
  a = await yaw(p)
  await p.mouse.move(700, 300, { steps: 5 })
  c = await yaw(p)
  semak('selepas Tetapan ditutup: terus boleh geser', (await tetapan(p)) === 0 && c < a - 0.1, `${a.toFixed(2)} -> ${c.toFixed(2)}`)
  semak('tiada ralat', p.ralat.length === 0, p.ralat.join(' | '))
  await p.context().close()
  // 7. Telefon: tiada apa-apa berubah.
  const t = await buka({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
  const cdp = await t.context().newCDPSession(t)
  const jari = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] })
  a = await yaw(t)
  await jari('touchStart', 420, 150)
  for (let i = 1; i <= 6; i++) await jari('touchMove', 420 + i * 12, 150)
  await jari('touchEnd')
  c = await yaw(t)
  semak('telefon: seret jari seperti dahulu', Math.abs(a - c - 72 * 0.0055) < 0.08, `${(a - c).toFixed(3)}`)
  await t.waitForTimeout(300)
  semak('telefon: tetikus tidak pernah dipegang', await nampak(t))
  semak('telefon: tiada ralat', t.ralat.length === 0, t.ralat.join(' | '))
  await b.close()
  console.log(gagal.length ? `GAGAL ${gagal.length}` : 'SEMUA LULUS')
  process.exit(gagal.length ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
