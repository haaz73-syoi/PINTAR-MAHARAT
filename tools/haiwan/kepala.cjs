// npx vite --port 4190, then: node tools/haiwan/kepala.cjs <out.json> [glb under public] [clip] [low z]
const { chromium } = require('playwright')
const [out, url = '/models/haiwan/barq.glb', clip = 'Idle', low = '0.35'] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage()
  p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 400)))
  await p.goto('http://127.0.0.1:4190/tools/haiwan/kepala.html')
  await p.waitForFunction(() => window.kepala, null, { timeout: 30000 })
  const r = await p.evaluate((a) => window.kepala(...a), [url, clip, +low])
  for (const m of r) console.log(m.name, m.material, m.v.length, m.f.length)
  require('fs').writeFileSync(out, JSON.stringify(r))
  await b.close()
})().catch((e) => { console.error('FAIL', e.message.slice(0, 500)); process.exit(1) })
