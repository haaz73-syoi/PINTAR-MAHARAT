import type { Ambil, Benda, Cari, Geser, Gosok, KandunganKota, Padan, Tekan, V3 } from '../jenis'

/*
 * Damascus: "A Message from the Hills" (RAWI-Prompt, part 8). DS-1 The Reader of al-Sham, DS-2 Two Pupils
 * in the Margin, DS-3 The Village Teaching Board. Structure only; the words are in
 * src/content/misi/damsyik.<language>.json. A list of pupils is not a chain: only what the entry says is drawn.
 */

/* ------------------------------------------------------------------ DS-1 */

/** Three volumes, each at home in one fitted case: by its size and by its sign. */
const JILID: { k: string; m: string; x: number; s: number; dari: V3; r: number }[] = [
  { k: 'daun', m: 'kitab_kecil', x: -0.34, s: 0.55, dari: [0.02, 0, 0.27], r: -14 },
  { k: 'bintang', m: 'kitab_tebal', x: 0, s: 0.86, dari: [0.32, 0, 0.25], r: 11 },
  { k: 'ombak', m: 'kitab', x: 0.34, s: 0.78, dari: [-0.3, 0, 0.26], r: 8 },
]
const tigaJilid: Padan = {
  jenis: 'padan',
  hias: JILID.map(({ k, x, s }): Benda => ({ id: `tanda-${k}`, m: 'helai', at: [x, 0.002, -0.12 + s * 0.18 + 0.045], u: [0.12, 0.06], k: `tengah:${k}`, w: '#e8d29a' })),
  keping: JILID.map(({ k, m, dari, r }) => ({ id: `jilid-${k}`, m, at: dari, r, k })),
  slot: JILID.map(({ k, x, s }) => ({ id: `kotak-${k}`, at: [x, 0.02 * s, -0.12] as V3, terima: [`jilid-${k}`], rupa: { id: `kes-${k}`, m: 'kes', at: [x, 0, -0.12] as V3, r: 90, s } })),
  akhir: [{ id: 'profil', m: 'helai', at: [0, 0.004, 0.27], u: [0.42, 0.12], k: 'bingkai', t: 'ibnamir' }],
}

/** The notebook's ribbon has wound itself round two branches: undone from its loose end. */
const LILIT: V3[] = [[0.38, 0.03, 0.13], [0.2, 0.035, 0.05], [0.04, 0.035, 0.12], [-0.1, 0.035, -0.05], [-0.25, 0.035, -0.13]]
const bukaLilitan: Tekan = {
  jenis: 'tekan',
  tertib: true,
  hias: [
    { id: 'dahan1', m: 'dahan', at: [0.13, 0, 0.09], r: 12, s: 1.25 },
    { id: 'dahan2', m: 'dahan', at: [-0.17, 0, -0.09], r: -154, s: 1.2 },
    { id: 'bukuNota', m: 'kitab', at: [-0.47, 0, -0.2], r: 14, s: 0.95 },
  ],
  titik: LILIT.map((at, i) => ({ id: `lilit-${i + 1}`, at })),
  tali: { w: '#a4532f', lepas: true, mula: [-0.42, 0.036, -0.18] },
  akhir: [{ id: 'tajuk', m: 'helai', at: [0.02, 0.05, 0.02], u: [0.46, 0.2], k: 'bingkai', t: 'ibnamir|imamSyam' }],
}

/** The children's slate: wiped clean of its chalk, then stood on its two feet. */
const lapBatu: Gosok = {
  jenis: 'gosok',
  hias: [{ id: 'bingkaiBatu', m: 'batu_tulis', at: [0, 0, -0.03], s: 1.5 }],
  helai: { id: 'batu', m: 'helai', at: [0, 0.0128, -0.03], u: [0.442, 0.306], w: '#465054' },
  petak: [8, 6],
  alat: 'kain_lipat',
  kotor: 'kapur,debu',
}
const kakiBatu: Padan = {
  jenis: 'padan',
  hias: [{ id: 'batuBersih', m: 'batu_tulis', at: [0, 0.012, -0.08], s: 1.5 }],
  keping: [
    { id: 'kaki-1', m: 'batu_tulis_kaki', at: [-0.2, 0, 0.3], r: 40, s: 1.5 },
    { id: 'kaki-2', m: 'batu_tulis_kaki', at: [0.2, 0, 0.3], r: -35, s: 1.5 },
  ],
  slot: [-0.17, 0.17].map((x, i) => ({ id: `bucuBatu-${i + 1}`, at: [x, 0.004, 0.13] as V3, terima: ['kaki-1', 'kaki-2'], rupa: { id: `ruangKaki${i}`, m: 'rangka', at: [x, 0.002, 0.13] as V3, u: [0.1, 0.1] as [number, number], k: 'kotak' } })),
}

