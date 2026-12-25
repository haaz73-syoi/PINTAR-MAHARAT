import type { Ambil, Benda, Cari, Geser, Gosok, KandunganKota, Padan, Tekan, V3 } from '../jenis'

/*
 * Kufah: "Two Notes in Salim's Shop" (RAWI-Prompt, part 5). KF-1 The Faded Spine, KF-2 The Two Lesson
 * Slips, KF-3 A Heading for Travelers. Structure only; the words are in src/content/misi/kufah.<language>.json.
 * Imam Hamzah al-Zayyat is never shown and never confused with the young traveller Hamzah.
 */

/* ------------------------------------------------------------------ KF-1 */

/** Dusty volumes from the mat to the counter, each on the outline of its own size. */
const BUKU: { id: string; m: string; u: [number, number]; at: V3; r: number; x: number }[] = [
  { id: 'tebal', m: 'kitab_tebal', u: [0.18, 0.25], at: [-0.44, 0.007, -0.09], r: 18, x: 0.25 },
  { id: 'sedang', m: 'kitab', u: [0.165, 0.235], at: [-0.22, 0.007, 0.03], r: -24, x: 0.47 },
  { id: 'kecil', m: 'kitab_kecil', u: [0.115, 0.16], at: [-0.43, 0.007, 0.18], r: 64, x: 0.06 },
]
const keKaunter: Padan = {
  jenis: 'padan',
  hias: [
    { id: 'tikar', m: 'helai', at: [-0.34, 0.004, 0.02], u: [0.46, 0.54], k: 'anyam', w: '#cfae74' },
    { id: 'kaunter', m: 'helai', at: [0.27, 0.004, 0], u: [0.66, 0.34], k: 'bingkai,datar', w: '#6b4228' },
  ],
  keping: BUKU.map(({ id, m, at, r }) => ({ id: `kitab-${id}`, m, at, r })),
  slot: BUKU.map(({ id, u: [w, d], x }) => ({ id: `petak-${id}`, at: [x, 0.007, 0] as V3, terima: [`kitab-${id}`], rupa: { id: `garis-${id}`, m: 'rangka', at: [x, 0.0055, 0] as V3, u: [w + 0.024, d + 0.024] as [number, number], k: 'kotak' } })),
}
const berusTulang: Gosok = {
  jenis: 'gosok',
  helai: { id: 'tulang', m: 'helai', at: [0, 0.003, 0], u: [0.5, 0.18], k: 'bingkai,emas', t: 'abuUmarah|zayyat', w: '#6b3f22' },
  petak: [10, 4],
  alat: 'berus',
  kotor: 'debu',
}

/** The bookkeeper's cupboard: four numbered drawers, and a token with one of the numbers. */
const S = 1.7
const LEMARI: V3 = [0, 0, -0.42]
const laci = (i: number): V3 => [(i % 2 ? 0.125 : -0.125) * S, (i < 2 ? 0.182 : 0.037) * S, LEMARI[2]]
const BETUL = 2
const empatLaci = [0, 1, 2, 3].map((i): Benda => ({ id: `laci-${i + 1}`, m: 'almari_laci', at: laci(i), s: S, k: `${i + 1}` }))
const almari: Benda[] = [
  { id: 'almari', m: 'almari', at: LEMARI, s: S },
  { id: 'timbun', m: 'kitab_tebal', at: [-0.2, 0.332 * S, -0.44], r: 84 },
  { id: 'timbun2', m: 'kitab', at: [-0.2, 0.332 * S + 0.062, -0.43], r: 96 },
  { id: 'pelita', m: 'pelita', at: [0.24, 0.332 * S, -0.42], s: 1.3 },
]
const tokenLaci: Padan = {
  jenis: 'padan',
  latar: 'bilik',
  hias: [...almari, ...empatLaci.map((b) => ({ ...b, id: `muka-${b.id}` }))],
  keping: [{ id: 'token', m: 'token', k: `${BETUL + 1}`, at: [0, 0.003, 0.34], s: 1.9 }],
  slot: [0, 1, 2, 3].map((i) => ({ id: `laci-${i + 1}`, at: [laci(i)[0] - 0.062 * S, laci(i)[1] + 0.068 * S, LEMARI[2] + 0.138 * S] as V3, c: 90, terima: i === BETUL ? ['token'] : [] })),
}
const ambilDaftar: Cari = {
  jenis: 'cari',
  latar: 'bilik',
  hias: almari,
  tempat: empatLaci.map((b, i) => ({ id: b.id, benda: b, gerak: 'laci' as const, ke: [0, 0, 0.3] as V3, ...(i === BETUL && { isi: { id: 'daftar', m: 'kitab_kecil', at: [laci(i)[0], laci(i)[1] + 0.02, LEMARI[2] + 0.05] as V3, r: 90, s: 1.3 } }) })),
}

