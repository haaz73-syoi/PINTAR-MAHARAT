import type { Benda, Cari, Geser, KandunganKota, Padan, Tekan, V3 } from '../jenis'
import { pusatCebis } from '../meja/bentuk'

/*
 * Fustat, Egypt: "Notes on the Banks of the Nile" (RAWI-Prompt, part 9). FS-1 The Traveller's Name, FS-2 The
 * Broken Thread, FS-3 The Binder's Caption. Structure only; the words are in
 * src/content/misi/fustat.<language>.json. Two students, two records: Warsh taught in Egypt, and no venue is
 * named for him; the reading in Fustat belongs to al-Asbahani and Ibn Abi Taybah.
 */

/** A cord lying straight between two points of the table. */
const tali = (id: string, a: V3, b: V3, w: string): Benda => ({ id, m: 'tali', at: a, r: (Math.atan2(a[2] - b[2], b[0] - a[0]) * 180) / Math.PI, u: [Math.hypot(b[0] - a[0], b[2] - a[2]), 0], w })
const HIJAU = '#2f7a53'
const MERAH = '#a4482e'
const BIRU = '#3f5f94'

/* ------------------------------------------------------------------ FS-1 */

/** Quay posts with cords of three patterns: the bundle goes along the ones that match its own. */
const TIANG: [string, string, number, number][] = [
  ['belang', HIJAU, -0.33, 0.12],
  ['titik', BIRU, -0.36, -0.14],
  ['belang', HIJAU, -0.15, -0.12],
  ['polos', MERAH, -0.14, 0.15],
  ['belang', HIJAU, 0.03, 0.09],
  ['titik', BIRU, 0.05, -0.17],
  ['belang', HIJAU, 0.21, -0.1],
  ['polos', MERAH, 0.24, 0.15],
  ['belang', HIJAU, 0.4, 0.08],
]
const PETI_PENJILID: V3 = [0.58, 0, -0.16]
const laluanTali: Tekan = {
  jenis: 'tekan',
  tertib: true,
  hias: [
    { id: 'perahu', m: 'bangku_sampan', at: [-0.6, 0, 0.02], r: 90, s: 0.8 },
    { id: 'bungkusan', m: 'bungkus', at: [-0.6, 0.138, 0.02], r: 8, s: 1.05, k: 'belang', w: HIJAU },
    { id: 'petiPenjilid', m: 'peti_kayu', at: PETI_PENJILID, s: 0.74, k: 'belang', w: HIJAU },
    ...TIANG.flatMap(([k, w, x, z], i): Benda[] => [
      { id: `tiang${i}`, m: 'pasak', at: [x, 0, z], s: 1.25 },
      { id: `bendera${i}`, m: 'jalur', at: [x, 0.0035, z + 0.052], k, u: [0.11, 0.036], w },
    ]),
  ],
  titik: TIANG.filter(([k]) => k === 'belang').map(([, , x, z], i) => ({ id: `tiang-${i + 1}`, at: [x, 0.085, z] as V3 })),
  tali: { w: HIJAU, mula: [-0.5, 0.17, 0.03] },
  akhir: [{ id: 'slip', m: 'helai', at: [0.02, 0.004, 0.34], u: [0.46, 0.17], k: 'bingkai', t: 'usman|warsy' }],
}

