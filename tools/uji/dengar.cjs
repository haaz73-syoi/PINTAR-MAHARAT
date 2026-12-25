/*
 * Dengar bunyi game tanpa grafik: enjin bunyi yang sebenar (src/audio, src/world/madinah/bunyi.ts)
 * dijalankan dalam pelayar pada kadar sebenar, dan apa yang keluar ke pembesar suara ditulis ke fail WAV.
 *
 *   npx vite --port 4190            (sekali)
 *   NODE_PATH=$(npm root -g) node tools/uji/dengar.cjs keluar.wav [adegan,adegan…]
 */
const fs = require('fs')
const { chromium } = require('playwright')
const [out, only] = process.argv.slice(2)
const URL = process.env.URL || 'http://127.0.0.1:4190/'

;(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.log('RALAT', String(e)))
  // What reaches the speakers is also written down, sample by sample.
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    window.__tape = []
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode && !this.__tape) {
        const tape = this.context.createScriptProcessor(4096, 2, 2)
        tape.__tape = true
        tape.onaudioprocess = (e) => window.__tape.push([e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(1).slice()])
        connect.call(this, tape)
        connect.call(tape, to)
        return to
      }
      return connect.call(this, to, ...rest)
    }
  })
  // The bare page: no menu and no world behind it.
  await page.route('**/src/main.tsx', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto(URL)
  const marks = await page.evaluate(async (only) => {
    const [mixer, world, bunyi, state, mounts, input, doors, kebun, khemah] = await Promise.all(
      ['/src/audio/mixer.ts', '/src/audio/world.ts', '/src/world/madinah/bunyi.ts', '/src/world/madinah/playerState.ts', '/src/world/madinah/mounts.ts', '/src/world/madinah/input.ts', '/src/world/madinah/doors.ts', '/src/world/madinah/kebun.ts', '/src/world/madinah/khemah.ts'].map((m) => import(m)),
    )
    const { ctx } = mixer.into('ui')
    await ctx.resume()
    const rest = (s) => new Promise((r) => setTimeout(r, s * 1000))
    const me = state.playerPosition
    const gait = state.playerGait
    const far = mounts.HERD.map((a) => a.pos.clone())
    let phase = 'day'
    let move = null
    let was = performance.now()
    setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - was) / 1000)
      was = now
      move?.(dt)
      bunyi.worldSounds(dt, phase)
    }, 16)
    world.openWorld(true)
    world.prepareWorld()
    const away = () => mounts.HERD.forEach((a, i) => (a.pos.set(900 + i * 40, 0, 900), (a.speed = 0)))
    away()
    const go = (x, z, yaw = 0) => (me.set(x, 0, z), (input.input.yaw = yaw))
    const walk = (speed, loop) => (dt) => {
      me.z -= speed * dt * 0.2
      gait.speed = speed
      gait.phase = (gait.phase + (speed * dt) / loop) % 1
    }
    const still = () => ((move = null), (gait.speed = 0))
    const animal = (id, speed, loop, x = 2.5) => {
      const a = mounts.HERD.find((h) => h.id === id)
      a.speed = speed
      return (dt) => {
        a.pos.set(me.x + x, 0, me.z - 1)
        a.phase = (a.phase + (speed * dt) / loop) % 1
      }
    }
    // The click as it was before 25 Dec 2026, to compare.
    const oldTap = () => {
      const { ctx: c, out } = mixer.into('ui')
      const b = c.createBuffer(1, Math.round(c.sampleRate * 0.09), c.sampleRate)
      const d = b.getChannelData(0)
      let low = 0
      for (let i = 0; i < d.length; i++) {
        const t = i / c.sampleRate
        low += (Math.random() * 2 - 1 - low) * 0.32
        d[i] = (Math.sin(2 * Math.PI * 610 * t) * Math.exp(-t * 95) * 0.5 + Math.sin(2 * Math.PI * 1490 * t) * Math.exp(-t * 170) * 0.22 + low * Math.exp(-t * 260) * 0.7) * Math.min(1, t * 1800)
      }
      const s = c.createBufferSource()
      s.buffer = b
      s.connect(out)
      s.start()
    }
    const door = (style) => doors.DOORS.find((d) => (style === 'bab' ? d.style === 'bab' : d.style !== 'bab' && d.level === 0))
    const tent = khemah.TENTS[0].fire
    const scenes = {
      'klik-lama': async () => { world.openWorld(false); await rest(0.6); for (let i = 0; i < 4; i++) { oldTap(); await rest(0.55) } },
      'klik-baru': async () => { world.openWorld(false); await rest(0.6); for (let i = 0; i < 4; i++) { mixer.tap('ui', [1, 1, 1.12, 0.9][i]); await rest(0.55) } world.openWorld(true) },
      pasir: async () => { go(30, 186); move = walk(2, 1.6); await rest(5); still() },
      'pasir-lari': async () => { go(30, 186); move = walk(7, 3.2); await rest(4.5); still() },
      batu: async () => { go(0, 118); move = walk(2, 1.6); await rest(5); still() },
      karpet: async () => { go(0, -10); await rest(1.5); move = walk(2, 1.6); await rest(4.5); still() },
      'kuda-jalan': async () => { go(30, 186); const a = animal('kuda-barq', 2, 1.8); move = a; await rest(5) },
      'kuda-lari': async () => { const a = animal('kuda-barq', 11, 4.4); move = a; await rest(5); const h = mounts.HERD.find((q) => q.id === 'kuda-barq'); h.speed = 0; h.rear = 0.1; await rest(2.4); h.rear = -1; still(); away() },
      unta: async () => { go(30, 186); const a = animal('unta-tunggang', 2, 1.75); move = a; await rest(3); const h = mounts.HERD.find((q) => q.id === 'unta-tunggang'); h.kneelTarget = 1; await rest(1.8); h.kneelTarget = 0; await rest(1.8); h.kneelTarget = 1; await rest(1.6); still(); h.kneelTarget = 0; away() },
      pintu: async () => { const d = door('rumah'); go(d.centre.x + 1.5, d.centre.z); await rest(0.6); bunyi.doorSound(d, 'opens'); await rest(2.6); bunyi.doorSound(d, 'shuts'); await rest(2) },
      gerbang: async () => { const d = door('bab'); go(d.centre.x + 2, d.centre.z); await rest(0.6); bunyi.doorSound(d, 'opens'); await rest(3.4); bunyi.doorSound(d, 'shuts'); await rest(2.6) },
      kebun: async () => { const c = kebun.CHANNELS[0]; go((c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2 + 1.5); await rest(9) },
      pasar: async () => { go(0, 97); await rest(8) },
      // Up the lane and out again, at a walk: the murmur, and the sellers calling.
      peniaga: async () => { go(0.4, 124); const step = walk(2, 1.6); move = (dt) => { step(dt); me.z -= 2 * dt * 0.8 }; await rest(25); still() },
      kemah: async () => { phase = 'night'; go(tent[0] + 1.5, tent[1] + 1); await rest(8); phase = 'day' },
      masjid: async () => { go(0, -10); await rest(7) },
      kerja: async () => { go(30, 186); bunyi.workSound('ceduk'); await rest(2.6); bunyi.workSound('tuang'); await rest(3); bunyi.workSound('duit'); await rest(1.6) },
    }
    const names = only ? only.split(',') : Object.keys(scenes)
    // Everything is fetched and unpacked before the tape counts.
    go(0, 97)
    await rest(2.5)
    const at = () => window.__tape.length * 4096 / ctx.sampleRate
    const marks = []
    for (const n of names) {
      const a = at()
      await scenes[n]()
      marks.push([n, a, at()])
      await rest(0.5)
    }
    window.__rate = ctx.sampleRate
    void far
    return { marks, state: world.worldSoundState() }
  }, only || '')
  const { rate, count } = await page.evaluate(() => ({ rate: window.__rate, count: window.__tape.length }))
  const parts = []
  for (let i = 0; i < count; i += 200) {
    const b64 = await page.evaluate(([a, b]) => {
      const n = 4096
      const list = window.__tape.slice(a, b)
      const pcm = new Int16Array(list.length * n * 2)
      list.forEach(([l, r], k) => {
        for (let j = 0; j < n; j++) {
          pcm[(k * n + j) * 2] = Math.max(-1, Math.min(1, l[j])) * 32767
          pcm[(k * n + j) * 2 + 1] = Math.max(-1, Math.min(1, r[j])) * 32767
        }
      })
      const u8 = new Uint8Array(pcm.buffer)
      let s = ''
      for (let j = 0; j < u8.length; j += 32768) s += String.fromCharCode.apply(null, u8.subarray(j, j + 32768))
      return btoa(s)
    }, [i, i + 200])
    parts.push(Buffer.from(b64, 'base64'))
  }
  const data = Buffer.concat(parts)
  const head = Buffer.alloc(44)
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22)
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40)
  fs.writeFileSync(out, Buffer.concat([head, data]))
  fs.writeFileSync(out.replace(/\.wav$/, '.json'), JSON.stringify(marks.marks))
  console.log(marks.marks.map(([n, a, b]) => `${n} ${a.toFixed(1)}-${b.toFixed(1)}`).join(' | '))
  console.log(JSON.stringify(marks.state))
  await browser.close()
})().catch((e) => { console.log('GAGAL', e.message); process.exit(1) })
