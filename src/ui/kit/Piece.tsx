/** One of the gold, leather and enamel pieces in public/hud (modelled in Blender; public/hud/SUMBER.md). */
export function Piece({ name, className }: { name: string; className?: string }) {
  return <img className={className} src={`/hud/${name}.webp`} alt="" draggable={false} decoding="async" />
}