/** The traveller's writing case: its wooden latch goes round two pegs, and only then does the lid turn back. */
const KES = 1.35
const PAPAN_Y = 0.1145
const kes: Benda = { id: 'kes', m: 'kes', at: [0, 0, -0.06], s: KES }
const tutupKes: Benda = { id: 'tutupKes', m: 'kes_tutup', at: [0, 0.062 * KES, -0.06 - 0.13 * KES], s: KES }
const selakKayu: Geser = {
  jenis: 'geser',
  hias: [
    kes,
    tutupKes,
    { id: 'pasak1', m: 'pasak', at: [-0.03, PAPAN_Y - 0.001, 0.045], s: 0.75 },
    { id: 'pasak2', m: 'pasak', at: [0.09, PAPAN_Y - 0.001, -0.1], s: 0.75 },
  ],
  // It passes just over the brass plate in the middle of the lid.
  benda: [{ id: 'selakKayu', benda: { id: 'selakKayu', m: 'selak_kayu', at: [-0.1, PAPAN_Y + 0.0045, -0.165] }, dari: [-0.1, PAPAN_Y + 0.0045, -0.165], ke: [0.11, PAPAN_Y + 0.0045, -0.165], mula: 0, sasar: 1, lintang: { ke: [0, 0, 0.24], mula: 0, sasar: 1 } }],
}
const bukaKes: Tekan = {
  jenis: 'tekan',
  hias: [kes],
  titik: [{ id: 'tutupKes', at: [0, 0.125, 0.09], benda: tutupKes, gerak: 'tutup' }],
  akhir: [{ id: 'petikan', m: 'helai', at: [0, 0.032, -0.05], u: [0.4, 0.2], k: 'bingkai', t: 'warsy|nafi', c: 8 }],
}

/** Luggage tags cut in two: a bundle hides each half, and only one cut fits the binder's. */
const TAG: [number, number] = [0.26, 0.15]
const RAGAM = [1, 2, 3]
const BENAR = 2
const tigaBungkus: Cari = {
  jenis: 'cari',
  tempat: RAGAM.map((v, i) => ({
    id: `bungkus-${v}`,
    benda: { id: `bungkus${v}`, m: 'bungkus', at: [-0.38 + i * 0.38, 0, -0.1], s: 1.25, r: [6, -9, 12][i], k: ['titik', 'belang', 'polos'][i], w: [BIRU, HIJAU, MERAH][i] },
    gerak: 'angkat' as const,
    ke: [0, 0, -0.22] as V3,
    isi: { id: `tag-${v}`, m: 'cebis', at: [-0.38 + i * 0.38, 0.003, -0.08] as V3, r: [-8, 6, 10][i], u: TAG, k: `1/2/${v},bingkai` },
  })),
}
const padanTag: Padan = {
  jenis: 'padan',
  hias: [{ id: 'separuh', m: 'cebis', at: [pusatCebis(TAG, 2, 0, BENAR)[0], 0.004, -0.1], u: TAG, k: `0/2/${BENAR},bingkai` }],
  keping: RAGAM.map((v, i) => ({ id: `tag-${v}`, m: 'cebis', at: [-0.3 + i * 0.3, 0.004, 0.17] as V3, r: [9, -7, 5][i], u: TAG, k: `1/2/${v},bingkai` })),
  slot: [{ id: 'separuhTag', at: [pusatCebis(TAG, 2, 1, BENAR)[0], 0.005, -0.1], terima: [`tag-${BENAR}`], rupa: { id: 'ruangTag', m: 'rangka', at: [pusatCebis(TAG, 2, 1, BENAR)[0], 0.0025, -0.1], u: TAG, k: `cebis:1/2/${BENAR}` } }],
}

/* ------------------------------------------------------------------ FS-2 */

