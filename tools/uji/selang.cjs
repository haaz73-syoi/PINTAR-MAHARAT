// Dua binaan ujian dibuka serentak dan diukur berselang-seli pada titik yang sama di sepanjang laluan ujian.
// Lebih adil daripada laluan.cjs: mesin yang tiba-tiba sibuk mengenai kedua-dua binaan, bukan satu sahaja.
//   node tools/uji/selang.cjs <port lama> <port baharu>
// Setiap baris: ms bingkai 1, 2, 3 selepas berpindah, ribu segi tiga, panggilan lukis. Mutu Rendah, siang.
// Mesin ujian tiada kad grafik: bandingkan dua binaan sahaja, bukan kelajuan telefon sebenar.
const { chromium } = require('playwright')
const [, , lama, baharu] = process.argv
const L = [[0, 186, 0], [0, 160, 0], [0, 132, 0], [-2, 112, 0.5], [-2, 104, 0.9], [-2, 96, 0.9], [0, 84, 0], [0, 66, 0], [0, 56, 3.14]]
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const P = {}
  for (const port of [lama, baharu]) {
    const p = P[port] = await (await b.newContext({ viewport: { width: 480, height: 270 }, serviceWorkers: 'block' })).newPage()
    await p.addInitScript(() => { localStorage['rawi-solat'] = '{"wanted":false}'; localStorage['rawi-world-settings'] = '{"time":"day","quality":"low"}'
      const raf = requestAnimationFrame.bind(window); window.__henti = false; window.requestAnimationFrame = (f) => raf(function g(t) { if (window.__henti) return raf(g); f(t) }) })
    await p.goto(`http://localhost:${port}/?fx=lite&buka=semua#dunia`)
    await p.waitForFunction(() => window.__rawiRamai && !document.querySelector('.world__loading'), null, { timeout: 90000 }); await p.waitForTimeout(5000)
    await p.evaluate(() => { window.__henti = true })
  }
  const satu = (port, t) => P[port].evaluate(async (t) => {
    window.__henti = false
    const satu = () => new Promise((r) => requestAnimationFrame(r)), gl = document.querySelector('.world__canvas canvas').getContext('webgl2'), px = new Uint8Array(4)
    const siap = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    siap(); window.__rawiTeleport(t[0], t[1], t[2], 0.25)
    const out = []
    for (let i = 0; i < 3; i++) { const q = performance.now(); await satu(); const j = performance.now(); siap(); out.push(performance.now() - q); if (!i) out.js = j - q }
    window.__henti = true
    return [...out, window.__rawiGl().triangles / 1000, window.__rawiGl().calls]
  }, t)
  const jum = { [lama]: [0, 0, 0], [baharu]: [0, 0, 0] }
  for (let i = 0; i < L.length - 1; i++) {
    const baris = { [lama]: [0, 0, 0, 0, 0], [baharu]: [0, 0, 0, 0, 0] }
    for (let k = 0; k < 4; k++) {
      const m = (j) => L[i][j] + (L[i + 1][j] - L[i][j]) * k / 4
      for (const port of (i + k) % 2 ? [lama, baharu] : [baharu, lama]) (await satu(port, [m(0), m(1), m(2)])).forEach((v, j) => { baris[port][j] += v / 4; if (j < 3) jum[port][j] += v / 32 })
    }
    console.log(L[i].join(','), ...[lama, baharu].map((p) => `${p}: ${baris[p].map((v) => v.toFixed(0)).join(' ')}`))
  }
  console.log('purata bingkai 1/2/3 selepas berpindah', ...[lama, baharu].map((p) => `${p}: ${jum[p].map((v) => v.toFixed(0)).join(' ')}`))
  await b.close()
})().catch((e) => { console.log('GAGAL', e.message.slice(0, 300)); process.exit(1) })
