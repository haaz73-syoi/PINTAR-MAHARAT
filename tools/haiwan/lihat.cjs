// npx vite --port 4190, then: node tools/haiwan/lihat.cjs <out.jpg> <glb under public or /@fs path> <kuda|unta> [clip] [time] [nofur]
// FLOW=0..1 how fast it goes, TIME=seconds; FILM=n writes n frames <out>-000.jpg …, JARAK=metres one loop covers
const { chromium } = require('playwright')
const [out, url, kind, clip = '', at = '0', nofur] = process.argv.slice(2)
const SHOTS = { kuda: [[3.6, 1.7, 1.6, 0, 1.15, 0.1, 40], [1.15, 1.95, 1.95, 0, 1.85, 1.0, 34], [0.62, 1.98, 1.62, 0.03, 1.93, 1.22, 34], [-2.6, 1.8, -2.4, 0, 1.2, 0, 40]],
  unta: [[4.4, 2.0, 2.2, 0, 1.25, 0.1, 42], [1.5, 2.3, 2.5, 0, 2.0, 1.1, 34], [0.8, 2.25, 1.9, 0, 2.1, 1.1, 32], [-3.2, 2.2, -3.0, 0, 1.3, 0, 40]] }
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage({ viewport: { width: 800, height: 600 } })
  p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 700)))
  p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 400)))
  await p.goto('http://127.0.0.1:4190/tools/haiwan/lihat.html')
  await p.waitForFunction(() => window.lihat, null, { timeout: 30000 })
  const shots = process.env.SHOTS ? JSON.parse(process.env.SHOTS) : SHOTS[kind]
  const r = await p.evaluate((a) => window.lihat(...a), [url, clip, +at, shots, kind === 'unta' ? 'Unta_Muatan' : '', nofur !== 'nofur', +(process.env.FLOW || 0), +(process.env.TIME || 0), +(process.env.FILM || 0), +(process.env.JARAK || 0)])
  if (Array.isArray(r)) r.forEach((f, i) => require('fs').writeFileSync(`${out}-${String(i).padStart(3, '0')}.jpg`, Buffer.from(f.split(',')[1], 'base64')))
  else require('fs').writeFileSync(out, Buffer.from(r.split(',')[1], 'base64'))
  await b.close()
})().catch((e) => { console.error('FAIL', e.message.slice(0, 500)); process.exit(1) })