/** A study map in three pieces, each lying the wrong way round. What it says shows when it is whole. */
const PETA: [number, number] = [0.5, 0.34]
const MULA: V3[] = [[-0.47, 0.004, 0.13], [0.45, 0.004, -0.17], [0.45, 0.004, 0.17]]
const petaKoyak: Padan = {
  jenis: 'padan',
  keping: [0, 1, 2].map((i) => ({ id: `cebis-${i + 1}`, m: 'cebis', at: MULA[i], u: PETA, k: `${i}/3,peta` })),
  putar: { 'cebis-1': 2, 'cebis-2': 1, 'cebis-3': 3 },
  slot: [0, 1, 2].map((i) => {
    const [x, y] = pusatCebis(PETA, 3, i)
    return { id: `ruang-${i + 1}`, at: [x - 0.04, 0.0045, y] as V3, terima: [`cebis-${i + 1}`], rupa: { id: `rangka${i}`, m: 'rangka', at: [x - 0.04, 0.0024, y] as V3, u: PETA, k: `cebis:${i}/3` } }
  }),
  akhir: [
    { id: 'asal', m: 'helai', at: [-0.2, 0.0125, -0.05], u: [0.12, 0.055], t: 'negeriMesir', w: '#fbf4dc' },
    { id: 'tujuan', m: 'helai', at: [0.12, 0.0125, 0.06], u: [0.12, 0.055], t: 'kotaMadinah', w: '#fbf4dc' },
    { id: 'guru', m: 'helai', at: [0.05, 0.0125, -0.115], u: [0.26, 0.065], k: 'bingkai', t: 'nafi', w: '#f3e8c8' },
  ],
}

/** The strand has been wound to and fro over six pegs: off again, the last one first. */
const PASAK: V3[] = [[0.3, 0, 0.1], [0.3, 0, -0.14], [0, 0, 0.1], [0, 0, -0.14], [-0.3, 0, 0.1], [-0.3, 0, -0.14]]
const papanPasak: Benda = { id: 'papan', m: 'helai', at: [0, 0.002, -0.02], u: [0.82, 0.42], k: 'bingkai,datar', w: '#7a5230' }
const pasakPapan = (awal: string, dari: V3[]): Benda[] => dari.map((at, i) => ({ id: `${awal}${i}`, m: 'pasak', at, s: 1.2 }))
const leraiBenang: Tekan = {
  jenis: 'tekan',
  tertib: true,
  hias: [papanPasak, ...pasakPapan('pasak', PASAK), { id: 'gelendong', m: 'gelendong', at: [0.55, 0, 0.12], s: 1.7, w: MERAH }],
  titik: PASAK.map(([x, , z], i) => ({ id: `pasak-${i + 1}`, at: [x, 0.055, z] as V3 })),
  tali: { w: MERAH, lepas: true },
  akhir: [{ id: 'catatan', m: 'helai', at: [0, 0.09, -0.02], u: [0.52, 0.2], k: 'bingkai', t: 'asbahani|ibnAbiTaybah' }],
}

/** Two strands on the binder's frame, and a divider so that they never meet. */
const ATAS: V3[] = [[-0.32, 0, -0.2], [-0.11, 0, -0.1], [0.11, 0, -0.2], [0.32, 0, -0.1]]
const BAWAH: V3[] = [[-0.32, 0, 0.08], [-0.11, 0, 0.18], [0.11, 0, 0.08], [0.32, 0, 0.18]]
const naik = ([x, , z]: V3): V3 => [x, 0.05, z]
const utas = (id: string, p: V3[], w: string) => p.slice(1).map((q, i) => tali(`${id}${i}`, naik(p[i]), naik(q), w))
const papanDua: Benda = { id: 'papan', m: 'helai', at: [0, 0.002, -0.01], u: [0.86, 0.52], k: 'bingkai,datar', w: '#7a5230' }
const lilit = (id: string, p: V3[], w: string, hias: Benda[]): Tekan => ({
  jenis: 'tekan',
  tertib: true,
  hias: [papanDua, ...pasakPapan('a', ATAS), ...pasakPapan('b', BAWAH), ...hias],
  titik: p.map((q, i) => ({ id: `${id}-${i + 1}`, at: naik(q) })),
  tali: { w },
})
const utasPertama = lilit('utasAtas', ATAS, MERAH, [])
const utasKedua = lilit('utasBawah', BAWAH, BIRU, utas('merah', ATAS, MERAH))
const pemisah: Padan = {
  jenis: 'padan',
  hias: [papanDua, ...pasakPapan('a', ATAS), ...pasakPapan('b', BAWAH), ...utas('merah', ATAS, MERAH), ...utas('biru', BAWAH, BIRU)],
  keping: [{ id: 'pemisah', m: 'pembaris', at: [0.02, 0, 0.35], r: 6, s: 2 }],
  slot: [{ id: 'antaraUtas', at: [0, 0.006, -0.01], terima: ['pemisah'], rupa: { id: 'ruangPemisah', m: 'rangka', at: [0, 0.0035, -0.01], u: [0.74, 0.075], k: 'kotak' } }],
}

