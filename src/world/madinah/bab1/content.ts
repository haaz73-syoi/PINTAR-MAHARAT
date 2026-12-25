/*
 * What the traveller hears and records in Bab 1.
 *
 * STATUS: draft (25 Dec 2026), waiting for the owner. The facts are the owner's own register
 * (RAWI-Prompt, part 4: QL, WR, NF), which names 01 Ghayat al-Nihayah and 02 Ma'rifat al-Qurra':
 * Qalun M 1/326-327 and G 2/289; Warsh G 1/446 and M 1/323, 325; both among those who transmitted
 * from Nafi', G 2/288-289. semakan: BELUM: the owner checks them against the scans. Nothing here may
 * be presented as a historical quotation. The words live in the language files under bab1.content.*
 *
 * That Qalun and Warsh took their reading from Imam Nafi' is also the module's own premise as the
 * owner set it out (CLAUDE.md: "Imam Nafi', rawi Qalun & Warsy").
 */

export type ContentStatus = 'menunggu-pemilik' | 'draf' | 'lulus'

export interface Clue {
  id: string
  /** Who tells it (an NPC id, see places.ts). */
  from: 'manuskrip' | 'kurma'
  status: ContentStatus
}

/** Two clues in the market: one about Qalun, one about Warsh. */
export const CLUES: Clue[] = [
  { id: 'qalun-1', from: 'manuskrip', status: 'draf' },
  { id: 'warsy-1', from: 'kurma', status: 'draf' },
]

export interface Question {
  id: string
  /** Clues to hear first. */
  needs: string[]
  /** Choices (keys under bab1.content.<id>.choices); the first in this list is correct. Shown shuffled. */
  choices: string[]
  status: ContentStatus
}

/** The halaqah's short check, before writing: whose reading did Qalun and Warsh take? */
export const QUESTIONS: Question[] = [
  { id: 'guru-1', needs: ['qalun-1', 'warsy-1'], choices: ['nafi', 'pedagang', 'penjaga'], status: 'draf' },
]

export interface Note {
  id: string
  /** The question answered before this note may be written. */
  after: string
  status: ContentStatus
}

/** The first note for the Kitab Jejak Sanad. */
export const NOTES: Note[] = [{ id: 'catatan-1', after: 'guru-1', status: 'draf' }]

export const FIRST_NOTE = NOTES[0]
export const FIRST_QUESTION = QUESTIONS[0]
