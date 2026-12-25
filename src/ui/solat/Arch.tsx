import type { Prayer } from '../../solat/waktu'
import { Piece } from '../kit/Piece'

/** The light in which each prayer comes in. */
const LIGHT: Record<Prayer, 'siang' | 'senja' | 'malam'> = { subuh: 'malam', zohor: 'siang', asar: 'siang', maghrib: 'senja', isyak: 'malam' }

/** Masjid Nabawi of the game, seen through a golden arch in the light of that prayer. */
export function Arch({ prayer }: { prayer: Prayer }) {
  return <Piece name={`masjid-${LIGHT[prayer]}`} className="arch" />
}