/* ------------------------------------------------------------------ FS-3 */

/** Two book rests on their marks, and a covered folio on each: whichever goes where. */
const TEMPAT = [-0.26, 0.26]
const duaRihal: Padan = {
  jenis: 'padan',
  keping: [
    { id: 'rihal-1', m: 'rihal', at: [-0.24, 0, 0.3], r: 18, s: 0.95 },
    { id: 'rihal-2', m: 'rihal', at: [0.24, 0, 0.3], r: -15, s: 0.95 },
  ],
  slot: TEMPAT.map((x, i) => ({ id: `tanda-${i + 1}`, at: [x, 0.003, -0.13] as V3, terima: ['rihal-1', 'rihal-2'], rupa: { id: `petak${i}`, m: 'rangka', at: [x, 0.002, -0.13] as V3, u: [0.36, 0.38] as [number, number], k: 'kotak' } })),
}
const duaFolio: Padan = {
  jenis: 'padan',
  hias: TEMPAT.map((x, i): Benda => ({ id: `rihal${i}`, m: 'rihal', at: [x, 0.003, -0.13], s: 0.95 })),
  keping: [
    { id: 'folio-1', m: 'kitab_rihal', at: [-0.24, 0, 0.29], r: 7 },
    { id: 'folio-2', m: 'kitab_rihal', at: [0.24, 0, 0.29], r: -8 },
  ],
  // In the open rest a book lies with its back in the fold, .078 m up.
  slot: TEMPAT.map((x, i) => ({ id: `atasRihal-${i + 1}`, at: [x, 0.003 + 0.0785 * 0.95, -0.13] as V3, terima: ['folio-1', 'folio-2'], rupa: { id: `ruangFolio${i}`, m: 'rangka', at: [x, 0.19, -0.13] as V3, u: [0.27, 0.2] as [number, number], k: 'kotak' } })),
  akhir: [
    { id: 'warsy', m: 'helai', at: [TEMPAT[0], 0.004, 0.2], u: [0.4, 0.17], k: 'bingkai', t: 'warsy|negeriMesir' },
    { id: 'asbahani', m: 'helai', at: [TEMPAT[1], 0.004, 0.2], u: [0.4, 0.17], k: 'bingkai', t: 'asbahani|kotaFustat' },
  ],
}

/** Each original in the sleeve cut to its size, before the binder may hand over the blank leaves. */
const SARUNG: { id: string; u: [number, number]; x: number; dari: V3; r: number; k: string }[] = [
  { id: 'panjang', u: [0.2, 0.31], x: -0.24, dari: [0.27, 0.004, 0.24], r: 7, k: 'baris,tajuk' },
  { id: 'lebar', u: [0.34, 0.22], x: 0.2, dari: [-0.2, 0.004, 0.26], r: -6, k: 'baris,bingkai' },
]
const duaSarung: Padan = {
  jenis: 'padan',
  keping: SARUNG.map(({ id, u, dari, r, k }) => ({ id: `asli-${id}`, m: 'helai', at: dari, u, r, k })),
  slot: SARUNG.map(({ id, u, x }) => ({ id: `sarungAsli-${id}`, at: [x, 0.006, -0.12] as V3, terima: [`asli-${id}`], rupa: { id: `sarung-${id}`, m: 'helai', at: [x, 0.003, -0.12] as V3, u: [u[0] + 0.05, u[1] + 0.05] as [number, number], k: 'bingkai', w: '#a8794a' } })),
  akhir: [
    { id: 'kosong1', m: 'helai', at: [-0.16, 0.004, 0.25], u: [0.27, 0.18], k: 'bingkai', w: '#f6edd0', r: 4 },
    { id: 'kosong2', m: 'helai', at: [0.17, 0.004, 0.25], u: [0.27, 0.18], k: 'bingkai', w: '#f6edd0', r: -4 },
  ],
}

