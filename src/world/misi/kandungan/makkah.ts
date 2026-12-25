import type { Benda, Geser, Isi, KandunganKota, Padan, Tekan, V3 } from '../jenis'

/*
 * Makkah: "Asiah's Trust" (RAWI-Prompt, part 6). MK-1 A Guest's Introduction, MK-2 The Two Columns, MK-3
 * The Reversed Caption. Structure only; the words are in src/content/misi/makkah.<language>.json. The
 * sanctuary is never a place of play, and water is a story of its own: it is not what the imam is known for.
 */

/* ------------------------------------------------------------------ MK-1 */

/** The guest's vessel, filled to its line with the ladle and the measure. */
const isiBekas: Isi = {
  jenis: 'isi',
  tanda: 14,
  penuh: 20,
  besar: 3,
  kecil: 1,
  hias: [
    { id: 'tempayan', m: 'balang', at: [-0.34, 0, -0.17], s: 1.45 },
    { id: 'tempayan2', m: 'balang', at: [0.35, 0, -0.18], s: 1.2, r: 40 },
  ],
  akhir: [{ id: 'slipTetamu', m: 'helai', at: [0, 0.004, 0.27], u: [0.36, 0.1], k: 'bingkai', t: 'ibnkathir', r: -2 }],
}

/** A slip folded in three: its two leaves turn back over the title. */
const BADAN: [number, number] = [0.4, 0.21]
const SAYAP: [number, number] = [BADAN[0] / 2, BADAN[1]]
const bukaSlip: Tekan = {
  jenis: 'tekan',
  hias: [{ id: 'slip', m: 'helai', at: [0, 0.002, 0], u: BADAN, k: 'bingkai', t: 'ibnkathir|imamMakkah', w: '#efe3c4' }],
  titik: [-1, 1].map((s, i) => ({
    id: `lipat-${i + 1}`,
    at: [s * 0.03, 0.014, 0] as V3,
    benda: { id: `sayap${i}`, m: 'helai', at: [(s * BADAN[0]) / 4, 0.006 + i * 0.002, 0] as V3, u: SAYAP, w: '#e6d5ab' },
    gerak: 'buka' as const,
    ke: [(s * BADAN[0]) / 2, 0, 0] as V3,
  })),
}

/** Room for a family beside the circle: two mats, and their water between them. */
const TIKAR: [number, number] = [0.42, 0.5]
const hampar = (id: string, x: number): Benda => ({ id, m: 'helai', at: [x, 0.003, -0.02], u: TIKAR, k: 'anyam', w: '#cfae74' })
const duaTikar: Tekan = {
  jenis: 'tekan',
  hias: [-0.34, 0.34].map((x, i): Benda => ({ id: `tempat${i}`, m: 'rangka', at: [x, 0.0015, -0.02], u: [TIKAR[0] + 0.03, TIKAR[1] + 0.03], k: 'kotak' })),
  titik: [-0.34, 0.34].map((x, i) => ({ id: `tikar-${i + 1}`, at: [x, 0.11, -0.22] as V3, benda: { id: `gulung${i}`, m: 'tikar_gulung', at: [x, 0, -0.22] as V3, s: 0.74 }, jadi: hampar(`hampar${i}`, x) })),
}
const letakAir: Padan = {
  jenis: 'padan',
  hias: [hampar('tikarKiri', -0.34), hampar('tikarKanan', 0.34)],
  keping: [{ id: 'bekasTetamu', m: 'bekas_air', at: [0.34, 0.005, 0.12], s: 0.52, r: 30 }],
  slot: [{ id: 'tempatBekas', at: [0, 0.002, -0.06], terima: ['bekasTetamu'], rupa: { id: 'bulatan', m: 'rangka', at: [0, 0.0015, -0.06], u: [0.19, 0.19], k: 'bulat' } }],
}

/* ------------------------------------------------------------------ MK-2 */

