/*
 * Semua misi Madinah siap, kemudian petak 3 (gulungan) ditekan di telefon: mesti ada panel yang berisi dan butang tutup.
 * (Dahulu panel itu kosong: kayu gerak hilang dan pemain tersekat.)
 * node tools/uji/petunjuk-tamat.cjs <port> [gambar.png]. Perlu binaan ujian (VITE_USE_EMULATORS=1) yang dihidangkan pada port itu.
 */
const { chromium } = require('playwright')
const [, , PORT, PNG] = process.argv
const gagal = []
const semak = (nama, ok, isi = '') => {
  console.log(ok ? 'LULUS' : 'GAGAL', nama, isi)
  if (!ok) gagal.push(nama)
}
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage()
  await p.addInitScript(() => {
    localStorage.setItem('rawi.language', 'ms')
    localStorage.setItem('rawi-solat', '{"wanted":false}')
    localStorage.setItem('rawi-world-settings', '{"time":"day","quality":"low"}')
  })
  await p.goto(`http://127.0.0.1:${PORT}/?fx=lite&buka=semua#dunia`)
  await p.waitForFunction(() => !document.querySelector('.world__loading') && window.__rawiPos && window.__rawiKandungan?.getState().misi['MD-1'], null, { timeout: 90000 })
  await p.evaluate(() => {
    document.querySelectorAll('dialog[open]').forEach((d) => d.close())
    window.__rawiBab1.getState().start(null, 'hamzah')
  })
  await p.waitForTimeout(1500)
  await p.evaluate(() => {
    const siap = ['MD-1', 'MD-2', 'MD-3']
    const langkah = siap.flatMap((id) => ['a', 'b', 'bantu', 'ajar', '1', '2'].map((l) => `${id}.${l}`))
    window.__rawiMisi.setState((s) => ({ status: 'local', kad: 'misi', state: { ...s.state, done: siap, steps: langkah } }))
  })
  await p.waitForTimeout(1200)
  await p.locator('.slot').nth(2).tap()
  const ada = await p.waitForSelector('.mh__helai', { timeout: 15000 }).then(() => true, () => false)
  semak('petak 3 membuka panel yang berisi', ada, ada ? (await p.locator('.mh__helai').innerText()).replace(/\n+/g, ' | ') : '(kosong)')
  if (PNG) await p.screenshot({ path: PNG })
  if (ada) await p.locator('.mh__helai .world__chip').tap()
  await p.waitForTimeout(500)
  semak('panel boleh ditutup dan HUD kembali', await p.evaluate(() => window.__rawiMisi.getState().panel === null && getComputedStyle(document.querySelector('.slot')).visibility === 'visible'))
  await b.close()
  process.exit(gagal.length ? 1 : 0)
})().catch((e) => {
  console.log('GAGAL', e.message.slice(0, 400))
  process.exit(1)
})
