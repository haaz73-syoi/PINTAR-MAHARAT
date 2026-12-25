import type { Ambil, Benda, Cari, KandunganKota, Padan, Tekan, Tolak, V3 } from '../jenis'

/*
 * Basrah: "A Letter for Grandfather" (RAWI-Prompt, part 7). BS-1 The Two Names, BS-2 Four Places of
 * Study, BS-3 One City, Two Teachers. Structure only; the words are in src/content/misi/basrah.<language>.json.
 * Whether Ya'qub also recited to Abu 'Amr is left open, as the register has it (YQ3): never "impossible".
 */

/* ------------------------------------------------------------------ BS-1 */

/** Under the benches of the moored boat and in its box: the envelope with the wave seal. */
const diPerahu: Cari = {
  jenis: 'cari',
  latar: 'perahu',
  hias: [
    { id: 'kotak', m: 'peti', at: [0.62, 0, -0.2], r: -8, s: 0.72 },
    { id: 'gulungTali', m: 'gelendong', at: [-0.78, 0, 0.12], s: 1.5 },
  ],
  tempat: [
    { id: 'bangku-1', benda: { id: 'bangku1', m: 'bangku_sampan', at: [-0.45, 0, -0.12], r: 4 }, gerak: 'angkat', ke: [-0.02, 0, -0.26] },
    { id: 'bangku-2', benda: { id: 'bangku2', m: 'bangku_sampan', at: [0.13, 0, -0.1], r: -3, s: 0.92 }, gerak: 'angkat', ke: [0, 0, -0.27], isi: { id: 'sampulTok', m: 'sampul', at: [0.13, 0.003, -0.08], r: 12, k: 'ombak', w: '#e2cf9f' } },
    { id: 'kotakSimpan', benda: { id: 'tutup', m: 'peti_tutup', at: [0.606, 0.122, -0.304], r: -8, s: 0.72 }, gerak: 'tutup' },
  ],
  akhir: [{ id: 'profil', m: 'helai', at: [0.02, 0.004, 0.1], u: [0.38, 0.11], k: 'bingkai', t: 'yaqub', r: 2 }],
}

/** Three crates of dates stand in the way to the clerk's desk: push each onto a marked square. */
const alihPeti: Tolak = {
  jenis: 'tolak',
  petak: ['..o.o..', '.......', '.......', 'o......', '.......'],
  mula: [3, 4],
  peti: [[2, 2], [4, 2], [3, 3]],
}
const LACI = 1.7
const lemariKerani: Benda[] = [
  { id: 'almari', m: 'almari', at: [0, 0, -0.42], s: LACI },
  { id: 'timbun', m: 'kertas_timbun', at: [-0.2, 0.332 * LACI, -0.42], s: 1.05, r: 8 },
  { id: 'pelita', m: 'pelita', at: [0.24, 0.332 * LACI, -0.42], s: 1.3 },
  ...[1, 2, 3].map((i): Benda => ({ id: `lain${i}`, m: 'almari_laci', at: [(i % 2 ? 0.125 : -0.125) * LACI, (i < 2 ? 0.182 : 0.037) * LACI, -0.42], s: LACI })),
]
const bukaLaci: Tekan = {
  jenis: 'tekan',
  latar: 'bilik',
  hias: lemariKerani,
  titik: [{ id: 'laciKerani', at: [-0.125 * LACI, 0.25 * LACI, -0.15], benda: { id: 'laci', m: 'almari_laci', at: [-0.125 * LACI, 0.182 * LACI, -0.42], s: LACI }, gerak: 'laci', ke: [0, 0, 0.26] }],
  akhir: [{ id: 'slipKedua', m: 'helai', at: [0, 0.004, 0.34], u: [0.46, 0.2], k: 'bingkai', t: 'abuamr|syaikhBasrah' }],
}

