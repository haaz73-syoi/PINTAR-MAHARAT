/*
 * The evidence register: every statement the missions teach or ask about, and where it stands in the two
 * books the owner chose (RAWI-Prompt, part 4). The words are in src/content/misi/umum.<language>.json
 * under bukti.<id>; here are only the places and the short Arabic passages the owner's document quotes.
 *
 * semakan: BELUM. The owner checks each against the scanned pages before it counts as verified. Nothing
 * may be added here without a book, a volume and a page.
 */
export type Kitab = 'G' | 'M'
export interface Tempat {
  /** Volume/page as printed, the page of the scan, the number of the biography. */
  hlm: string
  pdf: string
  no: number
}
/** G: Ibn al-Jazari, Ghayat al-Nihayah. M: al-Dhahabi, Ma'rifat al-Qurra' al-Kibar (ed. Altikulac), vol. 1. */
export const RUJUKAN: Record<string, Partial<Record<Kitab, Tempat>>> = {
  NF: { G: { hlm: '2/288–289', pdf: '841–842', no: 3718 }, M: { hlm: '1/241', pdf: '241', no: 47 } },
  AJ: { G: { hlm: '2/333', pdf: '886', no: 3882 }, M: { hlm: '1/172', pdf: '172', no: 31 } },
  QL: { G: { hlm: '2/289', pdf: '842', no: 3718 }, M: { hlm: '1/326–327', pdf: '326–327', no: 81 } },
  WR: { G: { hlm: '1/446', pdf: '447', no: 2090 }, M: { hlm: '1/323, 325', pdf: '323, 325', no: 80 } },
  AS: { G: { hlm: '1/315', pdf: '316', no: 1496 }, M: { hlm: '1/204', pdf: '204', no: 38 } },
  HZ: { G: { hlm: '1/236', pdf: '237', no: 1190 }, M: { hlm: '1/251–252', pdf: '251–252', no: 51 } },
  KS: { G: { hlm: '1/474', pdf: '475', no: 2212 }, M: { hlm: '1/296', pdf: '296', no: 68 } },
  IK: { G: { hlm: '1/396', pdf: '397', no: 1852 }, M: { hlm: '1/197–199', pdf: '197–199', no: 37 } },
  AM: { G: { hlm: '1/262–263', pdf: '263–264', no: 1283 }, M: { hlm: '1/223', pdf: '223', no: 44 } },
  YQ: { G: { hlm: '2/336', pdf: '889', no: 3891 }, M: { hlm: '1/328', pdf: '328', no: 82 } },
  IA: { G: { hlm: '1/380–381', pdf: '381–382', no: 1790 }, M: { hlm: '1/186–187', pdf: '186–187', no: 36 } },
  FT: { G: { hlm: '1/333', pdf: '334', no: 1565 }, M: { hlm: '1/459–461', pdf: '459–461', no: 185 } },
  KH: { G: { hlm: '1/246–247', pdf: '247–248', no: 1235 }, M: { hlm: '1/419', pdf: '419', no: 142 } },
}

