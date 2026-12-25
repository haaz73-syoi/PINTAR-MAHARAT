/*
 * What a city's missions are made of, as data (the owner's RAWI-Prompt). No words here: those are in
 * src/content/misi/<city>.<language>.json, under the same names. Two kinds of play:
 *
 *  - a stage (Peringkat): something done by hand at a small 3D table, for a resident or the teacher;
 *  - a part (Bahagian): something laid out for the teacher in Tasmi', checked against the sources.
 *
 * The rules of the first are in langkah.ts, of the second in tasmi.ts; both are plain functions.
 */
export type V3 = [number, number, number]

/** A thing on the table: a model of barang.glb or a flat thing the game draws (meja/rata.ts). */
export interface Benda {
  id: string
  m: string
  /** Metres from the middle of the table; y from its top. */
  at: V3
  /** Turn about the upright, in degrees. */
  r?: number
  s?: number
  /** Its dye. */
  w?: string
  /** Writing on it, as the manuscripts have it (Arabic names, never recitation): a key of tulisan.ts. */
  t?: string
  /** Lies at another angle: tilt towards the eye, in degrees. */
  c?: number
  /** Pattern stamped on it: daun, bintang, ombak, … or a number. */
  k?: string
  /** Width and depth of a flat thing, in metres. */
  u?: [number, number]
  /** What is fastened to it and goes where it goes: a page on its cover, the face on a cover's other side. */
  lekat?: Benda[]
}

/** How a cover comes away when it is opened: `buka` turns a sheet over, `lipat` a stiff board, which comes down flat. */
export type Gerak = 'angkat' | 'geser' | 'laci' | 'tutup' | 'buka' | 'lipat' | 'gulung'

interface Asas {
  /** The surface: a wooden desk, a corner of a store room, a boat's floor, sand under an awning. */
  latar?: 'meja' | 'bilik' | 'perahu' | 'pasir'
  /** Things that only stand there. */
  hias?: Benda[]
  /** What shows once the stage is done: the page made whole, the paper under the cover. */
  akhir?: Benda[]
  /** Offers a stronger contrast: faint marks to be seen against the light. */
  kontras?: boolean
}

/** Look behind things: open or move each, then pick up what was under it. */
export interface Cari extends Asas {
  jenis: 'cari'
  tempat: { id: string; benda: Benda; gerak: Gerak; /** the way it goes, metres */ ke?: V3; isi?: Benda }[]
}
/** Fit pieces into the places that match them. */
export interface Padan extends Asas {
  jenis: 'padan'
  keping: Benda[]
  slot: { id: string; at: V3; r?: number; c?: number; terima: string[]; /** what marks the place */ rupa?: Benda }[]
  /** The places are filled one after another. */
  tertib?: boolean
  /** The pieces lie in a stack, the top one first: only that one can be lifted. */
  susun?: boolean
  /** Pieces must also be turned right way up: quarter turns each starts with. */
  putar?: Record<string, number>
}
/** Slide things until they line up. Values run from 0 to 1 along the way. */
export interface Geser extends Asas {
  jenis: 'geser'
  /** Offers to line everything up with one tap. */
  selaras?: boolean
  benda: { id: string; benda: Benda; dari: V3; ke: V3; /** where along the way it starts and belongs */ mula: number; sasar: number; /** a second way across (0 to 1): how far, not where */ lintang?: { ke: V3; mula: number; sasar: number } }[]
}
/** Rub or brush a sheet until what is under shows. */
export interface Gosok extends Asas {
  jenis: 'gosok'
  helai: Benda
  /** Across and down. */
  petak: [number, number]
  /** What is held: a cloth for rubbing, a brush. */
  alat: string
  /** How the sheet looks before it is rubbed (a pattern of meja/lukis.ts): dust, chalk. */
  kotor?: string
}
/** Touch points: folds, latches, straps, ties. In order, or any. `tali`: a cord follows the finger. */
export interface Tekan extends Asas {
  jenis: 'tekan'
  titik: { id: string; at: V3; /** what is there before, and after */ benda?: Benda; jadi?: Benda; gerak?: Gerak; ke?: V3 }[]
  tertib?: boolean
  tali?: { w: string; /** starts wound and comes off */ lepas?: boolean; mula?: V3 }
}
/** Fill a vessel to its line with a big ladle and a small measure. */
export interface Isi extends Asas {
  jenis: 'isi'
  tanda: number
  penuh: number
  besar: number
  kecil: number
}
/** Push crates along the lanes of a landing until each is on its mark. '#': stopped, 'o': mark. */
export interface Tolak extends Asas {
  jenis: 'tolak'
  petak: string[]
  mula: [number, number]
  peti: [number, number][]
}
/** Take what the teacher's order asks for from a counter; the order is paid already. */
export interface Ambil extends Asas {
  jenis: 'ambil'
  barang: Benda[]
  senarai: Record<string, number>
  /** From a tray, not from a shop: nothing is paid. */
  percuma?: boolean
}
export type Peringkat = Cari | Padan | Geser | Gosok | Tekan | Isi | Tolak | Ambil

