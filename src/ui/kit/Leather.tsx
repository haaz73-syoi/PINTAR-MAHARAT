import { Piece } from './Piece'

/** A great sheet of dark leather with an engraved corner in each corner, lying behind what it is put in. */
export function Leather() {
  return (
    <div className="leather" aria-hidden="true">
      <Piece name="penjuru" />
      <Piece name="penjuru" />
      <Piece name="penjuru" />
      <Piece name="penjuru" />
    </div>
  )
}
