// npx vite --port 4190, kemudian: node tools/gerak/lihat.cjs <folder keluar> <Klip> <lama.glb> <baharu.glb> <jarak lama> <jarak baharu> <skala> <laju> <bilangan bingkai> [saat antara bingkai]
// Baris atas = lama, bawah = baharu. Lajur: sisi, serong depan, depan, belakang.
const { chromium } = require('playwright'), fs = require('fs')
const [out, klip, lama, baru, jl, jb, skala, laju, n, dt = '0.0333'] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const W = +(process.env.W || 360), H = +(process.env.H || 480), h = +(process.env.TINGGI || 1.6)
  const kam = process.env.KAM ? JSON.parse(process.env.KAM) : [[-4.6, h * 0.62, 0, 0, h * 0.53, 0, 26], [-2.9, h * 0.75, 3.5, 0, h * 0.53, 0, 26], [0, h * 0.7, 4.6, 0, h * 0.53, 0, 26], [1.2, h * 0.95, -4.4, 0, h * 0.53, 0, 26]]
  const p = await b.newPage({ viewport: { width: W * kam.length, height: H * 2 } })
  p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 400)))
  // fail di luar repo: beri laluan penuh, dihantar terus kepada halaman
  await p.route('**/luar/**', (r) => r.fulfill({ path: new URL(r.request().url()).pathname.replace('/luar', ''), contentType: 'model/gltf-binary' }))
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 4190) + '/tools/gerak/lihat.html')
  await p.waitForFunction(() => window.siap, null, { timeout: 30000 })
  const robe = +(process.env.JUBAH ?? (klip === 'Run' ? 1 : 0)) // 0 = jubah tergantung dari pinggang, 1 = ikut kaki
  const orang = [[lama, jl], [baru, jb]].filter((x) => x[0] !== '-').map(([url, jarak]) => ({ url: fs.existsSync(url) ? '/luar' + url : url, klip, jarak: +jarak, robe, skala: +skala }))
  await p.evaluate((a) => window.siap(a), { orang, kamera: kam, laju: +laju, lebar: W, tinggi: H })
  fs.mkdirSync(out, { recursive: true })
  for (let i = 0; i < +n; i++) fs.writeFileSync(`${out}/${String(i).padStart(3, '0')}.jpg`, Buffer.from((await p.evaluate((t) => window.lukis(t), i * +dt)).split(',')[1], 'base64'))
  await b.close()
})().catch((e) => { console.error('FAIL', e.message.slice(0, 500)); process.exit(1) })
