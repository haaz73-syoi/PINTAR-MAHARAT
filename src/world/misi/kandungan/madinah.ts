import type { Ambil, Benda, Cari, Geser, Gosok, KandunganKota, Padan, Tekan, V3 } from '../jenis'
import { pusatCebis } from '../meja/bentuk'

/*
 * Madinah: "The Missing Links" (RAWI-Prompt, part 5). MD-1 The Faded Name, MD-2 Two Readers Named 'Isa,
 * MD-3 The Missing Teacher. Structure only; the words are in src/content/misi/madinah.<language>.json.
 */

/* ------------------------------------------------------------------ MD-1 */

/** The manuscript keeper's store room: a pen under a cloth, a key behind a basket, a spool in a low drawer. */
const LEMARI: V3 = [0.02, 0, -0.62]
const S = 1.45
const laci = (kiri: boolean, atas: boolean): V3 => [LEMARI[0] + (kiri ? -0.125 : 0.125) * S, (atas ? 0.182 : 0.037) * S, LEMARI[2]]
const stor: Cari = {
  jenis: 'cari',
  latar: 'bilik',
  hias: [
    { id: 'meja', m: 'meja_tulis', at: [-0.86, 0, -0.42] },
    { id: 'pelita', m: 'pelita', at: [-1.2, 0.3, -0.5], s: 1.3 },
    { id: 'gulungan', m: 'kertas_gulung', at: [-0.62, 0.3, -0.52], r: 18 },
    { id: 'almari', m: 'almari', at: LEMARI, s: S },
    { id: 'timbun', m: 'kitab_tebal', at: [-0.24, 0.482, -0.62], r: 90 },
    { id: 'karung', m: 'bungkus', at: [0.62, 0, -0.62], s: 1.7, r: 12 },
  ],
  tempat: [
    { id: 'kain', benda: { id: 'kain', m: 'kain_lipat', at: [-0.9, 0.302, -0.38], r: 8, s: 1.15 }, gerak: 'angkat', ke: [0.36, 0, 0.02], isi: { id: 'pena', m: 'pena', at: [-0.9, 0.304, -0.38], r: 24, s: 1.35 } },
    { id: 'bakul', benda: { id: 'bakul', m: 'bakul', at: [0.98, 0, -0.32], s: 1.25 }, gerak: 'geser', ke: [-0.36, 0, 0.14], isi: { id: 'kunci', m: 'kunci', at: [0.98, 0.003, -0.32], r: -35, s: 1.9 } },
    { id: 'laci', benda: { id: 'laci', m: 'almari_laci', at: laci(true, false), s: S }, gerak: 'laci', ke: [0, 0, 0.24], isi: { id: 'gelendong', m: 'gelendong', at: [laci(true, false)[0], laci(true, false)[1] + 0.022, LEMARI[2] + 0.07], r: 15, s: 1.7 } },
    { id: 'laciAtas', benda: { id: 'laciAtas', m: 'almari_laci', at: laci(false, true), s: S }, gerak: 'laci', ke: [0, 0, 0.24] },
    { id: 'balang', benda: { id: 'balang', m: 'balang', at: [0.22, 0.482, -0.62], s: 1.35 }, gerak: 'angkat', ke: [0.02, 0, 0.12] },
    { id: 'tikar', benda: { id: 'tikar', m: 'tikar_gulung', at: [-0.42, 0, 0.12], r: 14, s: 1.05 }, gerak: 'geser', ke: [0.06, 0, 0.2] },
  ],
}

