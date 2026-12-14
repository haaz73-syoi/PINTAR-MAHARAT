// node shots.cjs <port> <outdir>
const { chromium } = require('playwright');
const port = process.argv[2], out = process.argv[3];
const shots = [
  ['idle_depan', 'Idle', 0, 0], ['idle_34', 'Idle', 1, 35], ['idle_belakang', 'Idle', 1, 180],
  ['walk_0', 'Walk', 0.0, 30], ['walk_1', 'Walk', 0.27, 30], ['walk_2', 'Walk', 0.53, 30], ['walk_sisi', 'Walk', 0.27, 90],
];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 520, height: 720 } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(String(e)));
  for (const [name, clip, t, yaw] of shots) {
    await p.goto(`http://127.0.0.1:${port}/index.html?clip=${clip}&t=${t}&yaw=${yaw}`);
    await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${name}.png` });
  }
  console.log(JSON.stringify(await p.evaluate(() => [window.__info, window.__err])), 'errors:', errs);
  await b.close();
})();