/** Two covers came off; the stamped corners say whose they are. */
const KULIT: [number, number] = [0.25, 0.31]
const SUDUT = ['daun', 'tiga']
const pulangKulit: Padan = {
  jenis: 'padan',
  hias: SUDUT.map((_, i): Benda => ({ id: `blok${i}`, m: 'kertas_timbun', at: [-0.21 + i * 0.42, 0.004, -0.12], s: 0.6 })),
  keping: [
    { id: 'kulit-tiga', m: 'helai', at: [-0.21, 0.003, 0.25], u: KULIT, k: 'bingkai,emas,sudut:tiga', w: '#7a3b25', r: 90 },
    { id: 'kulit-daun', m: 'helai', at: [0.21, 0.003, 0.25], u: KULIT, k: 'bingkai,emas,sudut:daun', w: '#5d4a24', r: 90 },
  ],
  slot: SUDUT.map((k, i) => ({ id: `jilid-${k}`, at: [-0.21 + i * 0.42, 0.024, -0.12] as V3, terima: [`kulit-${k}`], rupa: { id: `papan-${k}`, m: 'helai', at: [-0.21 + i * 0.42, 0.002, -0.12] as V3, u: KULIT, k: `sudut:${k}`, w: '#d8c194' } })),
}

/* ------------------------------------------------------------------ KF-2 */

/** Three jars into the round recesses of a crate; then its straps, and the slip that was caught there. */
const PETI: V3 = [0, 0, -0.1]
const BALANG: [string, number, number, V3][] = [
  ['besar', -0.19, 1.16, [0.3, 0, 0.23]],
  ['sederhana', 0, 0.97, [-0.32, 0, 0.23]],
  ['kecil', 0.18, 0.8, [0, 0, 0.25]],
]
const balangMasuk: Padan = {
  jenis: 'padan',
  hias: [{ id: 'peti', m: 'peti_lekuk', at: PETI }],
  keping: BALANG.map(([n, , s, at]) => ({ id: `balang-${n}`, m: 'balang', at, s })),
  slot: BALANG.map(([n, x]) => ({ id: `lekuk-${n}`, at: [x, 0.034, PETI[2]] as V3, terima: [`balang-${n}`] })),
}
const taliPeti: Tekan = {
  jenis: 'tekan',
  hias: [{ id: 'peti', m: 'peti_lekuk', at: PETI }, ...BALANG.map(([n, x, s]): Benda => ({ id: `b-${n}`, m: 'balang', at: [x, 0.034, PETI[2]], s })), { id: 'slip', m: 'helai', at: [0.05, 0.002, 0.13], u: [0.24, 0.1], w: '#ecdcb6' }],
  titik: [-0.1, 0.092].map((x, i) => ({ id: `tali-${i + 1}`, at: [x, 0.1, 0.05] as V3, jadi: { id: `jalur${i}`, m: 'jalur', at: [x, 0.0935, PETI[2]] as V3, u: [0.27, 0.026] as [number, number], r: 90, k: 'polos', w: '#8c3a24' } })),
  akhir: [{ id: 'slipBaca', m: 'helai', at: [0.02, 0.0075, 0.18], u: [0.36, 0.16], k: 'bingkai', t: 'kisai|hamzah' }],
}

/** Wet sheets lifted from the top of a stack, each to a free rack. */
const LEMBAR: [number, number] = [0.17, 0.24]
const RAK = [-0.08, 0.15, 0.38]
const helaianBasah: Padan = {
  jenis: 'padan',
  susun: true,
  hias: [{ id: 'alas', m: 'helai', at: [-0.4, 0.001, 0], u: [0.23, 0.31], w: '#9a8258' }],
  keping: [
    { id: 'helaian-1', m: 'helai', at: [-0.4, 0.013, 0], u: LEMBAR, k: 'basah,baris', t: 'asim', r: 3 },
    { id: 'helaian-2', m: 'helai', at: [-0.4, 0.009, 0.004], u: LEMBAR, k: 'basah,baris', t: 'kisai|hamzah', r: -5 },
    { id: 'helaian-3', m: 'helai', at: [-0.396, 0.005, -0.003], u: LEMBAR, k: 'basah,baris,tajuk', r: 7 },
  ],
  slot: RAK.map((x, i) => ({ id: `rak-${i + 1}`, at: [x, 0.017, 0] as V3, terima: ['helaian-1', 'helaian-2', 'helaian-3'], rupa: { id: `kekisi${i}`, m: 'bidai', at: [x, 0, 0] as V3, s: 1.16 } })),
}