/* ------------------------------------------------------------------ DS-2 */

/** Dropped somewhere by the water jar: the clasp of the dispatch pouch. */
const cariKancing: Cari = {
  jenis: 'cari',
  latar: 'pasir',
  hias: [
    { id: 'beg', m: 'beg_sandang', at: [0.56, 0, -0.32], r: -14, s: 1.05 },
    { id: 'air', m: 'bekas_air', at: [-0.58, 0, -0.36], s: 0.9 },
  ],
  tempat: [
    { id: 'balang-1', benda: { id: 'balang1', m: 'balang', at: [-0.3, 0, -0.08], s: 1.25 }, gerak: 'geser', ke: [-0.12, 0, -0.14] },
    { id: 'balang-2', benda: { id: 'balang2', m: 'balang', at: [0.02, 0, -0.14], s: 1.45, r: 40 }, gerak: 'geser', ke: [0.04, 0, -0.22], isi: { id: 'kancing', m: 'kancing', at: [0.02, 0.003, -0.12], r: 22, s: 1.25 } },
    { id: 'kainPengutus', benda: { id: 'kain', m: 'kain_lipat', at: [0.36, 0, -0.02], r: -18, s: 0.95, w: '#4d6a4a' }, gerak: 'angkat', ke: [0.08, 0, -0.18] },
  ],
}
const pasangKancing: Padan = {
  jenis: 'padan',
  hias: [
    { id: 'beg', m: 'beg_sandang', at: [0, 0, -0.1], s: 1.35 },
    { id: 'tapakKancing', m: 'helai', at: [0, 0.003, 0.18], u: [0.2, 0.12], k: 'bingkai,datar', w: '#8a5a34' },
    { id: 'mata', m: 'kancing_mata', at: [0, 0.004, 0.18], s: 1.6 },
  ],
  keping: [{ id: 'kancing', m: 'kancing', at: [0.34, 0, 0.2], r: 30, s: 1.6 }],
  slot: [{ id: 'mataKancing', at: [0, 0.008, 0.18], terima: ['kancing'], rupa: { id: 'ruangKancing', m: 'rangka', at: [0, 0.0045, 0.18], u: [0.13, 0.08], k: 'kotak' } }],
  akhir: [{ id: 'jalurPertama', m: 'helai', at: [0, 0.012, 0.3], u: [0.42, 0.13], k: 'bingkai', t: 'yahya', w: '#f3e8c8' }],
}

/** The illustrated margin of the entry, read through a wooden window; a flap hides one line. */
const TEPIAN: V3 = [-0.23, 0, -0.03]
const halamanJidar: Benda[] = [
  { id: 'halamanBesar', m: 'helai', at: [0, 0.003, -0.03], u: [0.92, 0.46], k: 'baris,tajuk,bingkai,sudut:daun', w: '#ecdcb4' },
  { id: 'jidar', m: 'helai', at: [TEPIAN[0], 0.0045, TEPIAN[2]], u: [0.33, 0.23], k: 'bingkai,sudut:bintang', w: '#e6cf98' },
]
const luncurTingkap: Geser = {
  jenis: 'geser',
  hias: halamanJidar,
  benda: [{ id: 'tingkapKayu', benda: { id: 'bingkai', m: 'bingkai', at: [0.24, 0.005, 0.02] }, dari: [0.24, 0.005, 0.02], ke: [TEPIAN[0], 0.005, 0.02], mula: 0, sasar: 1, lintang: { ke: [0, 0, TEPIAN[2] - 0.02], mula: 0, sasar: 1 } }],
}
const bukaKelepak: Tekan = {
  jenis: 'tekan',
  hias: [
    ...halamanJidar,
    { id: 'baris', m: 'helai', at: [TEPIAN[0], 0.006, TEPIAN[2]], u: [0.31, 0.12], k: 'bingkai', t: 'saudara', w: '#f6edd0' },
    { id: 'bingkai', m: 'bingkai', at: [TEPIAN[0], 0.007, TEPIAN[2]] },
  ],
  titik: [{ id: 'kelepak', at: [TEPIAN[0], 0.016, TEPIAN[2]], benda: { id: 'daunKelepak', m: 'helai', at: [TEPIAN[0], 0.011, TEPIAN[2]], u: [0.32, 0.15], k: 'tua,tengah:daun', w: '#d8bf86' }, gerak: 'buka', ke: [0, 0.012, -0.15] }],
}

