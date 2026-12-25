import type { PlaceId } from '../kota/kota'

/*
 * The histories of places (RAWI-Prompt, part 6: H01 to H48): never needed, never graded. Each may be
 * read at a small reading stand by the place itself, or asked of a resident who works there.
 *
 * semakan: BELUM, all of them. The words are in src/content/misi/sejarah.<language>.json.
 */
export interface Sejarah {
  id: string
  kota: PlaceId
  /** The place it belongs to; where its stand is, tempat.ts knows. */
  di: string
  /** A resident who tells it as well. */
  siapa?: string
  /** Sources by their number in the owner's list. */
  sumber: string[]
}
export const SEJARAH: Sejarah[] = []
export const sejarahOrang = (siapa: string) => SEJARAH.filter((s) => s.siapa === siapa).map((s) => s.id)
