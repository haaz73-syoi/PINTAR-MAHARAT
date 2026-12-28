/*
 * Melihat sekeliling dengan tetikus sahaja, dalam pelayar sebenar: node tools/uji/tetikus.cjs <port> [folder gambar]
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
  const dipegang = (p) => p.evaluate(() => document.pointerLockElement !== null)
  const p = await buka({})
  // 1. Sebelum apa-apa ditekan: geser sahaja sudah memusingkan pandangan.
  await p.mouse.move(500, 300)
  let a = await yaw(p)
  await p.mouse.move(620, 300, { steps: 6 })
  let c = await yaw(p)
  semak('geser tanpa klik memusingkan pandangan', c < a - 0.1, `${a.toFixed(2)} -> ${c.toFixed(2)}`)
  // 2. Satu kekunci: tetikus dipegang, geser terus berfungsi, tiada tepi skrin.
  await p.keyboard.press('KeyW')
  await p.waitForTimeout(1500)
  await p.keyboard.press('KeyW')
  await p.waitForTimeout(400)
  semak('selepas satu kekunci tetikus dipegang', await dipegang(p))
  // Playwright tidak memberi jarak semasa tetikus dipegang: peristiwanya dibuat di sini.
  const geser = (px) => p.evaluate((px) => {
    for (let i = 0; i < 10; i++) document.pointerLockElement?.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', movementX: px / 10, movementY: 0, bubbles: true }))
  }, px)
  a = await yaw(p)
  await geser(300)
  c = await yaw(p)
  semak('geser semasa dipegang', c < a - 0.1, `${a.toFixed(2)} -> ${c.toFixed(2)}`)
  // 3. Alt: penunjuk ada selama ia ditahan.
  await p.keyboard.down('Alt')
  await p.waitForTimeout(300)
  a = await yaw(p)
  await p.mouse.move(700, 400, { steps: 4 })
  c = await yaw(p)
  semak('Alt memberi penunjuk, pandangan diam', !(await dipegang(p)) && a === c)
  await p.keyboard.up('Alt')
  await p.waitForTimeout(500)
  semak('Alt dilepaskan: dipegang semula', await dipegang(p))
  // 4. Dialog: penunjuk kembali, butang boleh diklik, pandangan tidak berpusing.
  await p.evaluate(() => window.__rawiBab1.setState({ target: 'penjaga' }))
  await p.evaluate(() => window.__rawiBab1.getState().interact('penjaga'))
  await p.waitForSelector('.dlg')
  await p.waitForTimeout(400)
  a = await yaw(p)
  await p.mouse.move(300, 200, { steps: 4 })
  c = await yaw(p)
  semak('dialog terbuka: penunjuk ada, pandangan diam', !(await dipegang(p)) && a === c)
  if (OUT) await p.screenshot({ path: `${OUT}/dialog.png` })
  await p.click('.dlg__tutup')
  await p.waitForTimeout(500)
  semak('dialog ditutup dengan klik, dipegang semula', (await p.locator('.dlg').count()) === 0 && (await dipegang(p)))
  // 5. Peta besar.
  await p.keyboard.press('KeyM')
  await p.waitForSelector('.bigmap')
  await p.waitForTimeout(400)
  semak('peta terbuka: penunjuk ada', !(await dipegang(p)))
  await p.keyboard.press('KeyM')
  await p.waitForTimeout(600)
  semak('peta ditutup: dipegang semula', await dipegang(p))
  // 6. Pelayar melepaskannya sendiri (Esc): Tetapan terbuka, sekali sahaja.
  await p.evaluate(() => Document.prototype.exitPointerLock.call(document))
  await p.waitForSelector('.settings', { timeout: 15000 }).catch(() => {})
  semak('Esc membuka Tetapan', (await p.locator('.settings').count()) === 1 && !(await dipegang(p)))
  await p.keyboard.press('Escape')
  await p.waitForSelector('.settings', { state: 'detached', timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(1600)
  await p.keyboard.press('KeyW')
  await p.waitForFunction(() => document.pointerLockElement, null, { timeout: 15000 }).catch(() => {})
  semak('Tetapan ditutup: dipegang semula', await dipegang(p))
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
  semak('telefon: tetikus tidak pernah dipegang', !(await dipegang(t)))
  semak('telefon: tiada ralat', t.ralat.length === 0, t.ralat.join(' | '))
  await b.close()
  console.log(gagal.length ? `GAGAL ${gagal.length}` : 'SEMUA LULUS')
  process.exit(gagal.length ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
