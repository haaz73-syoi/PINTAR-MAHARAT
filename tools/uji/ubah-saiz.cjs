/*
 * Tetingkap berubah saiz semasa panel penuh terbuka: dunia di belakangnya mesti masih kelihatan.
 * (Dahulu kanvas terpadam dan tinggal biru gelap, kerana dunia tidak dilukis di belakang panel.)
 * node tools/uji/ubah-saiz.cjs <port> [folder gambar]. Perlu binaan ujian (VITE_USE_EMULATORS=1) pada port itu.
 */
const { chromium } = require('playwright')
const [, , PORT, OUT] = process.argv
const gagal = []
const semak = (nama, ok, isi = '') => {
  console.log(ok ? 'LULUS' : 'GAGAL', nama, isi)
  if (!ok) gagal.push(nama)
}
;(async () => {
  if (OUT) require('fs').mkdirSync(OUT, { recursive: true })
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' })).newPage()
  await p.addInitScript(() => {
    localStorage.setItem('rawi.language', 'ms')
    localStorage.setItem('rawi-solat', '{"wanted":false}')
    localStorage.setItem('rawi-world-settings', '{"time":"day","quality":"low"}')
  })
  await p.goto(`http://127.0.0.1:${PORT}/?fx=lite&buka=semua#dunia`)
  await p.waitForFunction(() => !document.querySelector('.world__loading') && window.__rawiPos && window.__rawiKandungan?.getState().misi['MD-1'], null, { timeout: 90000 })
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()))
  await p.evaluate(() => window.__rawiMisi.getState().open({ kind: 'tasmi', misi: 'MD-1', latih: true }))
  await p.waitForSelector('.tasmi', { timeout: 15000 })
  await p.waitForTimeout(1500)
  /** The ground at the left edge, outside the sheet: warm sand, even dimmed, has more red than blue. */
  const tanah = async (nama) => {
    const { height } = p.viewportSize()
    const png = await p.screenshot({ clip: { x: 2, y: Math.round(height * 0.6), width: 12, height: 12 } })
    if (OUT) await p.screenshot({ path: `${OUT}/${nama}.png` })
    const [r, , bi] = await p.evaluate(async (src) => {
      const i = new Image()
      i.src = src
      await i.decode()
      const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
      c.drawImage(i, 0, 0, 1, 1)
      return [...c.getImageData(0, 0, 1, 1).data]
    }, 'data:image/png;base64,' + png.toString('base64'))
    semak(`${nama}: dunia masih kelihatan`, r > bi + 20, `merah ${r}, biru ${bi}`)
  }
  await tanah('1280x720')
  for (const [width, height] of [[1180, 820], [1024, 768], [1440, 900]]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(2500)
    await tanah(`${width}x${height}`)
  }
  await b.close()
  process.exit(gagal.length ? 1 : 0)
})().catch((e) => {
  console.log('GAGAL', e.message.slice(0, 400))
  process.exit(1)
})
