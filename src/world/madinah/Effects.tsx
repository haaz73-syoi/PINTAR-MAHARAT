import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

/**
 * High quality only: soft shade where things meet (under eaves, at the foot of walls, between
 * stones) and a glow on what is truly bright. When the frame rate sinks
 * the costly two go and the rest stays, so no material has to be rebuilt in the middle of play.
 * `shade`: how deep that soft shade is (less where the buildings carry theirs already).
 */
export function Effects({ full, shade = 2.4 }: { full: boolean; shade?: number }) {
  return (
    <EffectComposer key={full ? 'full' : 'lite'} multisampling={4} enableNormalPass={false}>
      {full ? <N8AO halfRes quality="performance" aoRadius={1.6} distanceFalloff={1} intensity={shade} color="#1d120a" /> : <></>}
      {full ? <Bloom mipmapBlur luminanceThreshold={1.15} luminanceSmoothing={0.3} intensity={0.35} radius={0.7} /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.3} darkness={0.35} />
    </EffectComposer>
  )
}