/** Three cases with three signs; the token fits one. */
const KES_X = [-0.41, 0, 0.41]
const lambangKes = ['bintang', 'daun', 'ombak']
const kes = (x: number, i: number): Benda[] => [
  { id: `kes${i}`, m: 'kes', at: [x, 0, -0.08] },
  { id: `selak${i}`, m: 'kes_selak', at: [x, 0.062, 0.053] },
]
const kesPadan: Padan = {
  jenis: 'padan',
  hias: KES_X.flatMap(kes),
  keping: [{ id: 'token', m: 'token', k: 'daun', at: [0, 0.002, 0.26], s: 1.25 }],
  slot: KES_X.map((x, i) => ({ id: `kes-${lambangKes[i]}`, at: [x, 0.094, 0.0] as V3, terima: lambangKes[i] === 'daun' ? ['token'] : [], rupa: { id: `tutup${i}`, m: 'kes_tutup', k: lambangKes[i], at: [x, 0.062, -0.21] as V3 } })),
}
const kesBuka: Tekan = {
  jenis: 'tekan',
  tertib: true,
  hias: [
    { id: 'kes', m: 'kes', at: [0, 0, -0.02], s: 1.3 },
    { id: 'senarai', m: 'helai', at: [0, 0.022, -0.02], u: [0.4, 0.28], k: 'baris', t: 'nafi|abujafar' },
    { id: 'tapak', m: 'dulang', at: [0.44, 0, 0.12], s: 0.42 },
  ],
  titik: [
    { id: 'selak', at: [0, 0.075, 0.16], benda: { id: 'selak', m: 'kes_selak', at: [0, 0.081, 0.153], s: 1.3 }, gerak: 'geser', ke: [0.055, 0.004, 0] },
    { id: 'penutup', at: [0, 0.11, 0.06], benda: { id: 'penutup', m: 'kes_tutup', k: 'daun', at: [0, 0.081, -0.189], s: 1.3 }, gerak: 'tutup' },
    { id: 'pelapik', at: [0, 0.075, -0.02], benda: { id: 'pelapik', m: 'kain_lipat', at: [0, 0.026, -0.02], s: 1.3, w: '#efe6cf' }, gerak: 'angkat', ke: [-0.47, -0.02, 0.05] },
    { id: 'token', at: [0, 0.03, 0.27], benda: { id: 'token', m: 'token', k: 'daun', at: [0, 0.002, 0.27], s: 1.25 }, gerak: 'angkat', ke: [0.44, 0.012, -0.15] },
  ],
}

/** The stationer's counter: two rolls of paper and one small bottle of ink are on the order. */
const alatTulis: Ambil = {
  jenis: 'ambil',
  barang: [
    { id: 'kertas', m: 'kertas_gulung', at: [-0.38, 0, -0.14], s: 0.95, r: 12 },
    { id: 'dakwat', m: 'dakwat', at: [-0.12, 0, -0.13], s: 1.35 },
    { id: 'pena', m: 'pena', at: [0.14, 0, -0.14], s: 1.05, r: 74 },
    { id: 'gelendong', m: 'gelendong', at: [0.38, 0, -0.13], s: 1.25 },
  ],
  senarai: { kertas: 2, dakwat: 1 },
}

/* ------------------------------------------------------------------ MD-2 */

const LEMBAR: [number, number] = [0.3, 0.42]
/** The tracing sheet slides until its two marks lie on the two of the page. */
const surihan: Geser = {
  jenis: 'geser',
  hias: [{ id: 'asas', m: 'helai', at: [0, 0.0015, 0], u: LEMBAR, k: 'bingkai,tanda', w: '#e3d0a2' }],
  benda: [{ id: 'surihan', benda: { id: 'surihan', m: 'helai', at: [0, 0, 0], u: LEMBAR, k: 'surih,tanda' }, dari: [-0.3, 0.007, -0.12], ke: [0.3, 0.007, -0.12], mula: 0.92, sasar: 0.5, lintang: { ke: [0, 0, 0.24], mula: 0.86, sasar: 0.5 } }],
}
const gosokNama: Gosok = { jenis: 'gosok', helai: { id: 'lembar', m: 'helai', at: [0, 0.002, 0], u: LEMBAR, k: 'bingkai', t: 'nafiPendek|qalun|warsy', w: '#e8d8ae' }, petak: [6, 8], alat: 'kain' }

/** Two slips go under a frame; its two shutters part until both lines can be read. */
const SLIP: [number, number] = [0.3, 0.085]
const slipMasuk: Geser = {
  jenis: 'geser',
  hias: [
    { id: 'alas', m: 'helai', at: [0, 0.0012, 0], u: [0.35, 0.25], w: '#6b4a2a' },
    { id: 'bingkai', m: 'bingkai', at: [0, 0.006, 0] },
  ],
  benda: [
    { id: 'slip-1', benda: { id: 'slip-1', m: 'helai', at: [0, 0, 0], u: SLIP, t: 'isaWardan' }, dari: [-0.45, 0.004, -0.056], ke: [0, 0.004, -0.056], mula: 0, sasar: 1 },
    { id: 'slip-2', benda: { id: 'slip-2', m: 'helai', at: [0, 0, 0], u: SLIP, t: 'isaMina' }, dari: [0.45, 0.004, 0.056], ke: [0, 0.004, 0.056], mula: 0, sasar: 1 },
  ],
}
const bidai: Geser = {
  jenis: 'geser',
  hias: [
    { id: 'alas', m: 'helai', at: [0, 0.0012, 0], u: [0.35, 0.25], w: '#6b4a2a' },
    { id: 'slip-1', m: 'helai', at: [0, 0.004, -0.056], u: SLIP, t: 'isaWardan' },
    { id: 'slip-2', m: 'helai', at: [0, 0.004, 0.056], u: SLIP, t: 'isaMina' },
    { id: 'bingkai', m: 'bingkai', at: [0, 0.006, 0] },
  ],
  benda: [
    { id: 'bidai-1', benda: { id: 'bidai-1', m: 'bidai', at: [0, 0, 0] }, dari: [-0.086, 0.03, 0], ke: [-0.31, 0.03, 0], mula: 0, sasar: 1 },
    { id: 'bidai-2', benda: { id: 'bidai-2', m: 'bidai', at: [0, 0, 0] }, dari: [0.086, 0.03, 0], ke: [0.31, 0.03, 0], mula: 0, sasar: 1 },
  ],
}