/** The supply tray: of four ribbons, the striped one and the dotted one. */
const REBEN: [string, string, string, number][] = [['belang', 'belang', '#2f7a53', -0.36], ['polos', 'polos', '#a4482e', -0.12], ['titik', 'titik', '#3f5f94', 0.12], ['polosHijau', 'polos', '#5d6b3a', 0.36]]
const duaReben: Ambil = {
  jenis: 'ambil',
  percuma: true,
  hias: [{ id: 'dulang', m: 'dulang', at: [0, 0, -0.14], s: 1.72 }],
  barang: REBEN.map(([id, k, w, x], i) => ({ id: `reben-${id}`, m: 'jalur', at: [x, 0.03, -0.14] as V3, r: i % 2 ? 82 : 98, k, u: [0.24, 0.05] as [number, number], w })),
  senarai: { 'reben-belang': 1, 'reben-titik': 1 },
}

/* ------------------------------------------------------------------ DS-3 */

/** The children's sketch goes dry over the water: into a sleeve, and both corner tabs over its mouth. */
const SARUNG: V3 = [0, 0.004, -0.06]
const sarungLakaran: Benda = { id: 'sarung', m: 'helai', at: SARUNG, u: [0.54, 0.36], k: 'bingkai', w: '#b98a55' }
const masukLakaran: Padan = {
  jenis: 'padan',
  hias: [{ id: 'percik', m: 'bekas_air', at: [0.62, 0, -0.3], s: 0.9 }],
  keping: [{ id: 'lakaran', m: 'helai', at: [-0.1, 0.004, 0.31], u: [0.4, 0.26], k: 'lipat,tajuk', r: 9, w: '#f1e6c8' }],
  slot: [
    { id: 'sarungLakaran', at: [SARUNG[0], 0.008, SARUNG[2]], terima: ['lakaran'], rupa: sarungLakaran },
    { id: 'sarungBasah', at: [-0.6, 0.008, SARUNG[2]], terima: [], rupa: { id: 'basah', m: 'helai', at: [-0.6, 0.004, SARUNG[2]], u: [0.42, 0.32], k: 'bingkai,basah', w: '#a57a4a', r: -6 } },
  ],
}
const lipatPenjuru: Tekan = {
  jenis: 'tekan',
  hias: [sarungLakaran, { id: 'lakaran', m: 'helai', at: [SARUNG[0], 0.0065, SARUNG[2]], u: [0.4, 0.26], k: 'lipat,tajuk', w: '#f1e6c8' }],
  titik: [-1, 1].map((s, i) => ({ id: `penjuru-${i + 1}`, at: [s * 0.36, 0.016, SARUNG[2]] as V3, benda: { id: `tab${i}`, m: 'helai', at: [s * 0.36, 0.006, SARUNG[2]] as V3, u: [0.16, 0.3] as [number, number], k: 'tua', w: '#c79a63' }, gerak: 'buka' as const, ke: [-s * 0.16, 0.006, 0] as V3 })),
  akhir: [{ id: 'senaraiMurid', m: 'helai', at: [0, 0.02, 0.25], u: [0.4, 0.23], k: 'bingkai', t: 'ibnamir|yahya|saudara', w: '#f3e8c8' }],
}