/** A page of the circle's register, copied: the paper laid on it, two clips, and the copy lifted off. */
const DAFTAR: [number, number] = [0.42, 0.32]
const daftar: Benda = { id: 'halaman', m: 'helai', at: [0, 0.002, 0], u: DAFTAR, k: 'bingkai,baris,sudut:bintang', w: '#e6d4a9' }
const kertasSalin = (id: string): Benda => ({ id, m: 'helai', at: [0, 0.008, 0], u: DAFTAR, k: 'surih,sudut:bintang' })
const KLIP = [-0.12, 0.12]
const samakanBucu: Geser = {
  jenis: 'geser',
  hias: [daftar],
  benda: [{ id: 'salinan', benda: kertasSalin('salinan'), dari: [-0.3, 0.008, 0.1], ke: [0.3, 0.008, 0.1], mula: 0.9, sasar: 0.5, lintang: { ke: [0, 0, -0.26], mula: 0.02, sasar: 0.385 } }],
}
const pasangKlip: Padan = {
  jenis: 'padan',
  hias: [daftar, kertasSalin('salinanTetap')],
  keping: [
    { id: 'klip-1', m: 'klip', at: [-0.34, 0, 0.1], s: 1.35, r: 28 },
    { id: 'klip-2', m: 'klip', at: [0.34, 0, 0.12], s: 1.35, r: -40 },
  ],
  slot: KLIP.map((x, i) => ({ id: `tepi-${i + 1}`, at: [x, 0.011, -0.15] as V3, terima: ['klip-1', 'klip-2'], rupa: { id: `tempatKlip${i}`, m: 'rangka', at: [x, 0.0125, -0.145] as V3, u: [0.05, 0.1] as [number, number], k: 'kotak' } })),
}
const angkatSalinan: Tekan = {
  jenis: 'tekan',
  hias: [daftar, ...KLIP.map((x, i): Benda => ({ id: `klipTetap${i}`, m: 'klip', at: [x, 0.011, -0.15], s: 1.35 }))],
  titik: [{ id: 'bucu', at: [0.18, 0.012, 0.13], benda: kertasSalin('salinanAngkat'), jadi: { id: 'salinanSiap', m: 'helai', at: [0, 0.012, 0.03], u: DAFTAR, k: 'bingkai', t: 'ibnkathir|mujahid|dirbas', w: '#f3e8c8' } }],
}

/** Two copies side by side, and a ruler brought under their marks. */
const SALIN: [number, number] = [0.3, 0.4]
const samakanSalinan: Geser = {
  jenis: 'geser',
  hias: [{ id: 'salinanSatu', m: 'helai', at: [-0.18, 0.002, 0], u: SALIN, k: 'baris,tajuk,kanan:bulat' }],
  benda: [
    { id: 'salinanDua', benda: { id: 'salinanDua', m: 'helai', at: [0.18, 0.003, 0], u: SALIN, k: 'baris,tajuk,kiri:bulat', w: '#e9dab2' }, dari: [0.18, 0.003, -0.16], ke: [0.18, 0.003, 0.16], mula: 0.94, sasar: 0.5 },
    { id: 'pembaris', benda: { id: 'pembaris', m: 'pembaris', at: [0, 0.008, 0.045], s: 1.35 }, dari: [0, 0.008, -0.175], ke: [0, 0.008, 0.265], mula: 1, sasar: 0.5 },
  ],
  akhir: [{ id: 'barisMurid', m: 'helai', at: [0, 0.02, 0.17], u: [0.42, 0.14], k: 'bingkai', t: 'abuamr|ibnkathir', w: '#f3e8c8' }],
}