/* ------------------------------------------------------------------ Tasmi' */

interface Inti {
  id: string
}
/** Sentences with gaps, filled from a tray of tiles. `ayat`: how many sentences; gaps are {{1}}, {{2}} in them. */
export interface IsiRuang extends Inti {
  jenis: 'isi'
  jubin: string[]
  ruang: Record<string, string[]>
}
/** Cards into places: pairs, groups or pins on a map. A card may have more than one right place. */
export interface Asing extends Inti {
  jenis: 'pasang' | 'asing' | 'peta'
  kad: string[]
  bekas: string[]
  jawab: Record<string, string[]>
  /** Each place takes one card only (pairs). */
  satu?: boolean
  /** Cards that belong nowhere (a wrong name in the tray); they stay in the tray. */
  lebih?: string[]
}
/** What a line between two names says. ajar: "taught recitation to". */
export type Hubungan = 'ajar' | 'kerabat' | 'ganti' | 'nama'
/** A diagram: names joined by lines that have a direction. */
export interface Rajah extends Inti {
  jenis: 'rajah'
  kad: string[]
  garis: Hubungan[]
  /** "from>to:ajar" */
  jawab: string[]
  /** Lines already there: some to be kept, some wrong and to be taken away or turned. */
  mula?: string[]
}
/** Underline the words that decide the matter. */
export interface Garis extends Inti {
  jenis: 'garis'
  /** How each text is cut: how many phrases, and which are to be marked. */
  teks: { id: string; frasa: number; jawab: number[]; /** true of them as well, but not asked for */ boleh?: number[] }[]
}
/** Choose cards: evidence that supports, or the reason. */
export interface Pilih extends Inti {
  jenis: 'bukti' | 'sebab' | 'pilih' | 'tanda'
  kad: string[]
  jawab: string[]
  /** Not needed, not wrong. */
  boleh?: string[]
  /** One only. */
  satu?: boolean
  /** The traveller may add words of their own (kept, never judged). */
  tulis?: boolean
}
/** Compose a page: a title, then what it holds, in one's own order. */
export interface Halaman extends Inti {
  jenis: 'halaman'
  rupa: 'halaman' | 'poster' | 'surat' | 'daun' | 'kad' | 'profil'
  tajuk: string[]
  tajukBetul: string[]
  isi: string[]
  /** Each of these must be there (one of a set is enough). */
  wajib: string[][]
  /** Statements no source supports. */
  salah: string[]
  tulis?: boolean
}
export type Bahagian = IsiRuang | Asing | Rajah | Garis | Pilih | Halaman

/* ------------------------------------------------------------------ missions */

/** A discovery: whom to ask, what to do for them, and what they then show. */
export interface Penemuan {
  siapa: string
  peringkat: Peringkat[]
  /** Statements it brings (keys of bukti.ts). */
  bukti: string[]
  /** First walk with them (iring.ts): from where they wait, by these points, to their own place. `tanda`: the points marked on the way. */
  iring?: { jalan: [number, number][]; tanda: number[] }
}
export interface Misi {
  a: Penemuan
  b: Penemuan
  /** The teacher's request. `di`: whose stall it is fetched from; without, it is done beside the teacher. */
  bantu: { di?: string; peringkat: Peringkat[] }
  /** What is read with the teacher: every statement the two games rest on. */
  ajar: string[]
  tasmi: [Permainan, Permainan]
}
export interface Permainan {
  bahagian: Bahagian[]
}
export interface KandunganKota {
  misi: Record<string, Misi>
}