/** Two pegs among the shavings of the workbench; then the source strips go up by their edge marks. */
const duaPasak: Cari = {
  jenis: 'cari',
  hias: [
    { id: 'papanAnak', m: 'helai', at: [0.02, 0.002, -0.38], u: [0.8, 0.16], k: 'bingkai,datar', w: '#7a5230' },
    { id: 'pembaris', m: 'pembaris', at: [0.52, 0, 0.1], r: 64 },
  ],
  tempat: [
    { id: 'kainKerja', benda: { id: 'kainKerja', m: 'kain_lipat', at: [-0.38, 0, -0.06], r: 14, s: 0.95, w: '#6a7f8c' }, gerak: 'angkat', ke: [-0.1, 0, -0.16], isi: { id: 'pasak-1', m: 'pasak', at: [-0.38, 0, -0.04], s: 1.3 } },
    { id: 'kotakPaku', benda: { id: 'kotakPaku', m: 'peti_kayu', at: [-0.06, 0, -0.1], s: 0.62, r: -9 }, gerak: 'geser', ke: [0.02, 0, -0.18] },
    { id: 'timbunKertas', benda: { id: 'timbun', m: 'kertas_timbun', at: [0.26, 0, -0.08], r: 12, s: 0.95 }, gerak: 'geser', ke: [0.06, 0, -0.18], isi: { id: 'pasak-2', m: 'pasak', at: [0.26, 0, -0.06], s: 1.3 } },
  ],
}
const JALUR: [string, number, string, string][] = [['tiga', -0.155, 'yahya', '#efe0b8'], ['bulat', 0.005, 'saudara', '#efe0b8']]
const pasangJalur: Padan = {
  jenis: 'padan',
  hias: [
    { id: 'papan', m: 'helai', at: [0, 0.002, -0.08], u: [0.92, 0.42], k: 'bingkai,datar', w: '#7a5230' },
    ...JALUR.map(([k, z]): Benda => ({ id: `tepi-${k}`, m: 'helai', at: [-0.38, 0.004, z], u: [0.1, 0.1], k: `tengah:${k}`, w: '#e8d29a' })),
    ...[-0.43, 0.43].map((x, i): Benda => ({ id: `pasak${i}`, m: 'pasak', at: [x, 0.002, -0.265], s: 1.2 })),
  ],
  keping: [
    { id: 'jalurSumber-bulat', m: 'helai', at: [-0.26, 0.004, 0.25], u: [0.42, 0.11], k: 'baris,kiri:bulat', r: 5 },
    { id: 'jalurSumber-tiga', m: 'helai', at: [0.26, 0.004, 0.26], u: [0.42, 0.11], k: 'baris,kiri:tiga', r: -6 },
  ],
  slot: JALUR.map(([k, z]) => ({ id: `tepiPapan-${k}`, at: [0.02, 0.007, z] as V3, terima: [`jalurSumber-${k}`], rupa: { id: `ruang-${k}`, m: 'rangka', at: [0.02, 0.0045, z] as V3, u: [0.44, 0.125] as [number, number], k: 'kotak' } })),
  akhir: JALUR.map(([k, z, t, w]): Benda => ({ id: `nama-${k}`, m: 'helai', at: [0.06, 0.01, z], u: [0.3, 0.095], t, w })),
}

/** Two corner braces have come loose: turned until they hug the corner, then pegged from behind. */
const PENDAKAP: { id: string; at: V3; dari: V3; r: number }[] = [
  { id: 'pendakap-1', at: [-0.36, 0.006, 0.09], dari: [-0.26, 0, 0.29], r: 0 },
  { id: 'pendakap-2', at: [0.36, 0.006, 0.09], dari: [0.26, 0, 0.29], r: 90 },
]
const papanBelakang: Benda[] = [
  { id: 'belakang', m: 'helai', at: [0, 0.003, -0.08], u: [0.86, 0.44], k: 'bingkai,anyam,datar', w: '#8a6238' },
]
const putarPendakap: Padan = {
  jenis: 'padan',
  hias: papanBelakang,
  keping: PENDAKAP.map(({ id, dari, r }) => ({ id, m: 'siku', at: dari, r, s: 1.5 })),
  slot: PENDAKAP.map(({ id, at, r }, i) => ({ id: `bucuPapan-${i + 1}`, at, r, terima: [id], rupa: { id: `sudut${i}`, m: 'rangka', at: [at[0] + (r ? -0.064 : 0.064), 0.0045, at[2] - 0.064] as V3, u: [0.14, 0.14] as [number, number], k: 'kotak' } })),
  putar: { 'pendakap-1': 3, 'pendakap-2': 2 },
}
const pakuBelakang: Tekan = {
  jenis: 'tekan',
  hias: [...papanBelakang, ...PENDAKAP.map(({ id, at, r }): Benda => ({ id: `d-${id}`, m: 'siku', at, r, s: 1.5 }))],
  titik: PENDAKAP.map(({ at, r }, i) => {
    const [x, z] = [at[0] + (r ? -0.018 : 0.018), at[2] - 0.018]
    return { id: `paku-${i + 1}`, at: [x, 0.085, z] as V3, benda: { id: `pasak${i}`, m: 'pasak', at: [x, 0.05, z] as V3, s: 0.62 }, gerak: 'geser' as const, ke: [0, -0.036, 0] as V3 }
  }),
}