/** Two pockets under the tabs of a folder, then the tabs are buttoned down. */
const TAB: [string, number][] = [['daun', -0.17], ['bintang', 0.17]]
const POKET: [number, number] = [0.24, 0.24]
const folder: Benda = { id: 'folder', m: 'helai', at: [0, 0.002, -0.03], u: [0.72, 0.4], k: 'bingkai,emas,datar', w: '#6b4228' }
const tab = ([k, x]: [string, number]): Benda => ({ id: `lidah-${k}`, m: 'helai', at: [x, 0.012, -0.17], u: [0.13, 0.075], k: `tengah:${k}`, w: '#e8d29a' })
const poket = (k: string, at: V3, r = 0): Benda => ({ id: `poket-${k}`, m: 'helai', at, u: POKET, k: `bingkai,tengah:${k}`, w: '#b98b52', r })
const poketTab: Padan = {
  jenis: 'padan',
  hias: [folder, ...TAB.map(tab)],
  keping: [poket('bintang', [-0.17, 0.004, 0.31], 90), poket('daun', [0.17, 0.004, 0.31], 90)],
  slot: TAB.map(([k, x]) => ({ id: `tab-${k}`, at: [x, 0.0075, -0.03] as V3, terima: [`poket-${k}`], rupa: { id: `petakPoket-${k}`, m: 'rangka', at: [x, 0.0045, -0.03] as V3, u: [POKET[0] + 0.014, POKET[1] + 0.014] as [number, number], k: 'kotak' } })),
}
const butangTab: Tekan = {
  jenis: 'tekan',
  hias: [folder, ...TAB.map(([k, x]) => poket(k, [x, 0.0075, -0.03])), ...TAB.map(tab)],
  titik: TAB.map(([k, x], i) => ({ id: `butang-${i + 1}`, at: [x, 0.018, -0.17] as V3, jadi: { id: `kancing-${k}`, m: 'lilin', at: [x, 0.013, -0.17] as V3, s: 0.72 } })),
}

/* ------------------------------------------------------------------ MK-3 */

/** Three bundles go back on the chests whose straps they share. */
const CORAK: [string, string][] = [['polos', '#8c3a24'], ['belang', '#2f6b52'], ['titik', '#3b4f86']]
const PETI_Z = -0.19
const petiKayu = (k: string, w: string, x: number): Benda => ({ id: `kotak-${k}`, m: 'peti_kayu', at: [x, 0, PETI_Z], s: 0.78, k, w })
const bungkusan: Padan = {
  jenis: 'padan',
  hias: CORAK.map(([k, w], i) => petiKayu(k, w, (i - 1) * 0.36)),
  keping: [
    { id: 'bungkus-titik', m: 'kain_lipat', at: [-0.36, 0, 0.2], s: 0.72, r: 14, k: 'titik', w: '#3b4f86' },
    { id: 'bungkus-polos', m: 'kain_lipat', at: [0, 0, 0.23], s: 0.72, r: -9, k: 'polos', w: '#8c3a24' },
    { id: 'bungkus-belang', m: 'kain_lipat', at: [0.36, 0, 0.2], s: 0.72, r: 22, k: 'belang', w: '#2f6b52' },
  ],
  slot: CORAK.map(([k], i) => ({ id: `peti-${k}`, at: [(i - 1) * 0.36, 0.236, PETI_Z] as V3, terima: [`bungkus-${k}`] })),
  akhir: [
    { id: 'draf', m: 'sampul', at: [-0.1, 0.003, 0.2], s: 1.15, r: -6, w: '#ead9ae' },
    { id: 'meterai', m: 'lilin', at: [-0.1, 0.008, 0.21], s: 0.75 },
    { id: 'salinanMurid', m: 'helai', at: [0.16, 0.003, 0.2], u: [0.25, 0.13], k: 'bingkai', t: 'ibnkathir|abuamr', r: 5 },
  ],
}