export interface Bukti {
  /** Which of the two books the owner's register names for this statement. */
  dari: Kitab[]
  /** Supporting words, exactly as the owner's document gives them. */
  ar?: string
}
const GM: Kitab[] = ['G', 'M']
/** NF1 belongs to the entry NF. */
export const BUKTI: Record<string, Bukti> = {
  NF1: { dari: GM },
  NF2: { dari: GM },
  NF3: { dari: ['G'], ar: 'وانتهت إليه رئاسة القراءة بالمدينة' },
  NF4: { dari: ['G'] },
  AJ1: { dari: GM },
  AJ2: { dari: GM },
  AJ3: { dari: GM },
  AJ4: { dari: GM },
  AJ5: { dari: ['G'], ar: 'كان أبو جعفر رجلا صالحا يقرئ الناس بالمدينة' },
  QL1: { dari: GM },
  QL2: { dari: ['M'], ar: 'لم يزل يقرأ على نافع حتى مهر وحذق' },
  QL3: { dari: ['M'] },
  WR1: { dari: GM },
  WR2: { dari: ['M'], ar: 'خرجت من مصر لأقرأ على نافع' },
  WR3: { dari: GM },
  AS1: { dari: ['G'], ar: 'شيخ الإقراء بالكوفة' },
  AS2: { dari: ['M'] },
  HZ1: { dari: GM },
  HZ2: { dari: ['M'], ar: 'يجلب الزيت من العراق إلى حلوان' },
  HZ3: { dari: ['M'] },
  KS1: { dari: GM },
  KS2: { dari: ['G'], ar: 'رئاسة الإقراء بالكوفة بعد حمزة الزيات' },
  KS3: { dari: ['M'] },
  IK1: { dari: ['G'] },
  IK2: { dari: ['G'], ar: 'إمام أهل مكة في القراءة' },
  IK3: { dari: ['M'] },
  IK4: { dari: ['M'] },
  AM1: { dari: ['G'] },
  AM2: { dari: ['G'] },
  AM3: { dari: ['M'], ar: 'شيخ القراء بالبصرة' },
  YQ1: { dari: ['G'], ar: 'وإمام أهل البصرة ومقرئها' },
  YQ2: { dari: GM },
  YQ3: { dari: ['G'] },
  IA1: { dari: GM },
  IA2: { dari: ['G'], ar: 'وكان إمام الجامع بدمشق' },
  IA3: { dari: ['M'] },
  IA4: { dari: ['G'], ar: 'روى القراءة عنه عرضا يحيى بن الحارث الذماري' },
  IA5: { dari: ['G'] },
  FT1: { dari: ['G'], ar: 'قرأت على أبي القاسم بن داود بن أبي طيبة بالفسطاط' },
  FT2: { dari: ['G'] },
  KH1: { dari: GM },
  KH2: { dari: ['M'], ar: 'قرأ على سليم، عن حمزة' },
  KH3: { dari: ['M'] },
  KH4: { dari: ['G'] },
}
export const kodOf = (id: string) => id.slice(0, 2)
export const tempatOf = (id: string) => BUKTI[id].dari.map((k) => ({ kitab: k, ...RUJUKAN[kodOf(id)][k]! }))

/** The ten imams, each with one profile, in the order the journey meets them; and the readers under them. */
export interface Profil {
  id: string
  bukti: string[]
  /** Further reading: offered once a mission about them has been accepted, never asked about. */
  lanjut?: string[]
}
export const IMAM: (Profil & { bawah?: Profil[] })[] = [
  { id: 'abujafar', bukti: ['AJ1', 'AJ3'], lanjut: ['AJ2', 'AJ5'] },
  { id: 'nafi', bukti: ['NF1', 'NF3', 'NF4'], lanjut: ['NF2'], bawah: [{ id: 'qalun', bukti: ['QL1', 'QL2'], lanjut: ['QL3'] }, { id: 'warsy', bukti: ['WR1', 'WR2', 'WR3'] }] },
  { id: 'asim', bukti: ['AS1', 'AS2'] },
  { id: 'hamzah', bukti: ['HZ1', 'HZ3'], lanjut: ['HZ2'] },
  { id: 'kisai', bukti: ['KS1', 'KS2'], lanjut: ['KS3'] },
  { id: 'ibnkathir', bukti: ['IK1', 'IK2', 'IK3', 'IK4'] },
  { id: 'abuamr', bukti: ['AM1', 'AM2', 'AM3'] },
  { id: 'yaqub', bukti: ['YQ1', 'YQ2', 'YQ3'] },
  { id: 'ibnamir', bukti: ['IA1', 'IA4', 'IA5'], lanjut: ['IA2', 'IA3'] },
  { id: 'khalaf', bukti: ['KH1', 'KH2', 'KH3'], lanjut: ['KH4'] },
]
