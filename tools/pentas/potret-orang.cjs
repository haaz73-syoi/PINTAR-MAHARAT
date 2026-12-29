// npx vite --port 4190, then: node tools/pentas/potret-orang.cjs <folder> [id,id,...]
const { chromium } = require('playwright')
const fs = require('fs')
;(async () => {
  const [, , out, which] = process.argv
  fs.mkdirSync(out, { recursive: true })
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage()
  p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)))
  p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 400)))
  await p.goto('http://127.0.0.1:4190/tools/pentas/potret-orang.html')
  await p.waitForFunction(() => window.potret, null, { timeout: 60000 })
  const ids = which ? which.split(',') : await p.evaluate(() => window.senarai())
  for (const id of ids) {
    const png = await p.evaluate((q) => window.potret(q), id)
    fs.writeFileSync(`${out}/${id}.png`, Buffer.from(png.split(',')[1], 'base64'))
  }
  console.log(ids.length, ids.join(' '))
  await b.close()
})().catch((e) => { console.error('FAIL', e.message.slice(0, 500)); process.exit(1) })