/** The receipt's band tells which of three folders; then both of its ties come off. */
const FOLDER: [number, number] = [0.25, 0.32]
const pilihFolder: Padan = {
  jenis: 'padan',
  hias: CORAK.flatMap(([k, w], i): Benda[] => [
    { id: `map-${k}`, m: 'helai', at: [(i - 1) * 0.31, 0.003, -0.1], u: FOLDER, k: 'bingkai', w: '#7a4c2c' },
    { id: `tali-${k}`, m: 'jalur', at: [(i - 1) * 0.31, 0.006, -0.15], u: [FOLDER[0] + 0.006, 0.05], k, w },
  ]),
  keping: [{ id: 'resit', m: 'jalur', at: [0, 0.003, 0.22], u: [0.2, 0.05], k: 'titik', w: '#3b4f86', r: -8 }],
  slot: CORAK.map(([k], i) => ({ id: `folder-${k}`, at: [(i - 1) * 0.31, 0.007, -0.04] as V3, terima: k === 'titik' ? ['resit'] : [], rupa: { id: `petakResit-${k}`, m: 'rangka', at: [(i - 1) * 0.31, 0.0055, -0.04] as V3, u: [0.212, 0.06] as [number, number], k: 'kotak' } })),
}
const MAP: [number, number] = [0.42, 0.3]
const bukaIkatan: Tekan = {
  jenis: 'tekan',
  hias: [{ id: 'map', m: 'helai', at: [0, 0.003, 0], u: MAP, k: 'bingkai', w: '#7a4c2c' }],
  titik: [-0.11, 0.11].map((x, i) => ({ id: `ikatan-${i + 1}`, at: [x, 0.012, 0.02] as V3, benda: { id: `reben${i}`, m: 'jalur', at: [x, 0.007 + i * 0.001, 0] as V3, u: [MAP[1] + 0.008, 0.042] as [number, number], r: 90, k: 'titik', w: '#3b4f86' }, gerak: 'geser' as const, ke: [x > 0 ? 0.22 : -0.22, -0.003, 0.06] as V3 })),
  akhir: [{ id: 'helaianBasrah', m: 'helai', at: [0, 0.012, 0.01], u: [0.37, 0.25], k: 'bingkai', t: 'abuamr|ibnkathir', w: '#f3e8c8' }],
}

/** Two of the three sleeves are still wet. */
const SARUNG: [number, number] = [0.25, 0.3]
const sarungKering: Padan = {
  jenis: 'padan',
  keping: [{ id: 'helaianBersih', m: 'helai', at: [0, 0.003, 0.24], u: [0.27, 0.2], k: 'bingkai,baris', w: '#f3e8c8', r: 4 }],
  slot: [
    { id: 'sarungBasah-1', at: [-0.31, 0.008, -0.1], r: 90, terima: [], rupa: { id: 's1', m: 'helai', at: [-0.31, 0.003, -0.1], u: SARUNG, k: 'basah', w: '#c9b482' } },
    { id: 'sarungBasah-2', at: [0, 0.008, -0.1], r: 90, terima: [], rupa: { id: 's2', m: 'helai', at: [0, 0.003, -0.1], u: SARUNG, k: 'basah', w: '#c4ad78' } },
    { id: 'sarungKering', at: [0.31, 0.008, -0.1], r: 90, terima: ['helaianBersih'], rupa: { id: 's3', m: 'helai', at: [0.31, 0.003, -0.1], u: SARUNG, w: '#dcc994' } },
  ],
}
const ikatReben: Tekan = {
  jenis: 'tekan',
  hias: [
    { id: 'sarung', m: 'helai', at: [0, 0.003, 0], u: [0.42, 0.3], k: 'bingkai', w: '#dcc994' },
    { id: 'jendela', m: 'helai', at: [0, 0.006, 0], u: [0.27, 0.19], k: 'baris', w: '#f3e8c8' },
  ],
  titik: [-0.165, 0.165].map((x, i) => ({ id: `simpul-${i + 1}`, at: [x, 0.012, 0.02] as V3, jadi: { id: `rebenSiap${i}`, m: 'jalur', at: [x, 0.009, 0] as V3, u: [0.31, 0.036] as [number, number], r: 90, k: 'belang', w: '#2f6b52' } })),
}

/* ------------------------------------------------------------------ the three missions */