/** Grandfather's seal is a wave: his tray has the same. */
const DULANG: [string, number][] = [['daun', -0.32], ['ombak', 0], ['bintang', 0.32]]
const dulangSurat: Padan = {
  jenis: 'padan',
  keping: [{ id: 'sampulTok', m: 'sampul', at: [0.02, 0, 0.24], s: 1.05, r: -7, k: 'ombak', w: '#e2cf9f' }],
  slot: DULANG.map(([k, x]) => ({ id: `dulang-${k}`, at: [x, 0.008, -0.05] as V3, terima: k === 'ombak' ? ['sampulTok'] : [], rupa: { id: `alas-${k}`, m: 'helai', at: [x, 0.003, -0.09] as V3, u: [0.27, 0.27] as [number, number], k: `bingkai,atas:${k}`, w: '#8a5a34' } })),
}

/* ------------------------------------------------------------------ BS-2 */

/** A study map folded into a square: the flap on top of the others opens first. */
const PETA: [number, number] = [0.34, 0.24]
const LIPAT: { id: string; at: V3; u: [number, number]; ke: V3 }[] = [
  { id: 'lipat-1', at: [0, 0.018, -PETA[1] / 4], u: [PETA[0], PETA[1] / 2], ke: [0, -0.012, -PETA[1] / 2] },
  { id: 'lipat-2', at: [0, 0.015, PETA[1] / 4], u: [PETA[0], PETA[1] / 2], ke: [0, -0.009, PETA[1] / 2] },
  { id: 'lipat-3', at: [-PETA[0] / 4, 0.01, 0], u: [PETA[0] / 2, PETA[1]], ke: [-PETA[0] / 2, -0.004, 0] },
  { id: 'lipat-4', at: [PETA[0] / 4, 0.007, 0], u: [PETA[0] / 2, PETA[1]], ke: [PETA[0] / 2, -0.001, 0] },
]
const petaTengah: Benda = { id: 'peta', m: 'helai', at: [0, 0.003, 0], u: PETA, k: 'peta,datar', w: '#e6d4a9' }
const bukaPeta: Tekan = {
  jenis: 'tekan',
  tertib: true,
  hias: [petaTengah],
  titik: LIPAT.map((l) => ({ id: l.id, at: [l.at[0] * 0.7, l.at[1] + 0.008, l.at[2] * 0.7] as V3, benda: { id: `daun-${l.id}`, m: 'helai', at: l.at, u: l.u, k: 'tua', w: '#dcc695' }, gerak: 'buka' as const, ke: l.ke })),
}
const TEPI: [string, number, number][] = [['1', 0, -0.19], ['2', 0, 0.19], ['3', -0.27, 0], ['4', 0.27, 0]]
const tindihPeta: Padan = {
  jenis: 'padan',
  hias: [petaTengah, ...LIPAT.map((l): Benda => ({ id: `rata-${l.id}`, m: 'helai', at: [l.at[0] + l.ke[0], 0.003, l.at[2] + l.ke[2]], u: l.u, k: 'tua,datar', w: '#dcc695' }))],
  keping: TEPI.map(([n], i) => ({ id: `pemberat-${n}`, m: 'pemberat', at: [i < 2 ? -0.5 : 0.5, 0, i % 2 ? 0.17 : -0.12] as V3, s: 1.15 })),
  slot: TEPI.map(([n, x, z]) => ({ id: `lipatan-${n}`, at: [x, 0.006, z] as V3, terima: TEPI.map(([m]) => `pemberat-${m}`), rupa: { id: `tempat-${n}`, m: 'rangka', at: [x, 0.0058, z] as V3, u: [0.085, 0.085] as [number, number], k: 'bulat' } })),
  akhir: [
    { id: 'nama', m: 'helai', at: [0, 0.007, 0], u: [0.28, 0.09], k: 'bingkai', t: 'abuamr', w: '#f3e8c8' },
    ...([['kotaMadinah', 0.11, -0.17], ['kotaKufah', -0.11, 0.17], ['kotaMakkah', -0.255, 0.075], ['kotaBasrah', 0.255, 0.075]] as const).map(([t, x, z]): Benda => ({ id: `kota-${t}`, m: 'helai', at: [x, 0.0065, z], u: [0.115, 0.05], t, w: '#fbf4dc' })),
  ],
}

