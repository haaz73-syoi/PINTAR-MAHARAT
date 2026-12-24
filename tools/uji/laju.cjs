// Kelajuan dua binaan, berselang-seli dalam satu pelayar supaya adil: ms sebingkai penuh (permainan, bayang dan kesan).
// Kedua-duanya binaan ujian (VITE_USE_EMULATORS=1), dihidang pada dua port:
//   node tools/uji/laju.cjs high|low "x,z,yaw" [port lama=4175] [port baharu=4176]
// Tiada kad grafik di mesin ujian, jadi hanya bandingkan angka, jangan anggap ia kelajuan sebenar pada peranti murid.
const { chromium } = require('playwright')
const [quality = 'high', at = '0,104,0', before = '4175', after = '4176'] = process.argv.slice(2)
const [x, z, yaw] = at.split(',').map(Number)
const PORTS = [before, after]
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const pages = {}
  const got = {}
  const gl = {}
  await Promise.all(
    PORTS.map(async (port) => {
      const p = (pages[port] = await b.newPage({ viewport: { width: 480, height: 270 } }))
      got[port] = []
      // Only the page being timed may draw: the other waits.
      await p.addInitScript(() => {
        const raf = window.requestAnimationFrame.bind(window)
        window.__held = []
        window.__stop = false
        window.requestAnimationFrame = (f) => (window.__stop ? (window.__held.push(f), 0) : raf(f))
        window.__go = () => {
          window.__stop = false
          const held = window.__held
          window.__held = []
          held.forEach((f) => raf(f))
        }
      })
      await p.goto(`http://127.0.0.1:${port}/?fx=full#dunia`)
      await p.waitForFunction(() => window.__rawiHerd && window.__rawiRamai && !document.querySelector('.world__loading'), null, { timeout: 90000 })
      await p.evaluate(([q, x, z, yaw]) => {
        const w = window.__rawiWorld.getState()
        w.setTime('day')
        w.setQuality(q)
        window.__rawiTeleport(x, z, yaw, 0.1, Math.PI)
      }, [quality, x, z, yaw])
      await p.waitForTimeout(1500)
      await p.evaluate(() => { window.__stop = true })
    }),
  )
  for (let round = 0; round < 3; round++)
    for (const port of PORTS) {
      const p = pages[port]
      await p.bringToFront()
      got[port].push(
        await p.evaluate(() => {
          window.__go()
          return new Promise((done) => {
            let n = -2
            let from = 0
            const f = (now) => {
              if (++n === 0) from = now
              if (n > 0 && now - from > 3000) {
                window.__stop = true
                done(Math.round((now - from) / n))
              } else requestAnimationFrame(f)
            }
            requestAnimationFrame(f)
          })
        }),
      )
      gl[port] = await p.evaluate(() => window.__rawiGl())
    }
  const middle = (a) => [...a].sort((p, q) => p - q)[1]
  for (const port of PORTS) console.log(`${quality} ${at} port ${port}: ${middle(got[port])} ms sebingkai [${got[port].join(' ')}], ${gl[port].calls} lukisan, ${gl[port].triangles} segi tiga`)
  await b.close()
})().catch((e) => {
  console.error('GAGAL', e.message.slice(0, 300))
  process.exit(1)
})