const kandungan: KandunganKota = {
  misi: {
    'MK-1': {
      a: { siapa: 'MK1', peringkat: [isiBekas], bukti: ['IK1'] },
      b: {
        siapa: 'MK2',
        // From the door of the water house round its corner, down the street, to the lodging.
        iring: { jalan: [[-59.5, 32.4], [-63, 31], [-66.6, 27], [-66.4, 15.5], [-61, 9], [-61, -13]], tanda: [3, 5] },
        peringkat: [bukaSlip],
        bukti: ['IK2'],
      },
      bantu: { peringkat: [duaTikar, letakAir] },
      ajar: ['IK1', 'IK2'],
      tasmi: [
        { bahagian: [{ id: 'nama', jenis: 'isi', jubin: ['habib', 'makki', 'abdullah', 'madani', 'kathir'], ruang: { 1: ['abdullah'], 2: ['kathir'], 3: ['makki'] } }] },
        {
          bahagian: [
            { id: 'salam', jenis: 'isi', jubin: ['air', 'bacaan', 'basrah', 'niaga', 'makkah'], ruang: { 1: ['bacaan'], 2: ['makkah'] } },
            { id: 'maksud', jenis: 'pilih', satu: true, kad: ['air', 'memimpin', 'lahir'], jawab: ['memimpin'], tulis: true },
          ],
        },
      ],
    },
    'MK-2': {
      a: { siapa: 'MK3', peringkat: [samakanBucu, pasangKlip, angkatSalinan], bukti: ['IK3'] },
      b: { siapa: 'MK4', peringkat: [samakanSalinan], bukti: ['IK4', 'AM1'] },
      bantu: { peringkat: [poketTab, butangTab] },
      ajar: ['IK2', 'IK3', 'IK4', 'AM1'],
      tasmi: [
        { bahagian: [{ id: 'poket', jenis: 'asing', kad: ['abuamr', 'mujahid', 'dirbas'], bekas: ['guru', 'murid'], jawab: { mujahid: ['guru'], dirbas: ['guru'], abuamr: ['murid'] } }] },
        {
          bahagian: [
            { id: 'kata', jenis: 'garis', teks: [{ id: 'memimpin', frasa: 3, jawab: [1], boleh: [2] }, { id: 'belajar', frasa: 3, jawab: [1], boleh: [2] }] },
            { id: 'peranan', jenis: 'pasang', satu: true, kad: ['belajar', 'memimpin'], bekas: ['ibnkathirPendek', 'abuamrPendek'], jawab: { belajar: ['abuamrPendek'], memimpin: ['ibnkathirPendek'] } },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['semua', 'kata', 'kecil'], jawab: ['kata'], tulis: true },
          ],
        },
      ],
    },
    'MK-3': {
      a: { siapa: 'MK5', peringkat: [bungkusan], bukti: ['IK4'] },
      b: { siapa: 'MK3', peringkat: [pilihFolder, bukaIkatan], bukti: ['AM2', 'AM3'] },
      bantu: { peringkat: [sarungKering, ikatReben] },
      ajar: ['IK3', 'IK4', 'AM2', 'AM3', 'IK2'],
      tasmi: [
        {
          bahagian: [
            { id: 'panah', jenis: 'rajah', kad: ['ibnkathirPendek', 'abuamrPendek'], garis: ['ajar'], mula: ['abuamrPendek>ibnkathirPendek:ajar'], jawab: ['ibnkathirPendek>abuamrPendek:ajar'] },
            { id: 'bukti', jenis: 'bukti', kad: ['IK2', 'IK4', 'AM3', 'AM2'], jawab: ['IK4', 'AM2'] },
            { id: 'sebab', jenis: 'sebab', satu: true, kad: ['terbalik', 'betul', 'tiada'], jawab: ['betul'], tulis: true },
          ],
        },
        {
          bahagian: [
            {
              id: 'pengenalan',
              jenis: 'halaman',
              rupa: 'surat',
              tajuk: ['makkahBasrah', 'songsangTajuk', 'rantai'],
              tajukBetul: ['makkahBasrah', 'rantai'],
              isi: ['muridnya', 'mujahidGuru', 'songsang', 'peranan', 'dirbasGuru', 'kotaSalah'],
              wajib: [['mujahidGuru', 'dirbasGuru'], ['peranan'], ['muridnya']],
              salah: ['songsang', 'kotaSalah'],
              tulis: true,
            },
          ],
        },
      ],
    },
  },
}
export const { misi } = kandungan