/** An old book on two supports, with a paper window over each teacher's name. */
const BUKU: V3 = [0, 0.05, -0.02]
const kitabLama = (id: string): Benda[] => [
  { id: `${id}-kulit`, m: 'helai', at: [0, BUKU[1] - 0.003, BUKU[2]], u: [0.68, 0.38], k: 'bingkai,emas,datar', w: '#5f3a22' },
  { id: `${id}-kiri`, m: 'helai', at: [-0.158, BUKU[1], BUKU[2]], u: [0.31, 0.34], k: 'baris,tajuk', w: '#ecdcb4' },
  { id: `${id}-kanan`, m: 'helai', at: [0.158, BUKU[1], BUKU[2]], u: [0.31, 0.34], k: 'baris,tajuk', w: '#ecdcb4' },
]
const sokongKulit: Padan = {
  jenis: 'padan',
  hias: kitabLama('buku'),
  keping: [
    { id: 'penyokong-1', m: 'pasak', at: [-0.17, 0, 0.3], s: 0.68 },
    { id: 'penyokong-2', m: 'pasak', at: [0.17, 0, 0.3], s: 0.68 },
  ],
  slot: [-0.35, 0.35].map((x, i) => ({ id: `sisi-${i + 1}`, at: [x, 0, 0.04] as V3, terima: ['penyokong-1', 'penyokong-2'], rupa: { id: `tapak${i}`, m: 'rangka', at: [x, 0.0015, 0.04] as V3, u: [0.1, 0.1] as [number, number], k: 'bulat' } })),
}
const TINGKAP: [number, string][] = [[-0.158, 'ibnkathir'], [0.158, 'sallam']]
const duaTingkap: Tekan = {
  jenis: 'tekan',
  hias: [
    ...kitabLama('buku'),
    ...[-0.35, 0.35].map((x, i): Benda => ({ id: `tiang${i}`, m: 'pasak', at: [x, 0, 0.04], s: 0.68 })),
    ...TINGKAP.map(([x, t], i): Benda => ({ id: `nama${i}`, m: 'helai', at: [x, BUKU[1] + 0.003, 0.01], u: [0.25, 0.09], k: 'bingkai', t, w: '#f6edd0' })),
  ],
  titik: TINGKAP.map(([x], i) => ({ id: `tingkap-${i + 1}`, at: [x, BUKU[1] + 0.014, 0.01] as V3, benda: { id: `daunTingkap${i}`, m: 'helai', at: [x, BUKU[1] + 0.007, 0.01] as V3, u: [0.26, 0.1] as [number, number], k: 'tanda', w: '#d9c08a' }, gerak: 'buka' as const, ke: [0, 0.002, -0.1] as V3 })),
}

/** Four stamp handles go back on the bases of their own shape. */
const CAP: [string, number, number][] = [['bintang', -0.3, 0.1], ['bulat', -0.1, -0.3], ['petak', 0.1, 0.3], ['tiga', 0.3, -0.1]]
const capPeta: Padan = {
  jenis: 'padan',
  keping: CAP.map(([k, , x]) => ({ id: `pemegang-${k}`, m: `cap_pemegang_${k}`, at: [x, 0, 0.2] as V3, s: 1.25 })),
  slot: CAP.map(([k, x]) => ({ id: `tapak-${k}`, at: [x, 0.0215 * 1.25, -0.08] as V3, terima: [`pemegang-${k}`], rupa: { id: `kaki-${k}`, m: `cap_tapak_${k}`, at: [x, 0, -0.08] as V3, s: 1.25 } })),
}

/* ------------------------------------------------------------------ BS-3 */