/** Three lengths of cord to three sample grooves; then the cuts. */
const ALUR = [0.46, 0.34, 0.24]
const alurZ = (i: number) => -0.13 + i * 0.13
const WARNA_TALI = ['#a4532f', '#2c6b57', '#b98d2f']
const ukurTali: Geser = {
  jenis: 'geser',
  hias: [
    ...ALUR.map((l, i): Benda => ({ id: `alur${i}`, m: 'alur', at: [-0.3 + l / 2, 0.0014, alurZ(i)], u: [l + 0.012, 0.024] })),
    { id: 'gelendong', m: 'gelendong', at: [-0.43, 0, -0.02], s: 1.3 },
    { id: 'pisau', m: 'pisau', at: [0.42, 0, 0.2], r: 30 },
  ],
  benda: ALUR.map((l, i) => ({ id: `tali-${i + 1}`, benda: { id: `tali-${i + 1}`, m: 'tali', at: [0, 0, 0] as V3, w: WARNA_TALI[i] }, dari: [-0.3, 0.004, alurZ(i)] as V3, ke: [0.3, 0.004, alurZ(i)] as V3, mula: 0.08, sasar: l / 0.6 })),
}
const potongTali: Tekan = {
  jenis: 'tekan',
  hias: [
    ...ALUR.map((l, i): Benda => ({ id: `alur${i}`, m: 'alur', at: [-0.3 + l / 2, 0.0014, alurZ(i)], u: [l + 0.012, 0.024] })),
    ...ALUR.map((l, i): Benda => ({ id: `tali${i}`, m: 'tali', at: [-0.3, 0.004, alurZ(i)], u: [l, 0], w: WARNA_TALI[i] })),
    { id: 'gelendong', m: 'gelendong', at: [-0.43, 0, -0.02], s: 1.3 },
    { id: 'pisau', m: 'pisau', at: [0.42, 0, 0.2], r: 30 },
  ],
  titik: ALUR.map((l, i) => ({ id: `potong-${i + 1}`, at: [-0.3 + l + 0.012, 0.006, alurZ(i)] as V3, benda: { id: `lebih${i}`, m: 'tali', at: [-0.3 + l, 0.004, alurZ(i)] as V3, u: [0.07, 0] as [number, number], w: WARNA_TALI[i] }, gerak: 'geser' as const, ke: [0.07, 0, 0.03] as V3 })),
}

/* ------------------------------------------------------------------ MD-3 */