/* ------------------------------------------------------------------ the three missions */

const DUA_CABANG = ['ibnamir>yahya:ajar', 'ibnamir>saudara:ajar']

const kandungan: KandunganKota = {
  misi: {
    'DS-1': {
      a: { siapa: 'DS1', peringkat: [tigaJilid], bukti: ['IA1'] },
      b: { siapa: 'DS2', peringkat: [bukaLilitan], bukti: ['IA1'] },
      bantu: { peringkat: [lapBatu, kakiBatu] },
      ajar: ['IA1'],
      tasmi: [
        { bahagian: [{ id: 'negeri', jenis: 'pasang', satu: true, kad: ['mesir', 'syam', 'hijaz'], bekas: ['ibnamir'], jawab: { syam: ['ibnamir'] }, lebih: ['mesir', 'hijaz'] }] },
        {
          bahagian: [
            { id: 'ayat', jenis: 'isi', jubin: ['bacaan', 'ibnamirPendek', 'niaga', 'syam', 'mesir'], ruang: { 1: ['syam'], 2: ['ibnamirPendek'], 3: ['bacaan'] } },
            { id: 'maksud', jenis: 'pilih', satu: true, kad: ['gabenor', 'ajar', 'pertama'], jawab: ['ajar'], tulis: true },
          ],
        },
      ],
    },
    'DS-2': {
      a: { siapa: 'DS3', peringkat: [cariKancing, pasangKancing], bukti: ['IA4'] },
      b: { siapa: 'DS4', peringkat: [luncurTingkap, bukaKelepak], bukti: ['IA5'] },
      bantu: { peringkat: [duaReben] },
      ajar: ['IA4', 'IA5'],
      tasmi: [
        { bahagian: [{ id: 'pokok', jenis: 'rajah', kad: ['yahya', 'ibnamir', 'saudara'], garis: ['ajar'], jawab: DUA_CABANG }] },
        {
          bahagian: [
            { id: 'lapis', jenis: 'rajah', kad: ['yahya', 'ibnamir', 'saudara'], garis: ['kerabat'], jawab: [...DUA_CABANG, 'ibnamir>saudara:kerabat'], mula: DUA_CABANG },
            { id: 'kata', jenis: 'garis', teks: [{ id: 'keluarga', frasa: 4, jawab: [1] }, { id: 'belajar', frasa: 4, jawab: [2] }] },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['samaSahaja', 'berbeza', 'semuaSaudara'], jawab: ['berbeza'], tulis: true },
          ],
        },
      ],
    },
    'DS-3': {
      a: { siapa: 'DS5', peringkat: [masukLakaran, lipatPenjuru], bukti: ['IA4', 'IA5'] },
      b: { siapa: 'DS1', peringkat: [duaPasak, pasangJalur], bukti: ['IA1', 'IA4', 'IA5'] },
      bantu: { peringkat: [putarPendakap, pakuBelakang] },
      ajar: ['IA4', 'IA5', 'IA1'],
      tasmi: [
        {
          bahagian: [
            { id: 'rantai', jenis: 'tanda', satu: true, kad: ['ibnamirYahya', 'yahyaSaudara', 'ibnamirSaudara'], jawab: ['yahyaSaudara'] },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['susunan', 'saudara', 'tiada'], jawab: ['susunan'], tulis: true },
          ],
        },
        {
          bahagian: [
            { id: 'cabang', jenis: 'rajah', kad: ['saudara', 'yahya', 'ibnamir'], garis: ['ajar'], jawab: DUA_CABANG },
            {
              id: 'poster',
              jenis: 'halaman',
              rupa: 'poster',
              tajuk: ['rantaian', 'satuGuru', 'cabangSyam'],
              tajukBetul: ['satuGuru', 'cabangSyam'],
              isi: ['muridYahya', 'panahKeluarga', 'imam', 'yahyaMengajar', 'muridSaudara', 'panahAjar', 'panahDaripada'],
              wajib: [['imam'], ['muridYahya'], ['muridSaudara'], ['panahAjar', 'panahDaripada']],
              salah: ['yahyaMengajar', 'panahKeluarga'],
              tulis: true,
            },
          ],
        },
      ],
    },
  },
}
export const { misi } = kandungan