/** The wind has been at the copyist's stall: a sleeve and two pages, somewhere under his things. */
const ditiupAngin: Cari = {
  jenis: 'cari',
  latar: 'pasir',
  hias: [
    { id: 'petiGerai', m: 'peti_kayu', at: [-0.62, 0, -0.34], r: 12 },
    { id: 'kertasGerai', m: 'kertas_timbun', at: [-0.62, 0.3, -0.34], r: 24 },
    { id: 'gulung', m: 'tikar_gulung', at: [0.05, 0, -0.44], r: 3, s: 0.9 },
  ],
  tempat: [
    { id: 'tirai', benda: { id: 'kainTirai', m: 'kain_lipat', at: [-0.27, 0, -0.1], r: 16, s: 1.15, w: '#8c3a24' }, gerak: 'angkat', ke: [-0.06, 0, -0.24], isi: { id: 'halaman-1', m: 'helai', at: [-0.27, 0.003, -0.08], u: [0.17, 0.22], k: 'baris,tajuk', r: 10 } },
    { id: 'bakulKertas', benda: { id: 'bakulKertas', m: 'bakul', at: [0.12, 0, -0.14], s: 0.95 }, gerak: 'geser', ke: [0.05, 0, -0.24], isi: { id: 'sarungNota', m: 'sampul', at: [0.12, 0.002, -0.1], r: -14, w: '#e2cf9f' } },
    { id: 'bungkusan', benda: { id: 'bungkusan', m: 'bungkus', at: [0.48, 0, -0.08], s: 1.3, r: -20, w: '#a88a5c' }, gerak: 'geser', ke: [0.08, 0, -0.22], isi: { id: 'halaman-2', m: 'helai', at: [0.47, 0.003, -0.06], u: [0.17, 0.22], k: 'baris,tanda', r: -16 } },
    { id: 'balang', benda: { id: 'balang', m: 'balang', at: [-0.5, 0, 0.06], s: 1.05 }, gerak: 'angkat', ke: [-0.13, 0, 0.06] },
  ],
}

/** Two extracts, each in the reading frame that carries its sign, side by side. */
const RANGKA: [string, number, string][] = [['bulat', -0.235, 'yaqub|sallam'], ['bintang', 0.235, 'yaqub|sallam']]
const duaPetikan: Padan = {
  jenis: 'padan',
  hias: RANGKA.map(([k, x]): Benda => ({ id: `tab-${k}`, m: 'helai', at: [x, 0.003, -0.285], u: [0.1, 0.06], k: `tengah:${k}`, w: '#e8d29a' })),
  keping: [
    { id: 'petikan-bintang', m: 'helai', at: [-0.24, 0.004, 0.27], u: [0.32, 0.22], k: 'baris,atas:bintang', r: 7, w: '#eadbb0' },
    { id: 'petikan-bulat', m: 'helai', at: [0.24, 0.004, 0.27], u: [0.32, 0.22], k: 'baris,atas:bulat', r: -6, w: '#f0e4c2' },
  ],
  slot: RANGKA.map(([k, x]) => ({ id: `bingkai-${k}`, at: [x, 0.006, -0.09] as V3, terima: [`petikan-${k}`], rupa: { id: `kayu-${k}`, m: 'bingkai', at: [x, 0, -0.09] as V3 } })),
  akhir: RANGKA.map(([k, x, t]): Benda => ({ id: `baca-${k}`, m: 'helai', at: [x, 0.013, -0.05], u: [0.27, 0.11], k: 'bingkai', t, w: '#f6edd0' })),
}

/** The teacher's order at al-Mirbad: a clean envelope and one stick of wax, paid for. */
const sampulLilin: Ambil = {
  jenis: 'ambil',
  hias: [{ id: 'timbunSampul', m: 'kertas_timbun', at: [-0.46, 0, -0.14], s: 0.62 }],
  barang: [
    { id: 'sampulBersih', m: 'sampul', at: [-0.46, 0.0195, -0.14], s: 0.92, r: 8 },
    { id: 'lilinMeterai', m: 'lilin_batang', at: [-0.22, 0, -0.15], s: 1.35, r: 62 },
    { id: 'dakwat', m: 'dakwat', at: [0.22, 0, -0.14], s: 1.35 },
    { id: 'pena', m: 'pena', at: [0.44, 0, -0.14], s: 1.05, r: 74 },
  ],
  senarai: { sampulBersih: 1, lilinMeterai: 1 },
}

/* ------------------------------------------------------------------ the three missions */

const CAP4 = CAP.map(([k]) => `cap-${k}`)
const EMPAT = ['madinah', 'kufah', 'makkah', 'basrah']

