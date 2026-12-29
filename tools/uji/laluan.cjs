// Laluan ujian utama: karavan, kedai kurma, kedai minyak wangi, Masjid Nabawi. Dua binaan ujian, bergilir.
//   node tools/uji/laluan.cjs muat|jalan <port lama> <port baharu> [low|high]
// muat : saat hingga lukisan pertama dan hingga boleh berjalan; sekali sejuk, tiga kali panas.
// jalan: masa sebingkai (median, p95, p99, terburuk) sepanjang laluan yang sama, tiga pusingan setiap binaan.
// Mesin ujian tiada kad grafik: bandingkan dua binaan sahaja, bukan kelajuan telefon sebenar.
const { chromium } = require('playwright')
const [, , apa, lama, baharu, mutu = 'low'] = process.argv
const LALUAN = [[0, 186, 0], [0, 160, 0], [0, 132, 0], [-2, 112, 0.5], [-2, 104, 0.9], [-2, 96, 0.9], [0, 84, 0], [0, 66, 0], [0, 56, 3.14]]
const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))]
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const buka = async (port) => {
    const c = await b.newContext({ viewport: { width: 480, height: 270 }, serviceWorkers: 'block' })
    const p = await c.newPage()
    await p.addInitScript((m) => { localStorage['rawi-solat'] = '{"wanted":false}'; localStorage['rawi-world-settings'] = JSON.stringify({ time: 'day', quality: m }) }, mutu)
    return p
  }
  const masuk = async (p, port) => {
    const t = Date.now()
    await p.goto(`http://localhost:${port}/?fx=lite&buka=semua&t=${t}#dunia`)
    await p.waitForFunction(() => window.__rawiGl && window.__rawiGl().calls > 0, null, { timeout: 90000, polling: 50 }); const lukis = Date.now() - t
    await p.waitForFunction(() => window.__rawiPos && !document.querySelector('.world__loading'), null, { timeout: 90000, polling: 50 }); return [lukis / 1000, (Date.now() - t) / 1000]
  }
  if (apa === 'muat') {
    const P = { [lama]: await buka(lama), [baharu]: await buka(baharu) }, H = { [lama]: [], [baharu]: [] }
    for (let i = 0; i < 4; i++) for (const port of i % 2 ? [baharu, lama] : [lama, baharu]) { H[port].push(await masuk(P[port], port)); await P[port].goto('about:blank') }
    for (const port of [lama, baharu]) console.log(port, 'sejuk', H[port][0].map((v) => v.toFixed(1)).join(' / '), 's; panas', H[port].slice(1).map((v) => v.map((x) => x.toFixed(1)).join(' / ')).join(' | '))
  } else {
    for (const port of [lama, baharu, baharu, lama]) {
      const p = await buka(port); await masuk(p, port); await p.waitForFunction(() => window.__rawiRamai, null, { timeout: 60000 }); await p.waitForTimeout(3000)
      const ms = await p.evaluate(async (L) => {
        const gl = document.querySelector('.world__canvas canvas').getContext('webgl2'), px = new Uint8Array(4), out = []
        const satu = () => new Promise((r) => requestAnimationFrame(r))
        for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < 5; k++) {
          const f = k / 5, m = (j) => L[i][j] + (L[i + 1][j] - L[i][j]) * f
          window.__rawiTeleport(m(0), m(1), m(2), 0.25); await satu()
          const t = performance.now(); await satu(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push(performance.now() - t)
        }
        return out
      }, LALUAN)
      const s = [...ms].sort((a, b) => a - b), g = await p.evaluate(() => window.__rawiGl())
      console.log(port, mutu, `median ${q(s, 0.5).toFixed(0)}, p95 ${q(s, 0.95).toFixed(0)}, p99 ${q(s, 0.99).toFixed(0)}, terburuk ${s.at(-1).toFixed(0)} ms (${s.length} bingkai)`, JSON.stringify(g))
      await p.context().close()
    }
  }
  await b.close()
})().catch((e) => { console.log('GAGAL', e.message.slice(0, 300)); process.exit(1) })
