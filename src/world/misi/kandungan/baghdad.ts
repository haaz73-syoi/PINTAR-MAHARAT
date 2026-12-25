import type { Benda, Cari, Geser, KandunganKota, Padan, Tekan, V3 } from '../jenis'
import { pusatCebis } from '../meja/bentuk'

/*
 * Baghdad: "One Name, Two Roles" (RAWI-Prompt, part 10), the chapter after the main journey. BG-1 The
 * Repeated Name, BG-2 The Intermediary, BG-3 The Last Page. Structure only; the words are in
 * src/content/misi/baghdad.<language>.json. Khalaf has one profile with two roles; Sulaym, who taught him
 * the reading of Hamzah, is not Salim the shopkeeper of Kufah.
 */

/* ------------------------------------------------------------------ BG-1 */

/** Two thin slips against a bright window: turned until their two marks lie on the marks of the pane. */
const KACA = [-0.215, 0.215]
const SLIP: [number, number] = [0.29, 0.17]
const kaca: Benda[] = KACA.flatMap((x, i): Benda[] => [
  { id: `kaca${i}`, m: 'helai', at: [x, 0.004, -0.08], u: [0.35, 0.25], w: '#fff7da' },
  { id: `tandaKaca${i}a`, m: 'tanda', at: [x - 0.119, 0.0072, -0.13], u: [0.024, 0.024], w: '#8a4a24' },
  { id: `tandaKaca${i}b`, m: 'tanda', at: [x + 0.119, 0.0072, -0.016], u: [0.024, 0.024], w: '#8a4a24' },
  { id: `bingkaiKaca${i}`, m: 'bingkai', at: [x, 0, -0.08] },
])
const slipTingkap: Padan = {
  jenis: 'padan',
  kontras: true,
  hias: kaca,
  keping: KACA.map((x, i) => ({ id: `slipIndeks-${i + 1}`, m: 'helai', at: [x * 1.15, 0.004, 0.26] as V3, u: SLIP, k: 'surih,tanda' })),
  putar: { 'slipIndeks-1': 1, 'slipIndeks-2': 3 },
  slot: KACA.map((x, i) => ({ id: `tingkapCerah-${i + 1}`, at: [x, 0.0095, -0.073] as V3, terima: ['slipIndeks-1', 'slipIndeks-2'], rupa: { id: `cahaya${i}`, m: 'rangka', at: [x, 0.0065, -0.073] as V3, u: SLIP, k: 'kotak', w: '#a5703a' } })),
  akhir: KACA.map((x, i): Benda => ({ id: `nama${i}`, m: 'helai', at: [x, 0.013, -0.073], u: [0.25, 0.1], k: 'bingkai', t: 'khalaf', w: '#fffaf0' })),
}

/** Dividers told apart by the notches in their edges: only two are a pair. */
const FAIL = [-0.17, 0.17]
const DAUN: [number, number] = [0.28, 0.2]
const TAKUK: [string, number, number, number][] = [['1', 1, -0.51, -5], ['2', 2, -0.17, 4], ['3', 3, 0.17, -3], ['4', 2, 0.51, 6]]
const pembahagi: Padan = {
  jenis: 'padan',
  hias: [{ id: 'fail', m: 'helai', at: [0, 0.002, -0.12], u: [0.74, 0.32], k: 'bingkai', w: '#6b4228' }],
  keping: TAKUK.map(([id, n, x, r]) => ({ id: `pembahagi-${id}`, m: 'helai', at: [x, 0.004, 0.21] as V3, r, u: DAUN, k: `takuk:atas${n},baris`, w: '#ecdcb6' })),
  slot: FAIL.map((x, i) => ({ id: `ruangFail-${i + 1}`, at: [x, 0.008, -0.12] as V3, terima: ['pembahagi-2', 'pembahagi-4'], rupa: { id: `poket${i}`, m: 'helai', at: [x, 0.0045, -0.12] as V3, u: DAUN, k: 'takuk:atas2', w: '#b08a5a' } })),
  akhir: [
    { id: 'periwayat', m: 'helai', at: [FAIL[0], 0.012, -0.1], u: [0.27, 0.15], k: 'bingkai', t: 'khalaf|hamzah' },
    { id: 'imam', m: 'helai', at: [FAIL[1], 0.012, -0.1], u: [0.27, 0.15], k: 'bingkai', t: 'khalaf' },
  ],
}