/** A tray with a cut-out for every mark: three arrows, two seals. */
const PANAH: [number, number, number][] = [[-0.2, -0.17, 0], [0, -0.17, 180], [0.2, -0.17, 0]]
const METERAI: [number, number][] = [[-0.1, -0.05], [0.1, -0.05]]
const dulangTanda: Padan = {
  jenis: 'padan',
  hias: [{ id: 'papan', m: 'helai', at: [0, 0.004, -0.11], u: [0.62, 0.28], k: 'bingkai,datar', w: '#a77b49' }],
  keping: [
    { id: 'panah-1', m: 'panah', at: [-0.3, 0, 0.15], r: 40 },
    { id: 'meterai-1', m: 'lilin', at: [-0.13, 0, 0.17], s: 1.15 },
    { id: 'panah-2', m: 'panah', at: [0.02, 0, 0.14], r: -65 },
    { id: 'meterai-2', m: 'lilin', at: [0.16, 0, 0.18], s: 1.15 },
    { id: 'panah-3', m: 'panah', at: [0.31, 0, 0.14], r: 120 },
  ],
  slot: [
    ...PANAH.map(([x, z, r], i) => ({ id: `acuanPanah-${i + 1}`, at: [x, 0.006, z] as V3, r, terima: ['panah-1', 'panah-2', 'panah-3'], rupa: { id: `lubang${i}`, m: 'rangka', at: [x, 0.0052, z] as V3, r, u: [0.136, 0.072] as [number, number], k: 'panah' } })),
    ...METERAI.map(([x, z], i) => ({ id: `acuanMeterai-${i + 1}`, at: [x, 0.006, z] as V3, terima: ['meterai-1', 'meterai-2'], rupa: { id: `bulat${i}`, m: 'rangka', at: [x, 0.0052, z] as V3, u: [0.078, 0.078] as [number, number], k: 'bulat' } })),
  ],
}

/* ------------------------------------------------------------------ KF-3 */

/** A tracing frame with three signs on its border, laid exactly over the report. */
const LAPORAN: [number, number] = [0.46, 0.34]
const CORAK = 'atas:daun,kiri:bulat,kanan:tiga'
const bingkaiSurih: Geser = {
  jenis: 'geser',
  hias: [{ id: 'laporan', m: 'helai', at: [0, 0.0015, 0], u: LAPORAN, k: `baris,${CORAK}`, w: '#e6d4a9' }],
  benda: [{ id: 'bingkai', benda: { id: 'bingkai', m: 'helai', at: [0, 0, 0], u: LAPORAN, k: `surih,bingkai,${CORAK}` }, dari: [-0.3, 0.007, -0.13], ke: [0.3, 0.007, -0.13], mula: 0.08, sasar: 0.5, lintang: { ke: [0, 0, 0.26], mula: 0.92, sasar: 0.5 } }],
}

/** The travellers' things by the road: a chest, a rolled mat, a satchel. */
const sarungKad: Cari = {
  jenis: 'cari',
  latar: 'pasir',
  hias: [
    { id: 'peti', m: 'peti', at: [-0.48, 0, -0.16], r: 6 },
    { id: 'karung', m: 'bungkus', at: [0.3, 0, -0.36], s: 1.4, r: -14, w: '#a88a5c' },
  ],
  tempat: [
    { id: 'tutupPeti', benda: { id: 'tutupPeti', m: 'peti_tutup', at: [-0.495, 0.17, -0.304], r: 6 }, gerak: 'tutup', isi: { id: 'sarung-1', m: 'sampul', at: [-0.48, 0.05, -0.14], r: 14, s: 0.86, w: '#e2cf9f' } },
    { id: 'tikar', benda: { id: 'tikar', m: 'tikar_gulung', at: [0, 0, -0.1], r: 9, s: 0.72 }, gerak: 'geser', ke: [0.02, 0, -0.2], isi: { id: 'sarung-2', m: 'sampul', at: [0, 0.002, -0.1], r: -8, s: 0.86, w: '#e2cf9f' } },
    { id: 'beg', benda: { id: 'beg', m: 'beg_sandang', at: [0.46, 0, -0.1], r: -12 }, gerak: 'geser', ke: [0.05, 0, -0.17], isi: { id: 'sarung-3', m: 'sampul', at: [0.46, 0.012, -0.06], r: 10, s: 0.86, w: '#e2cf9f' } },
    { id: 'balang', benda: { id: 'balang', m: 'balang', at: [-0.14, 0, -0.36], s: 1.05 }, gerak: 'angkat', ke: [0.02, 0, 0.13] },
  ],
}

/** A class order at the paper stall: three blank cards, nothing else. */
const kadKosong: Ambil = {
  jenis: 'ambil',
  percuma: true,
  hias: [{ id: 'timbunKad', m: 'kertas_timbun', at: [-0.38, 0, -0.14], s: 0.52 }],
  barang: [
    { id: 'kad', m: 'helai', at: [-0.38, 0.0165, -0.14], u: [0.1, 0.14], r: 6, k: 'bingkai' },
    { id: 'kertas', m: 'kertas_gulung', at: [-0.12, 0, -0.14], s: 0.95, r: 12 },
    { id: 'dakwat', m: 'dakwat', at: [0.14, 0, -0.13], s: 1.35 },
    { id: 'pena', m: 'pena', at: [0.38, 0, -0.14], s: 1.05, r: 74 },
  ],
  senarai: { kad: 3 },
}

