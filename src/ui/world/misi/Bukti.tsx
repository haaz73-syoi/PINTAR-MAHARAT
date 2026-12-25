import { BUKTI, tempatOf } from '../../../world/misi/bukti'
import { useM } from './bahasa'

/** One statement as the sources have it, with where it stands. The Arabic is there for who wants it; nothing depends on reading it. */
export function BuktiKad({ id, buka = false }: { id: string; buka?: boolean }) {
  const { m } = useM()
  const b = BUKTI[id]
  if (!b) return null
  return (
    <article className="mbukti">
      <p>{m(`bukti.${id}`)}</p>
      <details open={buka}>
        <summary>{m('ui.rujukan')}</summary>
        {b.ar && (
          <blockquote dir="rtl" lang="ar">
            {b.ar}
          </blockquote>
        )}
        <ul>
          {tempatOf(id).map((q) => (
            <li key={q.kitab}>
              {m(`kitab.${q.kitab}`)} <bdi dir="ltr">{q.hlm}</bdi> · {m('ui.no')} <bdi>{q.no}</bdi>
            </li>
          ))}
        </ul>
        <small>{m('ui.semakan')}</small>
      </details>
    </article>
  )
}