/** The teacher's cabinet: two of its four drawers hold the halves of a sleeve. */
const S = 1.7
const LEMARI: V3 = [0, 0, -0.42]
const laci = (i: number): V3 => [(i % 2 ? 0.125 : -0.125) * S, (i < 2 ? 0.182 : 0.037) * S, LEMARI[2]]
const SARUNG: [number, number] = [0.36, 0.24]
const cariSarung: Cari = {
  jenis: 'cari',
  latar: 'bilik',
  hias: [
    { id: 'almari', m: 'almari', at: LEMARI, s: S },
    { id: 'gulungKertas', m: 'kertas_gulung', at: [-0.17, 0.332 * S, -0.44], r: 6 },
    { id: 'pelita', m: 'pelita', at: [0.24, 0.332 * S, -0.42], s: 1.3 },
  ],
  tempat: [0, 1, 2, 3].map((i) => {
    const [x, y] = laci(i)
    const n = [0, 3].indexOf(i)
    return {
      id: `laci-${i + 1}`,
      benda: { id: `laci${i}`, m: 'almari_laci', at: laci(i), s: S, k: `${i + 1}` },
      gerak: 'laci' as const,
      ke: [0, 0, 0.3] as V3,
      ...(n >= 0 && { isi: { id: `separuhSarung-${n + 1}`, m: 'cebis', at: [x, y + 0.03, LEMARI[2] + 0.05] as V3, u: SARUNG, k: `${n}/2/3,bingkai`, w: '#c79a5e' } }),
    }
  }),
}
const cantumSarung: Padan = {
  jenis: 'padan',
  keping: [0, 1].map((i) => ({ id: `separuhSarung-${i + 1}`, m: 'cebis', at: [i ? 0.36 : -0.36, 0.004, 0.2] as V3, u: SARUNG, k: `${i}/2/3,bingkai`, w: '#c79a5e' })),
  putar: { 'separuhSarung-1': 2, 'separuhSarung-2': 1 },
  slot: [0, 1].map((i) => {
    const [x, y] = pusatCebis(SARUNG, 2, i, 3)
    return { id: `tempatSarung-${i + 1}`, at: [x, 0.0045, y - 0.09] as V3, terima: [`separuhSarung-${i + 1}`], rupa: { id: `rangka${i}`, m: 'rangka', at: [x, 0.0024, y - 0.09] as V3, u: SARUNG, k: `cebis:${i}/2/3` } }
  }),
}

/* ------------------------------------------------------------------ BG-2 */

/** A decorated page: the tracing sheet is laid over it and held, its three stars are joined, and it is lifted again. */
const HALAMAN: [number, number] = [0.52, 0.34]
const halaman: Benda = { id: 'halaman', m: 'helai', at: [0, 0.003, -0.07], u: HALAMAN, k: 'bingkai,motif,datar' }
const KLIP: V3[] = [[-0.2, 0.012, -0.235], [0.2, 0.012, -0.235]]
const kertasSurih = (at: V3, r = 0): Benda => ({ id: 'kertasSurih', m: 'helai', at, r, u: [0.5, 0.32], k: 'surih' })
const letakSurih: Padan = {
  jenis: 'padan',
  tertib: true,
  hias: [halaman],
  keping: [kertasSurih([-0.02, 0.004, 0.31], 5), { id: 'klipSurih-1', m: 'klip', at: [0.42, 0, 0.12], r: 20, s: 1.2 }, { id: 'klipSurih-2', m: 'klip', at: [0.42, 0, 0.25], r: -15, s: 1.2 }],
  slot: [
    { id: 'atasHalaman', at: [0, 0.009, -0.07], terima: ['kertasSurih'], rupa: { id: 'ruangSurih', m: 'rangka', at: [0, 0.0075, -0.07], u: [0.5, 0.32], k: 'kotak', w: '#a5703a' } },
    ...KLIP.map((at, i) => ({ id: `tepiSurih-${i + 1}`, at, terima: ['klipSurih-1', 'klipSurih-2'], rupa: { id: `ruangKlip${i}`, m: 'rangka', at: [at[0], 0.0125, at[2]] as V3, u: [0.036, 0.07] as [number, number], k: 'kotak', w: '#a5703a' } })),
  ],
}
const BINTANG: V3[] = [[0.22, 0, 0.34], [0.5, 0, 0.62], [0.78, 0, 0.38]].map(([x, , z]) => [(x - 0.5) * HALAMAN[0], 0.02, (z - 0.5) * HALAMAN[1] - 0.07])
const klipan = KLIP.map((at, i): Benda => ({ id: `klip${i}`, m: 'klip', at, s: 1.2 }))
const ikutGaris: Tekan = {
  jenis: 'tekan',
  tertib: true,
  hias: [halaman, { ...kertasSurih([0, 0.009, -0.07]), id: 'surih' }, ...klipan, { id: 'pena', m: 'pena', at: [0.36, 0, 0.18], r: 60 }],
  titik: BINTANG.map((at, i) => ({ id: `bintangSurih-${i + 1}`, at })),
  tali: { w: '#3a2a1a' },
}
const angkatSurih: Tekan = {
  jenis: 'tekan',
  hias: [halaman],
  titik: [{ id: 'kertasSurih', at: [0, 0.02, 0.06], benda: kertasSurih([0, 0.009, -0.07]), gerak: 'buka', ke: [0, 0, 0.34] }],
  // Between the two outer stars, as the man stands between the two names.
  akhir: [{ id: 'nama', m: 'helai', at: [0, 0.006, -0.122], u: [0.2, 0.086], k: 'bingkai', t: 'sulaym', w: '#fbf1d2' }],
}