/** Three packets by their size into the three pockets of a saddlebag; then its straps. */
const POKET = [-0.2675, -0.04, 0.2275]
const bungkus: Padan = {
  jenis: 'padan',
  hias: [{ id: 'beg', m: 'beg_pelana', at: [0, 0, -0.1], s: 1.1 }],
  keping: [
    { id: 'bungkus-besar', m: 'bungkus', at: [-0.36, 0, 0.2], s: 1.32, r: 8, w: '#c9a25f' },
    { id: 'bungkus-kecil', m: 'bungkus', at: [0.02, 0, 0.23], s: 0.86, r: -12, w: '#b9674a' },
    { id: 'bungkus-sederhana', m: 'bungkus', at: [0.36, 0, 0.21], s: 1.08, r: 6, w: '#7f9a86' },
  ],
  slot: [
    { id: 'poket-kecil', at: [POKET[0] * 1.1, 0.085, -0.1], terima: ['bungkus-kecil'] },
    { id: 'poket-sederhana', at: [POKET[1] * 1.1, 0.08, -0.1], terima: ['bungkus-sederhana'] },
    { id: 'poket-besar', at: [POKET[2] * 1.1, 0.075, -0.1], terima: ['bungkus-besar'] },
  ],
}
const taliBeg: Tekan = {
  jenis: 'tekan',
  hias: [
    { id: 'beg', m: 'beg_pelana', at: [0, 0, -0.02], s: 1.1 },
    { id: 'b1', m: 'bungkus', at: [POKET[0] * 1.1, 0.085, -0.02], s: 0.86, w: '#b9674a' },
    { id: 'b2', m: 'bungkus', at: [POKET[1] * 1.1, 0.08, -0.02], s: 1.08, w: '#7f9a86' },
    { id: 'b3', m: 'bungkus', at: [POKET[2] * 1.1, 0.075, -0.02], s: 1.32, w: '#c9a25f' },
  ],
  titik: [-0.17, 0.1].map((x, i) => ({ id: `tali-${i + 1}`, at: [x, 0.19, 0.12] as V3, jadi: { id: `ikat${i}`, m: 'beg_pelana_tali', at: [x, 0, -0.02] as V3, s: 1.1 } })),
}

/** A page torn in three: only the edges tell which goes where. */
const HALAMAN: [number, number] = [0.34, 0.44]
const mula: V3[] = [
  [0.4, 0.002, 0.12],
  [0.42, 0.002, -0.14],
  [-0.42, 0.002, 0.02],
]
const cebis: Padan = {
  jenis: 'padan',
  hias: [{ id: 'papan', m: 'helai', at: [0, 0.0013, 0], u: [0.4, 0.5], k: 'datar', w: '#7a5a34' }],
  keping: [0, 1, 2].map((i) => ({ id: `cebis-${i + 1}`, m: 'cebis', at: mula[i], u: HALAMAN, k: `${i}/3` })),
  putar: { 'cebis-1': 1, 'cebis-2': 3, 'cebis-3': 2 },
  slot: [0, 1, 2].map((i) => {
    const [x, y] = pusatCebis(HALAMAN, 3, i)
    return { id: `ruang-${i + 1}`, at: [x, 0.004, y] as V3, terima: [`cebis-${i + 1}`], rupa: { id: `rangka${i}`, m: 'rangka', at: [x, 0.0024, y] as V3, u: HALAMAN, k: `cebis:${i}/3` } }
  }),
  // (Clear of the corners that the pieces curl up.)
  akhir: [{ id: 'utuh', m: 'helai', at: [0, 0.013, 0], u: HALAMAN, k: 'bingkai,tua', t: 'abujafar|nafiPendek|qalun|warsy', w: '#e6d4a9' }],
}

/** A clean folio for the caravan: folded on its guides, put in its cover, sewn at the spine. */
const lipat: Tekan = {
  jenis: 'tekan',
  tertib: true,
  hias: [
    { id: 'helaian', m: 'helai', at: [0, 0.002, 0], u: [0.56, 0.36], k: 'lipat,datar', w: '#efe3c4' },
    { id: 'pembaris', m: 'pembaris', at: [0, 0, 0.27] },
  ],
  titik: [
    { id: 'lipat-1', at: [-0.27, 0.006, 0], benda: { id: 'sayap1', m: 'helai', at: [-0.187, 0.004, 0], u: [0.187, 0.36], k: 'datar', w: '#efe3c4' }, gerak: 'buka', ke: [0.19, 0.006, 0] },
    { id: 'lipat-2', at: [0.27, 0.006, 0], benda: { id: 'sayap2', m: 'helai', at: [0.187, 0.004, 0], u: [0.187, 0.36], k: 'datar', w: '#efe3c4' }, gerak: 'buka', ke: [-0.19, 0.012, 0] },
  ],
}
const kulit: Padan = {
  jenis: 'padan',
  keping: [{ id: 'folio', m: 'kertas_timbun', at: [-0.36, 0, 0.04], s: 0.95, r: -9 }],
  slot: [{ id: 'kulit', at: [0.23, 0.008, 0], terima: ['folio'], rupa: { id: 'kulit', m: 'helai', at: [0.13, 0.002, 0], u: [0.46, 0.32], k: 'bingkai', w: '#6b3f22' } }],
}
const jahit: Tekan = {
  jenis: 'tekan',
  tertib: true,
  tali: { w: '#d9b46a', mula: [0, 0.032, -0.16] },
  hias: [
    { id: 'kulit', m: 'helai', at: [-0.02, 0.002, 0], u: [0.46, 0.32], k: 'bingkai', w: '#6b3f22' },
    { id: 'folio', m: 'kertas_timbun', at: [0.1, 0.004, 0], s: 0.95 },
    { id: 'gelendong', m: 'gelendong', at: [-0.36, 0, 0.12], s: 1.2 },
  ],
  titik: [-0.1, -0.03, 0.04, 0.11].map((z, i) => ({ id: `jahit-${i + 1}`, at: [0, 0.032, z] as V3 })),
}