/* ------------------------------------------------------------------ the three missions */

const TIGA = ['asimPendek', 'hamzahPendek', 'kisaiPendek']

const kandungan: KandunganKota = {
  misi: {
    'KF-1': {
      a: { siapa: 'KF1', peringkat: [keKaunter, berusTulang], bukti: ['HZ1'] },
      b: { siapa: 'KF2', peringkat: [tokenLaci, ambilDaftar], bukti: ['AS1', 'KS2'] },
      bantu: { peringkat: [pulangKulit] },
      ajar: ['HZ1', 'AS1', 'KS2'],
      tasmi: [
        { bahagian: [{ id: 'nama', jenis: 'pasang', satu: true, kad: ['asim', 'hamzah', 'kisai'], bekas: ['tulang'], jawab: { hamzah: ['tulang'] }, lebih: ['asim', 'kisai'] }] },
        {
          bahagian: [
            { id: 'label', jenis: 'tanda', kad: ['asim', 'nafi', 'hamzah', 'qalun', 'kisai'], jawab: ['asim', 'hamzah', 'kisai'] },
            { id: 'butir', jenis: 'pilih', satu: true, kad: ['kunyah', 'nisbah', 'kota', 'imam'], jawab: ['kunyah', 'nisbah'] },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['ramai', 'jauh', 'tiada'], jawab: ['ramai'], tulis: true },
          ],
        },
      ],
    },
    'KF-2': {
      a: { siapa: 'KF3', peringkat: [balangMasuk, taliPeti], bukti: ['KS1'] },
      b: { siapa: 'KF4', peringkat: [helaianBasah], bukti: ['AS2', 'KS2'] },
      bantu: { peringkat: [dulangTanda] },
      ajar: ['AS2', 'KS1', 'KS2'],
      tasmi: [
        { bahagian: [{ id: 'pautan', jenis: 'rajah', kad: ['sulami', 'zirr', 'asimPendek', 'hamzahPendek', 'kisaiPendek'], garis: ['ajar'], jawab: ['sulami>asimPendek:ajar', 'zirr>asimPendek:ajar', 'hamzahPendek>kisaiPendek:ajar'] }] },
        {
          bahagian: [
            { id: 'meterai', jenis: 'pasang', satu: true, kad: ['meterai'], bekas: TIGA, jawab: { meterai: ['kisaiPendek'] } },
            { id: 'kata', jenis: 'garis', teks: [{ id: 'ganti', frasa: 3, jawab: [1, 2] }, { id: 'baca', frasa: 3, jawab: [] }] },
            { id: 'beza', jenis: 'sebab', satu: true, kad: ['beza', 'sama', 'songsang'], jawab: ['beza'], tulis: true },
          ],
        },
      ],
    },
    'KF-3': {
      a: { siapa: 'KF5', peringkat: [bingkaiSurih], bukti: ['HZ3'] },
      b: { siapa: 'KF6', peringkat: [sarungKad], bukti: ['AS2', 'HZ1', 'KS1', 'KS2'] },
      bantu: { di: 'KF4', peringkat: [kadKosong] },
      ajar: ['HZ3', 'AS2', 'HZ1', 'KS1', 'KS2'],
      tasmi: [
        {
          bahagian: [
            { id: 'potong', jenis: 'garis', teks: [{ id: 'tajuk', frasa: 4, jawab: [0, 2] }] },
            { id: 'ganti', jenis: 'isi', jubin: ['besar', 'semua', 'hanya'], ruang: { 1: ['besar'] } },
            { id: 'bukti', jenis: 'bukti', satu: true, kad: ['HZ1', 'HZ3', 'KS2', 'AS1'], jawab: ['HZ3'] },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['had', 'bukan', 'lain'], jawab: ['had'], tulis: true },
          ],
        },
        {
          bahagian: [
            { id: 'profil', jenis: 'asing', kad: ['sulami', 'umarah', 'baca', 'ganti', 'kota'], bekas: TIGA, jawab: { sulami: ['asimPendek'], umarah: ['hamzahPendek'], baca: ['kisaiPendek'], ganti: ['kisaiPendek'], kota: TIGA }, lebih: ['kota'] },
            { id: 'sorok', jenis: 'tanda', kad: ['guru', 'kota', 'kunyah', 'imam'], jawab: ['guru', 'kunyah'] },
          ],
        },
      ],
    },
  },
}
export const { misi } = kandungan