/** On the river bank: two weights among the courier's things, then the corners the wind lifts. */
const cariPemberat: Cari = {
  jenis: 'cari',
  latar: 'pasir',
  hias: [
    { id: 'petiUtusan', m: 'peti_kayu', at: [-0.6, 0, -0.3], r: 14, s: 0.9 },
    { id: 'gulunganUtusan', m: 'tikar_gulung', at: [0.1, 0, -0.42], r: 4, s: 0.85 },
  ],
  tempat: [
    { id: 'beg', benda: { id: 'beg', m: 'beg_sandang', at: [-0.27, 0, -0.1], r: 10 }, gerak: 'angkat', ke: [-0.04, 0, -0.26], isi: { id: 'pemberat-1', m: 'pemberat', at: [-0.27, 0, -0.08], s: 1.25 } },
    { id: 'kainUtusan', benda: { id: 'kainUtusan', m: 'kain_lipat', at: [0.13, 0, -0.08], r: -14, w: '#46617c' }, gerak: 'angkat', ke: [0.04, 0, -0.25], isi: { id: 'pemberat-2', m: 'pemberat', at: [0.13, 0, -0.06], s: 1.25 } },
    { id: 'gulungan', benda: { id: 'gulungan', m: 'kertas_gulung', at: [0.45, 0, -0.05], r: 24 }, gerak: 'gulung' },
  ],
}
const FOLIO: Benda = { id: 'folio', m: 'helai', at: [0, 0.004, -0.06], u: [0.56, 0.36], k: 'bingkai,datar' }
const BUCU: V3[] = [[0.22, 0.012, -0.18], [-0.22, 0.012, 0.06]]
const tindihFolio: Padan = {
  jenis: 'padan',
  latar: 'pasir',
  hias: [FOLIO],
  keping: [0, 1].map((i) => ({ id: `pemberat-${i + 1}`, m: 'pemberat', at: [i ? 0.2 : -0.2, 0, 0.29] as V3, s: 1.25 })),
  slot: BUCU.map((at, i) => ({ id: `bucuFolio-${i + 1}`, at, terima: ['pemberat-1', 'pemberat-2'], rupa: { id: `bucu${i}`, m: 'rangka', at: [at[0], 0.0085, at[2]] as V3, u: [0.1, 0.1] as [number, number], k: 'bulat', w: '#a5703a' } })),
  akhir: [{ id: 'petikan', m: 'helai', at: [0, 0.01, -0.06], u: [0.32, 0.16], t: 'khalaf|hamzah', w: '#ecdcb6' }],
}

