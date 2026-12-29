// Rangkaian lemah: fail 3D gagal seketika, gagal terus, dan gagal semasa sudah berjalan.
//   node tools/uji/rangkaian.cjs <port> <folder gambar> [seketika|terus|jalan|tekstur]
const { chromium } = require('playwright')
const [, , port, folder, senarai = 'seketika,terus,jalan,tekstur'] = process.argv
;(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  let gagal = 0
  const kata = (ok, n, x = '') => { if (!ok) gagal++; console.log(ok ? 'LULUS' : 'GAGAL', n, x) }
  for (const kes of senarai.split(',')) {
    const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, serviceWorkers: 'block' })).newPage()
    let kali = 0
    const corak = { seketika: '**/pasar-v2.glb', terus: '**/pasar-v2.glb', jalan: '**/01-Quba.glb', tekstur: '**/textures/madinah/bahan_pasar_nrm.webp' }[kes]
    await p.route(corak, (r) => (++kali <= (kes === 'seketika' ? 2 : 99) ? r.abort() : r.continue()))
    await p.addInitScript(() => { localStorage['rawi-solat'] = '{"wanted":false}'; localStorage['rawi-world-settings'] = '{"time":"day","quality":"low"}'; localStorage['rawi.language'] = 'ms' })
    await p.goto(`http://localhost:${port}/?fx=lite&buka=semua#dunia`)
    const teks = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))
    if (kes === 'terus' || kes === 'tekstur') {
      const ok = await p.waitForFunction(() => /tidak dapat dimuatkan/.test(document.body.innerText), null, { timeout: 45000 }).then(() => true, () => false)
      kata(ok, `${kes}: mesej jelas, bukan skrin kosong`, (/(Kota|Model) [^.]*\.[^.]*\./.exec(await teks()) ?? [''])[0]); kata(kali >= 3, `${kes}: dicuba sekurang-kurangnya tiga kali`, `${kali}`)
      await p.screenshot({ path: `${folder}/rangkaian-${kes}.png` })
      await p.unroute(corak); await p.getByRole('button', { name: 'Cuba lagi' }).click()
      kata(await p.waitForFunction(() => window.__rawiPos && !document.querySelector('.world__loading') && !/tidak dapat dimuatkan/.test(document.body.innerText), null, { timeout: 60000 }).then(() => true, () => false), `${kes}: "Cuba lagi" membuka kota`)
    } else {
      kata(await p.waitForFunction(() => window.__rawiPos && !document.querySelector('.world__loading'), null, { timeout: 60000 }).then(() => true, () => false), `${kes}: kota terbuka`, `${kali} permintaan`)
      if (kes === 'jalan') {
        await p.evaluate(() => { window.__rawiTeleport(60, 260, 0, 0.2); window.__rawiScene.visible = false })
        await p.waitForTimeout(9000)
        const v = await p.evaluate(() => window.__rawiV2().quba)
        kata(kali >= 3 && !v.near && !!(await p.$('.world__canvas canvas')), 'jalan: dunia kekal dengan bentuk jauh Quba\'', JSON.stringify(v))
        await p.unroute(corak)
        kata(await p.waitForFunction(() => window.__rawiV2().quba.near, null, { timeout: 40000 }).then(() => true, () => false), 'jalan: model penuh datang sendiri bila rangkaian pulih')
      }
    }
    await p.close()
  }
  await b.close(); console.log(gagal ? `${gagal} GAGAL` : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0)
})().catch((e) => { console.log('GAGAL', e.message.slice(0, 300)); process.exit(1) })
