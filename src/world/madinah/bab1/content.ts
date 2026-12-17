/*
 * What the traveller hears and records in Bab 1.
 *
 * STATUS: placeholder text, waiting for the owner (17 Dec 2026: "mekanik dahulu, kita
 * menunggu teks"). The facts about Imam Nafi', Qalun and Warsh come from the owner's
 * references (01 Ghayat al-Nihayah, 02 Ma'rifat al-Qurra' al-Kibar), with book, volume and
 * page for each, and are checked by the owner before students see them. Nothing here may be
 * presented as a historical quotation. The words live in the language files under bab1.content.*
 *
 * The one statement used already, that Qalun and Warsh took their reading from Imam Nafi',
 * is the module's own premise as the owner set it out (CLAUDE.md: "Imam Nafi', rawi Qalun &
 * Warsy"); its reason text is still a placeholder.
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
  { id: 'qalun-1', from: 'manuskrip', status: 'menunggu-pemilik' },
  { id: 'warsy-1', from: 'kurma', status: 'menunggu-pemilik' },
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
export const NOTES: Note[] = [{ id: 'catatan-1', after: 'guru-1', status: 'menunggu-pemilik' }]

export const FIRST_NOTE = NOTES[0]
export const FIRST_QUESTION = QUESTIONS[0]