/** A screen of light for tracing: the pale cloth goes behind the frame, then its two shutters open. */
const SKRIN = -0.05
const BINGKAI_SKRIN: Benda = { id: 'bingkaiSkrin', m: 'bingkai', at: [0, 0.006, SKRIN], s: 1.25 }
const kainSkrin = (x: number): Benda => ({ id: 'kainSkrin', m: 'helai', at: [x, 0.004, SKRIN], u: [0.45, 0.33], w: '#f7f0da' })
const tandaSkrin: Benda[] = [-0.12, 0.12].map((x, i) => ({ id: `tandaSkrin${i}`, m: 'tanda', at: [x, 0.0085, SKRIN + (i ? 0.05 : -0.05)], u: [0.055, 0.055] }))
const belakangBingkai: Geser = {
  jenis: 'geser',
  selaras: true,
  hias: [BINGKAI_SKRIN],
  benda: [{ id: 'kainSkrin', benda: kainSkrin(0), dari: [-0.52, 0.004, SKRIN + 0.12], ke: [0, 0.004, SKRIN + 0.12], mula: 0, sasar: 1, lintang: { ke: [0, 0, -0.12], mula: 0, sasar: 1 } }],
}
const bukaSkrin: Geser = {
  jenis: 'geser',
  selaras: true,
  kontras: true,
  hias: [kainSkrin(0), ...tandaSkrin, BINGKAI_SKRIN],
  benda: [-1, 1].map((s, i) => ({ id: `bidaiSkrin-${i + 1}`, benda: { id: `bidaiSkrin${i}`, m: 'bidai', at: [0, 0, 0] as V3, s: 1.24 }, dari: [s * 0.106, 0.036, SKRIN] as V3, ke: [s * 0.38, 0.036, SKRIN] as V3, mula: 0, sasar: 1 })),
}

/* ------------------------------------------------------------------ BG-3 */

/** The editor's packet: its covers fold over the folios from above and below, and one seal closes it. */
const BUNGKUS: [number, number] = [0.46, 0.26]
const BZ = -0.06
const isiBungkus: Benda[] = [
  { id: 'alasBungkus', m: 'helai', at: [0, 0.003, BZ], u: BUNGKUS, k: 'bingkai', w: '#a8794a' },
  { id: 'folioBungkus', m: 'helai', at: [0, 0.006, BZ], u: [0.38, 0.2], k: 'tajuk,baris' },
]
const kulitBungkus = (i: number, tertutup: boolean): Benda => {
  const s = i ? 1 : -1
  return { id: `kulitBungkus-${i + 1}`, m: 'helai', at: [0, tertutup ? 0.012 + i * 0.002 : 0.004, BZ + s * (tertutup ? 0.066 : 0.196)], u: [0.44, 0.13], k: 'bingkai', w: '#b98a58' }
}
const lipatKulit: Tekan = {
  jenis: 'tekan',
  hias: isiBungkus,
  titik: [0, 1].map((i) => ({ id: `kulitBungkus-${i + 1}`, at: [0, 0.012, BZ + (i ? 0.2 : -0.2)] as V3, benda: kulitBungkus(i, false), gerak: 'buka' as const, ke: [0, 0.008 + i * 0.002, i ? -0.13 : 0.13] as V3 })),
}
const CAP = ['bulat', 'bintang', 'petak']
const capPenyunting: Padan = {
  jenis: 'padan',
  hias: [isiBungkus[0], kulitBungkus(0, true), kulitBungkus(1, true)],
  keping: CAP.map((k, i) => ({ id: `cap-${k}`, m: `cap_pemegang_${k}`, at: [-0.24 + i * 0.24, 0, 0.27] as V3, s: 1.15 })),
  slot: [{ id: 'meterai', at: [0, 0.03, BZ], terima: ['cap-bintang'], rupa: { id: 'tapak', m: 'cap_tapak_bintang', at: [0, 0.013, BZ], s: 0.95 } }],
}