/** The two title leaves: into the writing frames, margins set by two rulers, corners clipped tight. */
const BINGKAI = [-0.235, 0.235]
const daunJudul = (i: number): Benda => ({ id: `daunJudul${i}`, m: 'helai', at: [BINGKAI[i], 0.006, -0.06], u: [0.32, 0.22], k: 'bingkai,datar', w: '#f6edd0' })
const bingkaiTulis: Benda[] = BINGKAI.map((x, i) => ({ id: `bingkai${i}`, m: 'bingkai', at: [x, 0, -0.06] }))
const masukBingkai: Padan = {
  jenis: 'padan',
  keping: BINGKAI.map((x, i) => ({ id: `daun-${i + 1}`, m: 'helai', at: [x * 0.95, 0.004, 0.27] as V3, u: [0.32, 0.22] as [number, number], k: 'bingkai', w: '#f6edd0', r: i ? -8 : 7 })),
  slot: BINGKAI.map((x, i) => ({ id: `bingkaiTulis-${i + 1}`, at: [x, 0.006, -0.06] as V3, terima: ['daun-1', 'daun-2'], rupa: bingkaiTulis[i] })),
}
const laraskanJidar: Geser = {
  jenis: 'geser',
  hias: [
    ...bingkaiTulis,
    daunJudul(0),
    daunJudul(1),
    ...BINGKAI.map((x, i): Benda => ({ id: `garisJidar${i}`, m: 'alur', at: [x, 0.0075, 0.012], u: [0.28, 0.02] })),
  ],
  benda: BINGKAI.map((x, i) => ({ id: `pembaris-${i + 1}`, benda: { id: `pembaris${i}`, m: 'pembaris', at: [x, 0.009, -0.13] as V3, s: 0.8 }, dari: [x, 0.009, -0.13] as V3, ke: [x, 0.009, 0.035] as V3, mula: i ? 1 : 0, sasar: 0.62 })),
}
const ketatKlip: Tekan = {
  jenis: 'tekan',
  hias: [...bingkaiTulis, daunJudul(0), daunJudul(1)],
  titik: BINGKAI.flatMap((x, i) => [-1, 1].map((s, j) => ({ id: `klip-${i * 2 + j + 1}`, at: [x + s * 0.13, 0.05, -0.17] as V3, benda: { id: `klip${i}${j}`, m: 'klip', at: [x + s * 0.13, 0.045, -0.2] as V3, s: 1.15 }, gerak: 'geser' as const, ke: [0, -0.028, 0.03] as V3 }))),
}

/* ------------------------------------------------------------------ the three missions */

