// npx vite --port 4190, then: node tools/pentas/potret.cjs <folder>
const { chromium } = require('playwright')
const fs = require('fs')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage()
  p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)))
  p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 300)))
  await p.goto('http://127.0.0.1:4190/tools/pentas/potret.html?pusing=' + (process.argv[3] ?? -8))
  await p.waitForFunction(() => window.potret, null, { timeout: 40000 })
  for (const r of await p.evaluate(() => window.potret())) {
    fs.writeFileSync(`${process.argv[2]}/potret-${r.id}.png`, Buffer.from(r.png.split(',')[1], 'base64'))
    console.log(r.id, r.head, r.clips)
  }
  await b.close()
})().catch((e) => { console.error('FAIL', e.message.slice(0, 400)); process.exit(1) })
