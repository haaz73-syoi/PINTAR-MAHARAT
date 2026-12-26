// Sulaman kiswah, sitarah, pintu dan tenunan: dilukis dalam pelayar (huruf Arab bersambung dengan betul).
//   node tools/kota/kaabah/lukis.cjs <folder keluar>        kemudian olah.py
// Merah = benang emas, hijau = benang perak, biru = tinggi timbul logam. Teks ayat datang terus dari
// ayat.json (Tanzil quran-simple); jangan taip semula di sini.
const { chromium } = require('playwright')
const fs = require('fs'), path = require('path')
const out = process.argv[2]
const root = path.join(__dirname, '../../..')
const ayat = JSON.parse(fs.readFileSync(path.join(__dirname, 'ayat.json'), 'utf8'))
const font = fs.readFileSync(path.join(root, 'node_modules/@fontsource/amiri/files/amiri-arabic-700-normal.woff2')).toString('base64')

function lukis({ ayat, M }) {
  const NS = 'http://www.w3.org/2000/svg', G = '#f00', S = '#0f0'
  const ctx = document.createElement('canvas').getContext('2d')
  const F = 200
  ctx.font = `700 ${F}px Amiri`
  ctx.textAlign = 'center'
  ctx.direction = 'rtl'
  let svg
  const el = (n, a, to = svg) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); to.appendChild(e); return e }
  const line = (d, c, w, to) => el('path', { d, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, to)
  const fill = (d, c, to) => el('path', { d, fill: c }, to)
  // Ayat penuh dengan baris; tanda waqaf dan nombor tidak disulam.
  // Sumber itu menyambung basmalah di depan ayat pertama setiap surah (selain al-Fatihah): dibuang di sini.
  const kata = (k) => ayat[k].penuh.replace(/[\u06d6-\u06ed]/g, '').split(/\s+/).filter(Boolean)
  const A = (k, dari = 0, ke = 1e9) => {
    let w = kata(k)
    if (/:1$/.test(k) && k !== '1:1') {
      const b = kata('1:1')
      if (w.slice(0, 4).join(' ') !== b.join(' ')) throw new Error('basmalah tidak dijumpai: ' + k)
      w = w.slice(4)
    }
    return w.slice(dari, ke).join(' ')
  }
  /** Satu baris tulisan, dakwatnya tepat memenuhi kotak (tinggi boleh ditarik sehingga `tegak` kali). */
  const tulis = (t, cx, cy, w, h, c, { tegak = 1.55, tebal = 9, to = svg } = {}) => {
    const m = ctx.measureText(t)
    const iw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, ih = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
    let sx = w / iw, sy = h / ih
    if (sy > sx * tegak) sy = sx * tegak
    if (sx > sy * 1.25) sx = sy * 1.25
    // Titik tengah dakwat diletak di (cx, cy).
    const midx = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, midy = (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2
    const e = el('text', { x: 0, y: 0, direction: 'rtl', 'text-anchor': 'middle', 'font-family': 'Amiri', 'font-weight': 700, 'font-size': F, fill: c, stroke: c, 'stroke-width': tebal, 'stroke-linejoin': 'round', transform: `translate(${cx} ${cy}) scale(${sx} ${sy}) translate(${-midx} ${-midy})` }, to)
    e.textContent = t
    return e
  }
  const bahagi = (t, n) => {
    // Kata-kata dibahagi kepada n bahagian yang hampir sama panjang; tiada kata dipotong atau hilang.
    const k = t.split(' '), L = k.map((x) => ctx.measureText(x + ' ').width), sum = L.reduce((a, b) => a + b, 0)
    const r = Array.from({ length: n }, () => [])
    let run = 0
    k.forEach((x, i) => { r[Math.min(n - 1, Math.floor(((run + L[i] / 2) / sum) * n))].push(x); run += L[i] })
    const hasil = r.map((x) => x.join(' '))
    if (hasil.join(' ') !== t || hasil.some((x) => !x)) throw new Error('pembahagian ayat salah: ' + t)
    return hasil
  }
  const blok = (t, n, cx, cy, w, h, c, o = {}) => {
    // n baris yang bertaut rapat, seperti thuluth yang disusun.
    const taut = o.taut ?? 0.12, lh = h / (n - (n - 1) * taut)
    bahagi(t, n).forEach((b, i) => tulis(b, cx, cy - h / 2 + lh / 2 + i * lh * (1 - taut), w, lh, c, o))
  }
  const daun = (x, y, a, l, w, c, to) => fill(`M0 0C${l * 0.25} ${-w} ${l * 0.7} ${-w * 0.8} ${l} 0C${l * 0.7} ${w * 0.5} ${l * 0.25} ${w * 0.6} 0 0Z`, c, to).setAttribute('transform', `translate(${x} ${y}) rotate(${a})`)
  /** Sulur: batang beralun dengan pusaran dan daun di setiap lengkung. */
  const sulur = (x, y, len, h, c, tegak = false, bunga = false) => {
    const g = el('g', { transform: tegak ? `translate(${x} ${y}) rotate(90)` : `translate(${x} ${y})` })
    const n = Math.max(1, Math.round(len / (h * 1.5))), p = len / n, w = Math.max(2, h * 0.1), a = h * 0.3
    let d = 'M0 0'
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; d += `C${p * (i + 0.3)} ${s * a * 1.35} ${p * (i + 0.7)} ${s * a * 1.35} ${p * (i + 1)} 0` }
    line(d, c, w, g)
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, X = p * (i + 0.5)
      line(`M${p * (i + 0.12)} ${s * a * 0.4}C${p * (i + 0.2)} ${-s * a * 0.9} ${p * (i + 0.62)} ${-s * a * 1.5} ${X + p * 0.16} ${-s * a * 0.45}C${X + p * 0.1} ${-s * a * 0.02} ${X - p * 0.1} ${-s * a * 0.1} ${X - p * 0.02} ${-s * a * 0.55}`, c, w * 0.9, g)
      for (const [k, q, l] of [[0.5, 1.02, 0.34], [0.26, 0.72, 0.3], [0.74, 0.72, 0.3]]) daun(p * (i + k), s * a * q, s > 0 ? 50 + k * 80 : -(50 + k * 80), h * l, h * 0.16, c, g)
      if (bunga) for (const q of [-38, 0, 38]) daun(X, -s * a * 0.5, -s * 90 + q, h * 0.42, h * 0.17, c, g)
      else daun(X - p * 0.05, -s * a * 0.55, -s * 60, h * 0.3, h * 0.17, c, g)
    }
  }
  /** Jalur rimbun: tulip di antara dua pusaran, berulang rapat. */
  const rimbun = (x, y, len, h, c) => {
    const n = Math.max(1, Math.round(len / (h * 1.12))), p = len / n
    for (let i = 0; i < n; i++) {
      const g = el('g', { transform: `translate(${x + (i + 0.5) * p} ${y}) scale(${p} ${h})` })
      for (const s of [-1, 1]) {
        let d = `M0 0.44C${s * 0.1} 0.4 ${s * 0.2} 0.34 `
        for (let k = 0; k <= 40; k++) { const q = k / 40, a = (0.62 - 1.55 * q * 2) * Math.PI, r = 0.21 * (1 - q * 0.86); const px = s * (0.27 + 0.8 * r * Math.cos(a)), py = 0.02 + r * Math.sin(a) * 1.25; d += k ? `L${px} ${py}` : `${px} ${py}` }
        line(d, c, 0.048, g)
        daun(s * 0.1, 0.36, s > 0 ? -62 : -118, 0.3, 0.06, c, g)
        daun(s * 0.45, -0.16, s > 0 ? -115 : -65, 0.26, 0.06, c, g)
        daun(s * 0.46, 0.3, s > 0 ? 150 : 30, 0.2, 0.055, c, g)
        daun(s * 0.02, 0.1, s > 0 ? -58 : -122, 0.36, 0.075, c, g)
      }
      daun(0, 0.14, -90, 0.52, 0.075, c, g)
      line('M0 0.44V0.1', c, 0.05, g)
    }
  }
  /** Hiasan sudut: kipas daun dari penjuru. */
  const sudut = (x, y, a, r, c) => {
    const g = el('g', { transform: `translate(${x} ${y}) rotate(${a})` })
    for (const [q, l] of [[8, 0.98], [26, 0.62], [45, 0.86], [64, 0.62], [82, 0.98]]) daun(r * 0.06, r * 0.06, q, r * l, r * 0.12, c, g)
    line(`M${r * 0.98} ${r * 0.1}C${r * 0.6} ${r * 0.16} ${r * 0.5} ${r * 0.5} ${r * 0.62} ${r * 0.62}C${r * 0.5} ${r * 0.5} ${r * 0.16} ${r * 0.6} ${r * 0.1} ${r * 0.98}`, c, Math.max(1.8, r * 0.04), g)
  }
  const kotak = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`
  /** Bingkai tulisan: hujungnya melengkung seperti kurungan. */
  const kurung = (x, y, w, h, e = 0.3) => { const k = h * e; return `M${x + k} ${y}H${x + w - k}C${x + w - k * 0.2} ${y + h * 0.12} ${x + w} ${y + h * 0.3} ${x + w} ${y + h / 2}C${x + w} ${y + h * 0.7} ${x + w - k * 0.2} ${y + h * 0.88} ${x + w - k} ${y + h}H${x + k}C${x + k * 0.2} ${y + h * 0.88} ${x} ${y + h * 0.7} ${x} ${y + h / 2}C${x} ${y + h * 0.3} ${x + k * 0.2} ${y + h * 0.12} ${x + k} ${y}Z` }
  const baru = (w, h) => { document.body.innerHTML = ''; svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.style.display = 'block'; document.body.appendChild(svg); el('rect', { width: w, height: h, fill: '#000' }) }

  const ikhlas = [A('1:1'), A('112:1'), A('112:2') + ' ' + A('112:3'), A('112:4')]
  const bulatan = (cx, cy, r, c, garis) => {
    el('circle', { cx, cy, r, fill: 'none', stroke: garis, 'stroke-width': r * 0.035 })
    const n = 28; for (let i = 0; i < n; i++) { const q = (i / n) * Math.PI * 2; el('circle', { cx: cx + Math.cos(q) * r * 0.93, cy: cy + Math.sin(q) * r * 0.93, r: r * 0.022, fill: garis }) }
    ;[-0.555, -0.19, 0.19, 0.555].forEach((q, i) => tulis(ikhlas[i], cx, cy + q * r, 2 * r * Math.sqrt(1 - Math.min(0.92, Math.abs(q) + 0.17) ** 2) * 0.86, r * 0.4, c, { tegak: 2.2, tebal: 4 }))
  }

  if (M === 'sulam') {
    // 340 px = 1 m. Baris 0-3: hizam empat sisi; kemudian lapan kepingan, samadiyah dan tiga qandil.
    const W = 4096, P = 340; baru(W, 2048)
    const H = 323, sisi = [['pintu', 11.68, A('2:125')], ['hijr', 9.9, A('2:197')], ['barat', 12.04, A('22:26') + ' ' + A('22:27')], ['yamani', 10.18, A('3:96') + ' ' + A('3:97')]]
    sisi.forEach(([, m, t], i) => {
      const w = m * P, y = i * (H + 8)
      for (const [a, b] of [[3, 4], [34, 5], [H - 34, 5], [H - 3, 4]]) line(`M0 ${y + a}H${w}`, a > 30 && a < H - 30 ? S : G, b)
      sulur(0, y + 18.5, w, 24, S); sulur(0, y + H - 18.5, w, 24, S)
      const n = 4, cw = w / n, bah = bahagi(t, n)
      for (let k = 0; k < n; k++) {
        // Kepingan pertama di kanan: dibaca dari kanan ke kiri.
        const x = w - (k + 1) * cw, top = y + 42, h = H - 84
        line(kurung(x + 16, top + 3, cw - 32, h - 6, 0.26), G, 5)
        tulis(bah[k], x + cw / 2, y + H / 2, cw - 96, h - 34, G, { tegak: 2.3, tebal: 12 })
        for (const [cx, dir] of [[x, 1], [x + cw, -1]]) for (const [cy, s] of [[top, 1], [top + h, -1]]) for (const [q, l] of [[70, 74], [48, 46], [86, 92]]) daun(cx + dir * 3, cy, dir > 0 ? s * q : 180 - s * q, l, 9, S)
      }
    })
    let y = 4 * (H + 8), x = 0
    const PW = 765, PH = 272
    const kepingan = (t) => {
      if (x + PW > W) { x = 0; y += PH + 8 }
      line(kotak(x + 5, y + 5, PW - 10, PH - 10, 6), G, 7)
      line(kotak(x + 26, y + 26, PW - 52, PH - 52, 62), G, 5)
      for (const [cx, cy, a] of [[x + 14, y + 14, 0], [x + PW - 14, y + 14, 90], [x + PW - 14, y + PH - 14, 180], [x + 14, y + PH - 14, 270]]) sudut(cx, cy, a, 62, G)
      blok(t, 2, x + PW / 2, y + PH / 2, PW - 128, PH - 84, G, { tegak: 1.8, taut: 0.08 })
      x += PW + 8
    }
    // Ikut sisi: pintu 2:127, 39:53 · Hijr 15:49, 2:186 · barat 33:47, 4:110 · antara dua rukun 22:32, 20:82.
    for (const t of [A('2:127'), A('39:53', 0, 12), A('15:49'), A('2:186', 0, 11), A('33:47'), A('4:110'), A('22:32'), A('20:82')]) kepingan(t)
    const q0 = x
    const s = 323
    if (y + s > 2048) throw new Error('atlas penuh ' + (y + s))
    line(kotak(x + 6, y + 6, s - 12, s - 12, 4), G, 8); line(kotak(x + 20, y + 20, s - 40, s - 40, 4), G, 3)
    for (const [cx, cy, a] of [[x + 24, y + 24, 0], [x + s - 24, y + 24, 90], [x + s - 24, y + s - 24, 180], [x + 24, y + s - 24, 270]]) sudut(cx, cy, a, 66, G)
    bulatan(x + s / 2, y + s / 2, 128, G, G)
    x += s + 8
    const QW = 187, QH = 323
    for (const t of [['يا حي', 'يا قيوم'], ['يا رحمن', 'يا رحيم'], ['الحمد لله', 'رب العالمين']]) {
      const cx = x + QW / 2, cy = y + QH / 2
      const bentuk = (k) => { let d = ''; const N = 144; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, tip = Math.pow(Math.abs(Math.sin(a)), 14); const r = 1 + 0.055 * Math.cos(a * 12) ; const px = cx + Math.cos(a) * 80 * r * k, py = cy + Math.sin(a) * (104 * r + 46 * tip) * k; d += `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}` } return d + 'Z' }
      line(bentuk(1), G, 9); line(bentuk(0.86), G, 3.5)
      t.forEach((b, i) => tulis(b, cx, cy + (i ? 38 : -38), 112, 72, G, { tegak: 1.7 }))
      x += QW + 8
    }
    return { q0, y, x }
  }
  if (M === 'pintu') {
    // 300 px = 1 m. Sitarah 1050 x 1905 di (0,0); pintu 750 x 1065 di (1060,0); jeriji Maqam 512 x 512 di (1060,1080).
    baru(2048, 2048)
    const W = 1050, H = 1905, mid = W / 2
    line(kotak(6, 6, W - 12, H - 12, 2), S, 7); line(kotak(92, 92, W - 184, H - 184, 2), S, 6)
    line(kotak(20, 20, W - 40, H - 40, 2), G, 3); line(kotak(80, 80, W - 160, H - 160, 2), G, 3)
    sulur(92, 50, W - 184, 50, G); sulur(92, H - 50, W - 184, 50, G)
    sulur(50, 92, H - 184, 50, G, true); sulur(W - 50, 92, H - 184, 50, G, true)
    const lajur = (x, y, w, h, t, c, garis, n = 1, o) => { line(kurung(x, y, w, h, 0.28), garis, 4.5); blok(t, n, x + w / 2, y + h / 2, w - h * 0.42, h * (n > 1 ? 0.84 : 0.72), c, o) }
    lajur(112, 112, W - 224, 150, A('3:133'), G, S, 2)
    // Tulisan besar berbenang perak.
    line(kurung(112, 282, W - 224, 268, 0.34), G, 8); line(kurung(126, 294, W - 252, 244, 0.34), S, 4)
    const besar = A('48:27', 0, 13)
    tulis(A('1:1'), mid, 335, 420, 66, S, { tebal: 4 }); blok(besar, 2, mid, 452, W - 380, 160, S, { tegak: 2, taut: 0.06, tebal: 6 })
    for (const [cx, cy, a] of [[112, 282, 0], [W - 112, 282, 90], [W - 112, 550, 180], [112, 550, 270]]) sudut(cx, cy, a, 62, G)
    // Bawah ini tirai terbelah dua: setiap belah ada jalurnya sendiri di tepi belahan.
    const dalam = 62
    for (const sisi of [0, 1]) {
      const x0 = sisi ? mid + dalam : 112, x1 = sisi ? W - 112 : mid - dalam, w = x1 - x0, cx = (x0 + x1) / 2
      const tepi = sisi ? mid + 30 : mid - 30
      line(`M${mid + (sisi ? 6 : -6)} 600V${H - 92}`, S, 5); line(`M${mid + (sisi ? 54 : -54)} 600V${H - 92}`, S, 4)
      sulur(tepi, 600, H - 700, 40, G, true)
      // Baris kanan dibaca dahulu, kemudian kiri.
      const kanan = sisi === 1
      lajur(x0 + 4, 572, w - 8, 92, kanan ? A('24:35', 0, 4) : A('2:144', 0, 6), G, S)
      const r = w / 2 - 8, cy = 690 + r
      line(kotak(cx - r, cy - r, 2 * r, 2 * r, 4), G, 5)
      for (const [qx, qy, a] of [[cx - r, cy - r, 0], [cx + r, cy - r, 90], [cx + r, cy + r, 180], [cx - r, cy + r, 270]]) sudut(qx, qy, a, 74, G)
      bulatan(cx, cy, r * 0.8, S, S)
      let y = 706 + 2 * r
      // Quraisy: kanan, kiri, kanan, kiri.
      const susun = kanan ? [A('1:1') + ' ' + A('106:1'), A('106:3')] : [A('106:2'), A('106:4')]
      for (const t of susun) { lajur(x0 + 4, y, w - 8, 118, t, G, S, ctx.measureText(t).width > 2100 ? 2 : 1); y += 134 }
      const z = bahagi(A('39:53'), 2)[kanan ? 0 : 1]
      lajur(x0 + 4, y, w - 8, 176, z, G, S, 3, { taut: 0.05 }); y += 194
      rimbun(x0 + 8, y + 49, w - 16, 88, G); line(`M${x0} ${y + 104}H${x1}`, S, 4); line(`M${x0} ${y - 6}H${x1}`, S, 4)
      y += 116
      line(kotak(x0 + 6, y, w - 12, H - 108 - y, 14), S, 5)
      rimbun(x0 + 22, (y + H - 108) / 2, w - 44, H - 108 - y - 28, G)
    }
    // ---- pintu emas: hanya saluran biru (tinggi)
    const X = 1060, b = (v) => `rgb(0,0,${v})`
    const g = el('g', { transform: `translate(${X} 0)` })
    const R = (x, y, w, h, v, r = 0) => el('rect', { x, y, width: w, height: h, rx: r, fill: b(v) }, g)
    const L = (d, v, w) => line(d, b(v), w, g)
    R(0, 0, 750, 1065, 120)
    const dulu = svg; svg = g
    // Bingkai: jalur sulur di kiri, kanan dan atas.
    R(8, 8, 734, 1057, 150, 4); R(20, 20, 710, 1045, 96); sulur(30, 58, 690, 64, b(215), false, true); sulur(60, 100, 960, 64, b(215), true, true); sulur(690, 100, 960, 64, b(215), true, true)
    R(100, 98, 550, 967, 175, 4); R(110, 108, 530, 957, 70)
    for (const s of [0, 1]) {
      const x = s ? 379 : 116, w = 255, c = x + w / 2
      R(x, 112, w, 949, 128, 3)
      L(kotak(x + 8, 120, w - 16, 930, 4), 190, 6)
      // Atas: tulisan dalam bingkai lonjong, kemudian bulatan besar.
      R(x + 22, 136, w - 44, 62, 96, 30); L(kotak(x + 22, 136, w - 44, 62, 30), 205, 5)
      tulis(s ? A('15:46') : A('1:1'), c, 167, w - 86, 40, b(235), { to: g, tebal: 5 })
      R(x + 22, 214, w - 44, 300, 100, 14); L(kotak(x + 22, 214, w - 44, 300, 14), 200, 6)
      for (const [r, v] of [[92, 178], [84, 104], [56, 184], [48, 112]]) el('circle', { cx: c, cy: 340, r, fill: b(v) }, g)
      for (let i = 0; i < 16; i++) daun(c, 340, (i * 360) / 16, 82, 9, b(214), g)
      for (let i = 0; i < 8; i++) daun(c, 340, (i * 360) / 8 + 11, 46, 12, b(235), g)
      for (const [qx, qy, a] of [[x + 26, 218, 0], [x + w - 26, 218, 90], [x + w - 26, 510, 180], [x + 26, 510, 270]]) sudut(qx, qy, a, 58, b(205))
      // Dua tangkai gelang berbentuk hati di sisi dalam.
      const hx = s ? x + 34 : x + w - 34
      el('circle', { cx: hx, cy: 548, r: 12, fill: b(230) }, g); L(`M${hx} 556C${hx - 34} 548 ${hx - 26} 604 ${hx} 618C${hx + 26} 604 ${hx + 34} 548 ${hx} 556`, 245, 9)
      R(x + 22, 640, w - 44, 28, 100, 14); L(kotak(x + 22, 640, w - 44, 28, 14), 190, 4)
      R(x + 22, 690, w - 44, 236, 100, 14); L(kotak(x + 22, 690, w - 44, 236, 14), 200, 6)
      for (const [r, v] of [[78, 178], [70, 104], [40, 184], [32, 112]]) el('circle', { cx: c, cy: 808, r, fill: b(v) }, g)
      for (let i = 0; i < 12; i++) daun(c, 808, (i * 360) / 12, 68, 9, b(214), g)
      for (const [qx, qy, a] of [[x + 26, 694, 0], [x + w - 26, 694, 90], [x + w - 26, 922, 180], [x + 26, 922, 270]]) sudut(qx, qy, a, 46, b(205))
      R(x + 22, 946, w - 44, 84, 100, 40); L(kotak(x + 22, 946, w - 44, 84, 40), 205, 5); rimbun(x + 44, 988, w - 88, 62, b(222))
    }
    R(369, 112, 12, 949, 210, 6)
    svg = dulu
    // ---- jeriji Maqam: bintang lapan bersilang
    const jx = 1060, jy = 1080, n = 4, u = 512 / n
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const cx = jx + (i + 0.5) * u, cy = jy + (j + 0.5) * u, r = u * 0.36
      for (const a of [0, 45]) { el('rect', { x: cx - r * 0.72, y: cy - r * 0.72, width: r * 1.44, height: r * 1.44, fill: 'none', stroke: G, 'stroke-width': 8, transform: `rotate(${a} ${cx} ${cy})` }) }
      line(`M${cx - u / 2} ${cy}H${cx - r}M${cx + r} ${cy}H${cx + u / 2}M${cx} ${cy - u / 2}V${cy - r}M${cx} ${cy + r}V${cy + u / 2}`, G, 8)
      el('circle', { cx: cx - u / 2, cy: cy - u / 2, r: 13, fill: 'none', stroke: G, 'stroke-width': 7 })
    }
    line(kotak(jx + 4, jy + 4, 504, 504, 0), G, 10)
    return {}
  }
  if (M === 'tenun') {
    // 1 m x 1 m, bersambung ke semua arah: jalur V bertulis, seperti tenunan jakar.
    const T = 1024; baru(T, T)
    const frasa = ['لا إله إلا الله محمد رسول الله', 'سبحان الله وبحمده', 'الله جل جلاله', 'سبحان الله العظيم', 'يا حنان يا منان']
    const defs = el('defs', {}), sud = 33, t = Math.tan((sud * Math.PI) / 180), half = T / 2
    for (const s of [0, 1]) { const cp = el('clipPath', { id: 'b' + s }, defs); el('rect', { x: s * half, y: 0, width: half, height: T }, cp) }
    // Satu ulangan T: lima jalur, tinggi berbeza.
    const jalur = [[0, 250, 0], [0.27, 150, 1], [0.44, 170, 2], [0.62, 150, 3], [0.79, 168, 4]]
    for (const s of [0, 1]) {
      const g = el('g', { 'clip-path': `url(#b${s})` })
      for (const [y0, h, k] of jalur) for (const up of [-1, 0, 1, 2]) {
        const cy = (y0 + up) * T + (half / 2) * t, L = half / Math.cos((sud * Math.PI) / 180)
        const gg = el('g', { transform: `translate(${s * half + half / 2} ${cy}) rotate(${s ? -sud : sud})` }, g)
        tulis(frasa[k], 0, 0, L * 0.88, h * 0.74 * Math.cos((sud * Math.PI) / 180), '#f00', { to: gg, tegak: 1.7, tebal: 3 })
        for (const e of [-1, 1]) el('path', { d: `M${-L} ${(e * h * 0.86 * Math.cos((sud * Math.PI) / 180)) / 2}H${L}`, stroke: '#f00', 'stroke-width': 3.5, fill: 'none', 'stroke-dasharray': '16 7' }, gg)
      }
    }
    return {}
  }
}
;(async () => {
  const b = await chromium.launch()
  for (const [M, w, h] of [['sulam', 4096, 2048], ['pintu', 2048, 2048], ['tenun', 1024, 1024]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage()
    await p.setContent(`<style>@font-face{font-family:Amiri;font-weight:700;src:url(data:font/woff2;base64,${font})}body{margin:0;background:#000;font-family:Amiri}</style><body><b>بسم</b></body>`)
    await p.evaluate(() => document.fonts.load('700 200px Amiri', 'بسم الله').then(() => document.fonts.ready))
    console.log(M, JSON.stringify(await p.evaluate(lukis, { ayat, M })))
    await p.screenshot({ path: path.join(out, M + '.png') })
  }
  await b.close()
})().catch((e) => { console.error(e); process.exit(1) })