/** Two tabs on a blank leaf, each at the edge with its own sign; then the leaf goes into the journal. */
const TAB = [{ id: 'panah', z: -0.17, x: 0.24 }, { id: 'bintang', z: 0, x: -0.24 }]
const HELAI_TAB: [number, number] = [0.34, 0.42]
const duaTab: Padan = {
  jenis: 'padan',
  hias: [{ id: 'helaianKosong', m: 'helai', at: [-0.06, 0.004, -0.05], u: HELAI_TAB, k: 'bingkai,datar', w: '#f6edd0' }],
  keping: TAB.map(({ id, x }, i) => ({ id: `tab-${id}`, m: 'helai', at: [x, 0.004, 0.31] as V3, u: [0.13, 0.085] as [number, number], k: `tengah:${id}`, w: i ? '#cfe0cf' : '#ecd3a4', r: i ? -8 : 7 })),
  slot: TAB.map(({ id, z }) => ({ id: `tepi-${id}`, at: [0.145, 0.009, z] as V3, terima: [`tab-${id}`], rupa: { id: `lubang-${id}`, m: 'helai', at: [0.145, 0.0065, z] as V3, u: [0.14, 0.095] as [number, number], k: `tengah:${id}`, w: '#d9cba4' } })),
}
const JURNAL: Benda = { id: 'jurnal', m: 'kitab_buka', at: [0, 0, -0.08], s: 1.7 }
const masukJurnal: Padan = {
  jenis: 'padan',
  hias: [JURNAL],
  keping: [{ id: 'helaianTab', m: 'helai', at: [-0.05, 0.004, 0.33], u: [0.24, 0.3], k: 'bingkai,kanan:bintang', w: '#f6edd0', r: 82 }],
  slot: [{ id: 'halamanJurnal', at: [0.14, 0.052, -0.08], terima: ['helaianTab'], rupa: { id: 'ruangJurnal', m: 'rangka', at: [0.14, 0.05, -0.08], u: [0.24, 0.3], k: 'kotak', w: '#a5703a' } }],
  akhir: [{ id: 'dua', m: 'helai', at: [0.14, 0.06, -0.08], u: [0.22, 0.13], k: 'bingkai', t: 'khalaf|hamzah', w: '#fbf1d2' }],
}

/** The final binding: each page has one corner cut, and so has its place. */
const MUKA: [number, number] = [0.27, 0.33]
const PAGE = [{ id: 'kufah', n: 1, x: 0.17, dari: -0.27, w: '#ecdcb6' }, { id: 'baghdad', n: 4, x: -0.17, dari: 0.27, w: '#e4d6b8' }]
/** The two boards of the binding. It is shut as an Arabic book is: the right board, with its page, over the left. */
const PAPAN: [number, number] = [0.37, 0.42]
const papan = (s: 1 | -1): Benda => ({ id: `papan${s}`, m: 'helai', at: [s * 0.185, 0.002, -0.09], u: PAPAN, k: 'bingkai,emas,datar', w: '#5d3a22' })
const mukaSiap = (i: number, at: V3): Benda => ({ id: `siap-${PAGE[i].id}`, m: 'helai', at, u: MUKA, k: `takuk:sudut${PAGE[i].n},tajuk,baris`, w: PAGE[i].w })
const halamanTakuk: Padan = {
  jenis: 'padan',
  hias: [papan(1), papan(-1)],
  keping: PAGE.map(({ id, n, dari, w }) => ({ id: `halaman-${id}`, m: 'helai', at: [dari, 0.004, 0.31] as V3, u: MUKA, r: 90, k: `takuk:sudut${n},tajuk,baris`, w })),
  slot: PAGE.map(({ id, n, x }) => ({ id: `ruang-${id}`, at: [x, 0.008, -0.09] as V3, terima: [`halaman-${id}`], rupa: { id: `tempat-${id}`, m: 'helai', at: [x, 0.0045, -0.09] as V3, u: MUKA, k: `takuk:sudut${n}`, w: '#a8794a' } })),
}
const kancingKulit: Tekan = {
  jenis: 'tekan',
  tertib: true,
  hias: [papan(-1), mukaSiap(1, [PAGE[1].x, 0.008, -0.09])],
  titik: [
    {
      id: 'kulitJurnal',
      at: [0.3, 0.02, -0.09],
      benda: {
        ...papan(1),
        id: 'kulitDepan',
        lekat: [mukaSiap(0, [PAGE[0].x - 0.185, 0.006, 0]), { id: 'mukaKulit', m: 'helai', at: [0, -0.003, 0], c: 180, u: PAPAN, k: 'bingkai,emas,datar,tengah:bintang', w: '#5d3a22' }],
      },
      gerak: 'lipat',
      ke: [-0.37, 0.018, 0],
    },
    { id: 'kancingJurnal', at: [-0.1, 0.02, 0.24], benda: { id: 'kancing', m: 'kancing', at: [-0.1, 0, 0.24], s: 1.7 }, gerak: 'geser', ke: [-0.245, 0.022, -0.33] },
  ],
}

/* ------------------------------------------------------------------ the three missions */