const kandungan: KandunganKota = {
  misi: {
    'FS-1': {
      a: { siapa: 'FS1', peringkat: [laluanTali], bukti: ['WR1'] },
      b: { siapa: 'FS2', peringkat: [selakKayu, bukaKes], bukti: ['WR2'] },
      bantu: { peringkat: [tigaBungkus, padanTag] },
      ajar: ['WR1', 'WR2', 'WR3'],
      tasmi: [
        { bahagian: [{ id: 'nama', jenis: 'pasang', satu: true, kad: ['isaMina', 'usman', 'yazid'], bekas: ['warsy'], jawab: { usman: ['warsy'] }, lebih: ['isaMina', 'yazid'] }] },
        {
          bahagian: [
            { id: 'jalan', jenis: 'isi', jubin: ['ibnkathirPendek', 'madinah', 'basrah', 'nafiPendek', 'makkah'], ruang: { 1: ['madinah'], 2: ['nafiPendek'] } },
            { id: 'beza', jenis: 'asing', kad: ['mengajar', 'membaca'], bekas: ['diMadinah', 'diMesir'], jawab: { membaca: ['diMadinah'], mengajar: ['diMesir'] } },
          ],
        },
      ],
    },
    'FS-2': {
      a: { siapa: 'FS3', peringkat: [petaKoyak], bukti: ['WR1', 'WR2'] },
      b: { siapa: 'FS4', peringkat: [leraiBenang], bukti: ['FT1'] },
      bantu: { peringkat: [utasPertama, utasKedua, pemisah] },
      ajar: ['WR2', 'FT1', 'WR1'],
      tasmi: [
        {
          bahagian: [
            { id: 'rekod', jenis: 'pasang', satu: true, kad: ['madinah', 'fustat', 'nafiPendek', 'negeriMesir', 'rumahNil'], bekas: ['asal', 'tujuan', 'guru'], jawab: { negeriMesir: ['asal'], madinah: ['tujuan'], nafiPendek: ['guru'] }, lebih: ['fustat', 'rumahNil'] },
          ],
        },
        {
          bahagian: [
            {
              id: 'dua',
              jenis: 'asing',
              kad: ['fustat', 'nafiPendek', 'ibnAbiTaybah', 'madinah'],
              bekas: ['warsy', 'asbahani'],
              jawab: { nafiPendek: ['warsy'], madinah: ['warsy'], ibnAbiTaybah: ['asbahani'], fustat: ['asbahani'] },
            },
            { id: 'kata', jenis: 'garis', teks: [{ id: 'warsy', frasa: 4, jawab: [3], boleh: [2] }, { id: 'asbahani', frasa: 4, jawab: [2], boleh: [1] }] },
          ],
        },
      ],
    },
    'FS-3': {
      a: { siapa: 'FS5', peringkat: [duaRihal, duaFolio], bukti: ['WR3', 'FT1', 'FT2'] },
      b: { siapa: 'FS4', peringkat: [duaSarung], bukti: ['FT1', 'WR2'] },
      bantu: { peringkat: [masukBingkai, laraskanJidar, ketatKlip] },
      ajar: ['WR3', 'FT1', 'FT2', 'WR2'],
      tasmi: [
        {
          bahagian: [
            { id: 'pin', jenis: 'pilih', satu: true, kad: ['masjid', 'tiada', 'negeri'], jawab: ['negeri'] },
            { id: 'bukti', jenis: 'bukti', kad: ['WR2', 'FT1', 'WR3', 'FT2'], jawab: ['WR3', 'FT1'], boleh: ['FT2'] },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['takPernah', 'had', 'tua'], jawab: ['had'], tulis: true },
          ],
        },
        {
          bahagian: [
            {
              id: 'daunWarsy',
              jenis: 'halaman',
              rupa: 'daun',
              tajuk: ['warsyAmr', 'warsyNafi', 'warsyJalan'],
              tajukBetul: ['warsyNafi', 'warsyJalan'],
              isi: ['tempatFustat', 'muridNafi', 'tempatMadinah', 'guruMesir'],
              wajib: [['muridNafi'], ['tempatMadinah']],
              salah: ['tempatFustat'],
            },
            {
              id: 'daunAsbahani',
              jenis: 'halaman',
              rupa: 'daun',
              tajuk: ['asbahaniFustat', 'asbahaniWarsy', 'asbahaniGuru'],
              tajukBetul: ['asbahaniFustat', 'asbahaniGuru'],
              isi: ['tempatMasjid', 'muridTaybah', 'muridNafi', 'tempatFustat'],
              wajib: [['muridTaybah'], ['tempatFustat']],
              salah: ['tempatMasjid', 'muridNafi'],
            },
            { id: 'nota', jenis: 'sebab', satu: true, kad: ['sama', 'dua', 'kota'], jawab: ['dua'], tulis: true },
          ],
        },
      ],
    },
  },
}
export const { misi } = kandungan
