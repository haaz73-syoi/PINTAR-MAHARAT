import type { PlaceId } from '../kota/kota'

/*
 * The histories of places (RAWI-Prompt, part 6: H01 to H48): never needed, never graded. Each may be
 * read at a small reading stand by the place itself (tempat.ts), and some are told by a resident as well.
 *
 * semakan: BELUM, all of them. The words, in our own summary and never as a quotation, are in
 * src/content/misi/sejarah.<language>.json, paragraph by paragraph in the order given here.
 */

/** A report from the two Sahihs; an account by a named historian or geographer; a related event whose exact spot is not known. */
export type JenisSejarah = 'hadis' | 'sejarah' | 'konteks'
export interface Sejarah {
  id: string
  kota: PlaceId
  /** Paragraph by paragraph: what kind of account it is, and its sources by their number in the owner's list. */
  isi: { jenis: JenisSejarah; sumber: string[] }[]
  /** A resident who tells of it. */
  siapa?: string
}

const hadis = (...sumber: string[]) => ({ jenis: 'hadis' as const, sumber })
const sejarah = (...sumber: string[]) => ({ jenis: 'sejarah' as const, sumber })
const konteks = (...sumber: string[]) => ({ jenis: 'konteks' as const, sumber })
const di = (kota: PlaceId, list: [string, Sejarah['isi'], string?][]): Sejarah[] => list.map(([id, isi, siapa]) => ({ id, kota, isi, siapa }))

export const SEJARAH: Sejarah[] = [
  ...di('madinah', [
    ['H01', [hadis('B428', 'B446')], 'MD7'],
    ['H02', [hadis('B1196')], 'MD7'],
    ['H03', [hadis('B917')], 'MD7'],
    ['H04', [hadis('B1392')], 'MD7'],
    ['H05', [sejarah('S1'), sejarah('S1')], 'MD7'],
    ['H06', [hadis('B1194')], 'MD2'],
    ['H07', [sejarah('S2'), hadis('B40', 'B403')]],
    ['H08', [konteks('B956'), konteks('S3')]],
    ['H09', [sejarah('S4')]],
    ['H10', [sejarah('S4', 'S5')]],
    ['H11', [hadis('B4084')]],
    ['H12', [konteks('B3039')]],
    ['H13', [konteks('B4072'), konteks('B1343')]],
    ['H14', [konteks('B4104')]],
    ['H15', [sejarah('S6')]],
    ['H16', [sejarah('S7')]],
    ['H17', [hadis('B1524'), sejarah('S8')]],
    ['H18', [hadis('Mu974b')]],
    ['H19', [konteks('B2048')], 'MD4'],
    ['H20', [konteks('B1461')]],
    ['H21', [konteks('B4899')], 'MD5'],
    ['H22', [konteks('B2868')]],
    ['H23', [konteks('B66')], 'MD3'],
    ['H24', [konteks('B159')]],
  ]),
  ...di('kufah', [
    ['H25', [sejarah('S9'), sejarah('S10')], 'KF2'],
    ['H26', [sejarah('S11'), sejarah('S12')], 'KF4'],
    ['H27', [sejarah('S10')]],
    ['H28', [sejarah('S10'), sejarah('S13')]],
  ]),
  ...di('makkah', [
    ['H29', [hadis('B3366')]],
    ['H30', [hadis('B3364')]],
    ['H31', [hadis('B3364')]],
    ['H32', [hadis('B3364'), hadis('Mu1218a')]],
    ['H33', [hadis('B3364', 'Mu1218a')]],
    ['H34', [konteks('B1635')], 'MK1'],
  ]),
  ...di('basrah', [
    ['H35', [sejarah('S14')], 'BS1'],
    ['H36', [sejarah('S15')], 'BS4'],
    ['H37', [sejarah('S16')], 'BS5'],
    ['H38', [konteks('S17')], 'BS2'],
  ]),
  ...di('damsyik', [
    ['H39', [sejarah('S18')], 'DS3'],
    ['H40', [sejarah('S19')], 'DS4'],
    ['H41', [sejarah('S20')], 'DS5'],
    ['H42', [sejarah('S21')], 'DS2'],
    ['H43', [sejarah('S22')]],
  ]),
  ...di('fustat', [
    ['H44', [sejarah('S23')], 'FS1'],
    ['H45', [sejarah('S24')], 'FS5'],
    ['H46', [konteks('S25')]],
  ]),
  ...di('baghdad', [
    ['H47', [sejarah('S26')], 'BG5'],
    ['H48', [sejarah('S27')], 'BG4'],
  ]),
]
export const sejarahOrang = (siapa: string) => SEJARAH.filter((s) => s.siapa === siapa).map((s) => s.id)

/** Where the owner's list points for each historical work. */
const PAUTAN: Record<string, string> = {
  S1: 'https://babelmadina.com/livre/s_wafa/206',
  S2: 'https://babelmadina.com/livre/s_wafa/374',
  S3: 'https://babelmadina.com/livre/s_wafa/342',
  S4: 'https://mc.dlib.nyu.edu/files/books/aub_aco000128/aub_aco000128_hi.pdf#page=61',
  S5: 'https://babelmadina.com/livre/s_wafa/341',
  S6: 'https://babelmadina.com/livre/s_wafa/370',
  S7: 'https://babelmadina.com/livre/s_wafa/371',
  S8: 'https://babelmadina.com/livre/s_wafa/490',
  S9: 'https://ablibrary.net/book_content/b/2661/54?lang=ar',
  S10: 'https://babelmadina.com/livre/s_kamil/412',
  S11: 'https://khzanah.com/books/23735/text/ar/265',
  S12: 'https://qurangallery.com/maktabah/book/12317/p/4384',
  S13: 'https://ablibrary.net/book_content/b/1928/242',
  S14: 'https://books.rafed.net/view/2401/page/348',
  S15: 'https://qurangallery.com/maktabah/book/12221/p/300',
  S16: 'https://khzanah.com/books/23735/text/ar/280',
  S17: 'https://www.safahat.org/books/30615370/1/',
  S18: 'https://qurangallery.com/maktabah/book/12221/p/1',
  S19: 'https://ablibrary.net/book_content/b/1926/467?lang=ar',
  S20: 'https://ar.wikisource.org/wiki/معجم_البلدان/الجزء_الثاني',
  S21: 'https://qurangallery.com/maktabah/book/1043/p/363',
  S22: 'https://ketabonline.com/ar/books/3109/read?index=5787777%2F5789414%2F5789415%2F5789428&page=1832&part=4',
  S23: 'https://ablibrary.net/book_content/b/10051/250',
  S24: 'https://ablibrary.net/book_content/b/10053/160?lang=ar',
  S25: 'https://ar.wikisource.org/wiki/سفرنامه',
  S26: 'https://khzanah.com/books/10808?pageIndex=113',
  S27: 'https://ablibrary.net/book_content/b/5901/129',
}
/** A source's words (`sumber.<kunci>`, with its number for the two Sahihs) and where to look it up. */
export function rujukanSejarah(id: string): { kunci: string; no?: string; url: string } {
  const q = /^(B|Mu)(\d+[a-z]?)$/.exec(id)
  return q ? { kunci: q[1], no: q[2], url: `https://sunnah.com/${q[1] === 'B' ? 'bukhari' : 'muslim'}:${q[2]}` } : { kunci: id, url: PAUTAN[id] }
}
