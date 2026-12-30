import type { HeroId } from '../../firebase/heroes'
import { Piece } from './Piece'

/** A traveller's face in its ring of gold (as on the HUD). Its size is the width given to it. */
export function Muka({ hero, className = '' }: { hero: HeroId; className?: string }) {
  return (
    <span className={'muka ' + className} aria-hidden="true">
      <Piece name={`potret-${hero}`} />
      <Piece name="cincin-potret" />
    </span>
  )
}
