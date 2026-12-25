import type { Panel as Buka } from '../../../world/misi/store'
import { AjarPanel, BualPanel, GuruPanel, HasilPanel, NotaPanel } from './Bual'
import { BayyinahPanel, JurnalPanel, SejarahPanel } from './Jurnal'
import { MejaPanel } from './MejaPanel'
import { TasmiPanel } from './Tasmi'

/** Whichever panel of the journey is open. Fetched with the first one opened. */
export default function Panel({ panel }: { panel: Exclude<Buka, { kind: 'rantau' }> }) {
  switch (panel.kind) {
    case 'bual':
      return <BualPanel key={panel.siapa} siapa={panel.siapa} />
    case 'meja':
      return <MejaPanel panel={panel} />
    case 'nota':
      return <NotaPanel key={`${panel.misi}.${panel.langkah}`} panel={panel} />
    case 'guru':
      return <GuruPanel kata={panel.kata} />
    case 'ajar':
      return <AjarPanel key={panel.misi} misi={panel.misi} />
    case 'tasmi':
      return <TasmiPanel key={panel.misi} misi={panel.misi} latih={panel.latih} />
    case 'hasil':
      return <HasilPanel misi={panel.misi} />
    case 'sejarah':
      return <SejarahPanel key={panel.id} id={panel.id} />
    case 'jurnal':
      return <JurnalPanel tab={panel.tab} />
    case 'bayyinah':
      return <BayyinahPanel />
  }
}