const kandungan: KandunganKota = {
  misi: {
    'BS-1': {
      a: { siapa: 'BS1', peringkat: [diPerahu], bukti: ['YQ1'] },
      b: { siapa: 'BS2', peringkat: [alihPeti, bukaLaci], bukti: ['AM3'] },
      bantu: { peringkat: [dulangSurat] },
      ajar: ['YQ1', 'AM3'],
      tasmi: [
        { bahagian: [{ id: 'nama', jenis: 'isi', jubin: ['makki', 'hadrami', 'yahsubi'], ruang: { 1: ['hadrami'] } }] },
        {
          bahagian: [
            { id: 'gelaran', jenis: 'isi', jubin: ['belajar', 'makkah', 'mengajar', 'basrah', 'niaga'], ruang: { 1: ['mengajar'], 2: ['basrah'] } },
            { id: 'maksud', jenis: 'pilih', satu: true, kad: ['tua', 'satu', 'guru'], jawab: ['guru'], tulis: true },
          ],
        },
      ],
    },
    'BS-2': {
      a: { siapa: 'BS3', peringkat: [bukaPeta, tindihPeta], bukti: ['AM1'] },
      b: { siapa: 'BS4', peringkat: [sokongKulit, duaTingkap], bukti: ['AM2', 'YQ2'] },
      bantu: { peringkat: [capPeta] },
      ajar: ['AM1', 'AM2', 'YQ2', 'AM3', 'YQ1'],
      tasmi: [
        { bahagian: [{ id: 'cap', jenis: 'peta', satu: true, kad: CAP4, bekas: ['madinah', 'kufah', 'makkah', 'basrah', 'damsyik', 'fustat'], jawab: Object.fromEntries(CAP4.map((k) => [k, EMPAT])) }] },
        {
          bahagian: [
            {
              id: 'tindih',
              jenis: 'asing',
              kad: ['mengajar', 'sallamG', 'nahu', 'ibnkathirG', 'hadrami'],
              bekas: ['abuamrSahaja', 'kongsi', 'yaqubSahaja'],
              jawab: { mengajar: ['kongsi'], sallamG: ['yaqubSahaja'], nahu: ['abuamrSahaja'], ibnkathirG: ['abuamrSahaja'], hadrami: ['yaqubSahaja'] },
            },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['guruSama', 'kota', 'orangSama'], jawab: ['kota'], tulis: true },
          ],
        },
      ],
    },
    'BS-3': {
      a: { siapa: 'BS5', peringkat: [ditiupAngin], bukti: ['YQ3'] },
      b: { siapa: 'BS6', peringkat: [duaPetikan], bukti: ['YQ2', 'AM2'] },
      bantu: { di: 'BS5', peringkat: [sampulLilin] },
      ajar: ['YQ2', 'YQ3', 'AM2', 'AM3', 'YQ1'],
      tasmi: [
        {
          bahagian: [
            {
              id: 'neraca',
              jenis: 'asing',
              kad: ['sekota', 'sallamBaca', 'terus', 'ibnkathirBaca'],
              bekas: ['jelas', 'syarat', 'sangka'],
              jawab: { sallamBaca: ['jelas'], ibnkathirBaca: ['jelas'], terus: ['syarat'], sekota: ['sangka'] },
            },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['mustahil', 'betul', 'cukup'], jawab: ['betul'], tulis: true },
          ],
        },
        {
          bahagian: [
            {
              id: 'surat',
              jenis: 'halaman',
              rupa: 'surat',
              tajuk: ['satuGuru', 'duaGuru', 'bezakan'],
              tajukBetul: ['duaGuru', 'bezakan'],
              isi: ['yaqubSallam', 'pasti', 'dua', 'abuamrIbnkathir', 'mustahil', 'yaqubHadrami', 'abuamrNahu'],
              wajib: [['dua'], ['abuamrIbnkathir', 'abuamrNahu'], ['yaqubSallam', 'yaqubHadrami']],
              salah: ['pasti', 'mustahil'],
              tulis: true,
            },
          ],
        },
      ],
    },
  },
}
export const { misi } = kandungan