const kandungan: KandunganKota = {
  misi: {
    'BG-1': {
      a: { siapa: 'BG1', peringkat: [slipTingkap], bukti: ['KH1'] },
      b: { siapa: 'BG2', peringkat: [pembahagi], bukti: ['KH2', 'KH3'] },
      bantu: { peringkat: [cariSarung, cantumSarung] },
      ajar: ['KH1', 'KH2', 'KH3'],
      tasmi: [
        {
          bahagian: [
            { id: 'nama', jenis: 'isi', jubin: ['binHabib', 'khalaf', 'alZayyat', 'binHisham', 'alBazzar'], ruang: { 1: ['khalaf'], 2: ['binHisham'], 3: ['alBazzar'] } },
            { id: 'profil', jenis: 'pilih', satu: true, kad: ['dua', 'satu', 'buang'], jawab: ['satu'] },
          ],
        },
        {
          bahagian: [
            { id: 'peranan', jenis: 'pasang', kad: ['membaca', 'memilih'], bekas: ['perawi', 'imam'], jawab: { membaca: ['perawi'], memilih: ['imam'] } },
            { id: 'ayat', jenis: 'isi', jubin: ['perdagangan', 'sulaym', 'qalun', 'pilihanSendiri', 'hamzahPendek'], ruang: { 1: ['hamzahPendek'], 2: ['sulaym'], 3: ['pilihanSendiri'] } },
          ],
        },
      ],
    },
    'BG-2': {
      a: { siapa: 'BG1', peringkat: [letakSurih, ikutGaris, angkatSurih], bukti: ['KH2'] },
      b: { siapa: 'BG4', peringkat: [cariPemberat, tindihFolio], bukti: ['KH3'] },
      bantu: { peringkat: [belakangBingkai, bukaSkrin] },
      ajar: ['KH2', 'KH3'],
      tasmi: [
        {
          bahagian: [
            { id: 'jalur', jenis: 'isi', jubin: ['qalun', 'sulaym', 'warsy'], ruang: { 1: ['sulaym'] } },
            { id: 'sudut', jenis: 'isi', jubin: ['hamzahPendek', 'warsy', 'sulaym'], ruang: { 1: ['sulaym'], 2: ['hamzahPendek'] } },
          ],
        },
        {
          bahagian: [
            { id: 'fail', jenis: 'asing', kad: ['petikanBeza', 'petikanSulaym'], bekas: ['riwayat', 'pilihan'], jawab: { petikanSulaym: ['riwayat'], petikanBeza: ['pilihan'] } },
            { id: 'kata', jenis: 'garis', teks: [{ id: 'riwayat', frasa: 4, jawab: [3], boleh: [1] }, { id: 'pilihan', frasa: 4, jawab: [2], boleh: [1, 3] }] },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['samaMakna', 'duaPerkara', 'duaOrang'], jawab: ['duaPerkara'], tulis: true },
          ],
        },
      ],
    },
    'BG-3': {
      a: { siapa: 'BG5', peringkat: [lipatKulit, capPenyunting], bukti: ['KH3'] },
      b: { siapa: 'BG2', peringkat: [duaTab, masukJurnal], bukti: ['KH2', 'HZ1'] },
      bantu: { peringkat: [halamanTakuk, kancingKulit] },
      ajar: ['KH3', 'KH2'],
      tasmi: [
        {
          bahagian: [
            { id: 'dakwaan', jenis: 'garis', teks: [{ id: 'ringkasan', frasa: 4, jawab: [3], boleh: [2] }] },
            { id: 'bukti', jenis: 'bukti', kad: ['HZ1', 'KH2', 'KH3', 'KH1'], jawab: ['KH3'], boleh: ['KH2'] },
            { id: 'baiki', jenis: 'sebab', satu: true, kad: ['semuaBeza', 'tiadaSulaym', 'sebahagian'], jawab: ['sebahagian'], tulis: true },
          ],
        },
        {
          bahagian: [
            { id: 'riwayat', jenis: 'rajah', kad: ['khalaf', 'hamzah', 'sulaym'], garis: ['ajar'], jawab: ['hamzah>sulaym:ajar', 'sulaym>khalaf:ajar'] },
            {
              id: 'profil',
              jenis: 'halaman',
              rupa: 'profil',
              tajuk: ['duaKhalaf', 'satuNama', 'khalafBazzar'],
              tajukBetul: ['satuNama', 'khalafBazzar'],
              isi: ['imamSalinan', 'riwayatSulaym', 'imamPilihan', 'riwayatTerus', 'abuUmarah'],
              wajib: [['riwayatSulaym'], ['imamPilihan']],
              salah: ['imamSalinan', 'riwayatTerus'],
            },
          ],
        },
      ],
    },
  },
}
export const { misi } = kandungan