/* ------------------------------------------------------------------ the three missions */

const kandungan: KandunganKota = {
  misi: {
    'MD-1': {
      a: { siapa: 'MD1', peringkat: [stor], bukti: ['AJ1'] },
      b: { siapa: 'MD2', peringkat: [kesPadan, kesBuka], bukti: ['AJ3'] },
      bantu: { di: 'MD4', peringkat: [alatTulis] },
      ajar: ['AJ1', 'NF1', 'AJ3', 'NF3', 'IK2', 'AS1'],
      tasmi: [
        {
          bahagian: [
            { id: 'nama', jenis: 'pasang', satu: true, kad: ['yazid', 'nafi'], bekas: ['abujafar', 'aburuwaym'], jawab: { yazid: ['abujafar'], nafi: ['aburuwaym'] } },
            { id: 'kota', jenis: 'peta', kad: ['tandaNafi'], bekas: ['madinah', 'makkah', 'kufah'], jawab: { tandaNafi: ['madinah'] } },
          ],
        },
        { bahagian: [{ id: 'ayat', jenis: 'isi', jubin: ['nafiPendek', 'abujafar'], ruang: { 1: ['nafiPendek'], 2: ['abujafar'] } }] },
      ],
    },
    'MD-2': {
      a: { siapa: 'MD3', peringkat: [surihan, gosokNama], bukti: ['NF4', 'QL1', 'WR1'] },
      b: { siapa: 'MD4', peringkat: [slipMasuk, bidai], bukti: ['AJ4', 'QL1', 'QL2'] },
      bantu: { peringkat: [ukurTali, potongTali] },
      ajar: ['AJ3', 'NF4', 'QL1', 'QL2', 'WR1', 'WR2', 'AJ4'],
      tasmi: [
        { bahagian: [{ id: 'cabang', jenis: 'rajah', kad: ['abujafar', 'nafiPendek', 'qalun', 'warsy'], garis: ['ajar'], jawab: ['abujafar>nafiPendek:ajar', 'nafiPendek>qalun:ajar', 'nafiPendek>warsy:ajar'] }] },
        {
          bahagian: [
            { id: 'label', jenis: 'pasang', satu: true, kad: ['isaWardan', 'isaMina'], bekas: ['murid', 'alias'], jawab: { isaWardan: ['murid'], isaMina: ['alias'] } },
            { id: 'bukti', jenis: 'garis', teks: [{ id: 'wardan', frasa: 4, jawab: [1, 3] }, { id: 'mina', frasa: 5, jawab: [1, 4], boleh: [2] }] },
          ],
        },
      ],
    },
    'MD-3': {
      a: { siapa: 'MD5', peringkat: [bungkus, taliBeg], bukti: ['WR2'] },
      b: { siapa: 'MD6', peringkat: [cebis], bukti: ['AJ3', 'NF4'] },
      bantu: { peringkat: [lipat, kulit, jahit] },
      ajar: ['AJ3', 'WR2', 'WR1', 'NF4', 'QL2'],
      tasmi: [
        {
          bahagian: [
            { id: 'anak', jenis: 'tanda', satu: true, kad: ['b1', 'b2', 'b3'], jawab: ['b2'] },
            { id: 'bukti', jenis: 'bukti', kad: ['AJ3', 'WR2', 'QL1', 'NF1'], jawab: ['AJ3', 'WR2'] },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['betul', 'mustahil', 'bukan'], jawab: ['betul'], tulis: true },
          ],
        },
        {
          bahagian: [
            {
              id: 'halaman',
              jenis: 'halaman',
              rupa: 'halaman',
              tajuk: ['dua', 'generasi', 'mesir'],
              tajukBetul: ['dua', 'generasi'],
              isi: ['guru', 'cabang', 'kisah', 'pintas'],
              wajib: [['guru', 'kisah'], ['cabang', 'kisah']],
              salah: ['pintas'],
              tulis: true,
            },
          ],
        },
      ],
    },
  },
}
export const { misi } = kandungan
