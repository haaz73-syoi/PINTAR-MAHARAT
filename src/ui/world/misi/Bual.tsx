/* Talking with residents and the teacher: what they are asked, what they hand over, and what can be done next. */
import { useState } from 'react'
import { useSession } from '../../../app/session'
import { usePlace } from '../../../app/place'
import { GURU, belum, hala, pesanan, topik, type Topik } from '../../../world/misi/alir'
import { cityDone, has, keep, missionIn, missionsOf, take, tierOf, type Step } from '../../../world/misi/keadaan'
import { laluan, mulaIring, sampai } from '../../../world/misi/iring'
import { useKandungan } from '../../../world/misi/muat'
import { sejarahOrang } from '../../../world/misi/sejarah'
import { useMisi, type Panel } from '../../../world/misi/store'
import { BuktiKad } from './Bukti'
import { Butang, Helaian, Kata } from './Helaian'
import { arahOf, useM, useTeksSejarah } from './bahasa'

/** The traveller, by the name of the character played. */
function useSaya() {
  const hero = useSession((s) => s.heroes?.[0]?.id ?? 'hamzah')
  const { m } = useM()
  return m(`watak.${hero}`)
}
const buka = (p: Panel) => useMisi.getState().open(p)
const tutup = () => useMisi.getState().close()

/* ------------------------------------------------------------------ a resident */

export function BualPanel({ siapa }: { siapa: string }) {
  const M = useM()
  const { m, senarai, ada } = M
  const saya = useSaya()
  const state = useMisi((s) => s.state)
  const kandungan = useKandungan((s) => s.misi)
  const kota = usePlace((s) => s.place)
  const semua = topik(state, kandungan, kota, siapa)
  const [pilih, setPilih] = useState<Topik | null>(null)
  const nama = m(`orang.${siapa}`)
  const cerita = sejarahOrang(siapa)
  useTeksSejarah(cerita.length > 0)

  if (pilih) {
    const k = `${pilih.misi}.${pilih.langkah}`
    const pesan = pilih.langkah === 'bantu'
    // A guest is first walked home; what they keep is shown at their door.
    const jalan = pilih.langkah === 'b' ? laluan(usePlace.getState().city) : null
    const tiba = jalan?.misi === pilih.misi && sampai(state, jalan)
    const temani = jalan?.misi === pilih.misi && !tiba
    const awal = !tiba && pilih.langkah === 'b' && !has(state, pilih.misi, 'a') && ada(`${k}.awal`)
    return (
      <Helaian
        tajuk={nama}
        kecil={m(`${pilih.misi}.tajuk`)}
        lambang="gulungan"
        kaki={
          <>
            {temani ? (
              <Butang utama onClick={() => (mulaIring(pilih.misi), tutup())}>
                {m('ui.temani')}
              </Butang>
            ) : (
              <Butang utama onClick={() => buka({ kind: 'meja', misi: pilih.misi, langkah: pilih.langkah, siapa })}>
                {m(pesan ? 'ui.bukaBakul' : 'ui.sayaBantu')}
              </Butang>
            )}
            <Butang onClick={tutup}>{m('ui.nanti')}</Butang>
          </>
        }
      >
        {!tiba && (
          <Kata siapa={saya} saya>
            {pesan ? m('ui.iniSenarai') : m(`${k}.soal`)}
          </Kata>
        )}
        {(pesan ? [m(`${k}.kedai`)] : senarai(tiba ? `${k}.tiba` : `${k}.kata`)).map((q, i) => (
          <Kata key={i} siapa={nama}>
            {q}
          </Kata>
        ))}
        {awal && <Kata siapa={nama}>{m(`${k}.awal`)}</Kata>}
      </Helaian>
    )
  }
  return (
    <Helaian tajuk={nama} lambang="gulungan" kaki={<Butang onClick={tutup}>{m('ui.keluar')}</Butang>}>
      <Kata siapa={nama}>{ada(`salam.${siapa}`) ? m(`salam.${siapa}`) : m('salam.am')}</Kata>
      <div className="mtanya">
        {semua.map((q) => (
          <button key={`${q.misi}.${q.langkah}`} data-siap={q.siap} onClick={() => (q.siap ? buka({ kind: 'nota', misi: q.misi, langkah: q.langkah as 'a' | 'b', baru: false }) : setPilih(q))}>
            {q.siap ? m('ui.bacaSemula', { tajuk: m(`${q.misi}.${q.langkah}.nota.tajuk`) }) : q.langkah === 'bantu' ? m('ui.iniSenarai') : m(`${q.misi}.${q.langkah}.soal`)}
          </button>
        ))}
        {cerita.map((id) => (
          <button key={id} className="mtanya__tempat" onClick={() => buka({ kind: 'sejarah', id })}>
            {m('ui.tanyaTempat')}
            {ada(`sejarah.${id}.tajuk`) && `: ${m(`sejarah.${id}.tajuk`)}`}
          </button>
        ))}
      </div>
    </Helaian>
  )
}

/* ------------------------------------------------------------------ what was found */

export function NotaPanel({ panel }: { panel: Extract<Panel, { kind: 'nota' }> }) {
  const { misi, langkah, baru } = panel
  const M = useM()
  const { m, senarai } = M
  const state = useMisi((s) => s.state)
  const kandungan = useKandungan((s) => s.misi)
  const kota = usePlace((s) => s.place)
  const [baca, setBaca] = useState(!baru)
  const d = kandungan[misi]?.[langkah]
  if (!d) return null
  const k = `${misi}.${langkah}`
  const depan = hala(state, kandungan, kota)
  const jejak = () => {
    useMisi.getState().setJejak(true)
    tutup()
  }
  return (
    <Helaian
      tajuk={baca ? m(`${k}.nota.tajuk`) : m('ui.catatanBaru')}
      kecil={m(`${misi}.tajuk`)}
      lambang="kitab"
      kaki={
        <>
          {!baca && (
            <Butang utama onClick={() => setBaca(true)}>
              {m('ui.bacaSekarang')}
            </Butang>
          )}
          {baru && depan && (
            <Butang utama={baca} onClick={jejak}>
              {m('ui.jejakSeterusnya')}
            </Butang>
          )}
          <Butang onClick={tutup}>{m(baru && !baca ? 'ui.simpanDahulu' : 'ui.tutup')}</Butang>
        </>
      }
    >
      {baru &&
        [...senarai(`${k}.siap`), ...(has(state, misi, langkah === 'a' ? 'b' : 'a') ? [] : senarai(`${k}.lepas`))].map((q, i) => (
          <Kata key={i} siapa={m(`orang.${d.siapa}`)}>
            {q}
          </Kata>
        ))}
      {baca ? (
        <>
          <p className="mnota">{m(`${k}.nota.isi`)}</p>
          {d.bukti.map((b) => (
            <BuktiKad key={b} id={b} />
          ))}
        </>
      ) : (
        <p className="mnota mnota--tutup">{m(`${k}.nota.tajuk`)}</p>
      )}
      {baru && depan && <p className="mdepan">{arahOf(M, depan.misi, depan.langkah, depan.pesan)}</p>}
    </Helaian>
  )
}

/* ------------------------------------------------------------------ the teacher */

const LANGKAH_GURU: { langkah: Step; label: string }[] = [
  { langkah: 'bantu', label: 'ui.bantuGuru' },
  { langkah: 'ajar', label: 'ui.belajar' },
  { langkah: '1', label: 'ui.tasmi' },
]

export function GuruPanel({ kata }: { kata?: string }) {
  const M = useM()
  const { m, ada } = M
  const saya = useSaya()
  const kota = usePlace((s) => s.place)
  const state = useMisi((s) => s.state)
  const act = useMisi((s) => s.act)
  const kandungan = useKandungan((s) => s.misi)
  const [muka, setMuka] = useState<'menu' | 'arah' | 'catatan' | 'pesan'>('menu')
  const guru = GURU[kota]
  const nama = m(`orang.${guru}`)
  const id = missionIn(state, kota)
  const misi = id ? kandungan[id] : null

  if (!id || !misi)
    // Everything here is done: go over any of the three again, for its own sake.
    return (
      <Helaian tajuk={nama} lambang="kitab-emas" kaki={<Butang onClick={tutup}>{m('ui.keluar')}</Butang>}>
        <Kata siapa={nama}>{m('ui.kotaSiapGuru')}</Kata>
        <div className="mtanya">
          {missionsOf(kota).map((q) => (
            <button key={q} onClick={() => buka({ kind: 'tasmi', misi: q, latih: true })}>
              {m('ui.latihan', { tajuk: m(`${q}.tajuk`) })}
            </button>
          ))}
          {missionsOf(kota).map((q) => (
            <button key={`${q}-ajar`} onClick={() => buka({ kind: 'ajar', misi: q })}>
              {m('ui.ulangKaji', { tajuk: m(`${q}.tajuk`) })}
            </button>
          ))}
        </div>
      </Helaian>
    )

  const depan = hala(state, kandungan, kota)!
  const p = pesanan(state, id)
  const kembali = <Butang onClick={() => setMuka('menu')}>{m('ui.kembali')}</Butang>
  const alasan = (mahu: Step) => {
    const b = belum(state, id, mahu)
    return b === null ? null : m(`ui.belum.${b === '1' || b === '2' ? 'ajar' : b}`, { siapa: M.siapa(b === 'a' || b === 'b' ? misi[b].siapa : guru) })
  }

  if (muka === 'arah')
    return (
      <Helaian
        tajuk={m('ui.tanyaArah')}
        kecil={nama}
        lambang="cakera"
        kaki={
          <>
            <Butang
              utama
              onClick={() => {
                useMisi.getState().setJejak(true)
                tutup()
              }}
            >
              {m('ui.jejakPeta')}
            </Butang>
            {kembali}
          </>
        }
      >
        <Kata siapa={nama}>{arahOf(M, depan.misi, depan.langkah, depan.pesan)}</Kata>
        {depan.siapa !== guru && <p className="mdepan">{m('ui.jumpa', { siapa: m(`orang.${depan.siapa}`), tempat: m(`tempat.${depan.siapa}`) })}</p>}
      </Helaian>
    )
  if (muka === 'catatan') {
    const nota = (['a', 'b'] as const).filter((l) => has(state, id, l))
    return (
      <Helaian tajuk={m('ui.catatan')} kecil={m(`${id}.tajuk`)} lambang="kitab" kaki={kembali}>
        {!nota.length && <p className="mnota mnota--tutup">{m('ui.tiadaCatatan')}</p>}
        {nota.map((l) => (
          <section key={l} className="mcatatan">
            <h3>{m(`${id}.${l}.nota.tajuk`)}</h3>
            <p className="mnota">{m(`${id}.${l}.nota.isi`)}</p>
            {misi[l].bukti.map((b) => (
              <BuktiKad key={b} id={b} />
            ))}
          </section>
        ))}
      </Helaian>
    )
  }
  if (muka === 'pesan')
    return (
      <Helaian
        tajuk={m('ui.bantuGuru')}
        kecil={nama}
        lambang="beg"
        kaki={
          <>
            {misi.bantu.di ? (
              <Butang
                utama
                onClick={() => {
                  act((s) => keep(s, `${id}.pesan`, { terima: true }))
                  useMisi.getState().setJejak(true)
                  tutup()
                }}
              >
                {m('ui.ambilPesanan')}
              </Butang>
            ) : (
              <Butang utama onClick={() => buka({ kind: 'meja', misi: id, langkah: 'bantu', siapa: guru })}>
                {m('ui.sayaBantu')}
              </Butang>
            )}
            {kembali}
          </>
        }
      >
        {M.senarai(`${id}.bantu.kata`).map((q, i) => (
          <Kata key={i} siapa={nama}>
            {q}
          </Kata>
        ))}
      </Helaian>
    )

  // The order has been fetched: handing it over is the first thing to do here.
  const serah = depan.pesan === 'serah'
  const jalan = (l: Step) => {
    if (l === 'bantu') {
      if (serah) {
        act((s) => take(keep(s, `${id}.pesan`, undefined), id, 'bantu'))
        return buka({ kind: 'guru', kata: `${id}.bantu.siap` })
      }
      return setMuka('pesan')
    }
    buka(l === 'ajar' ? { kind: 'ajar', misi: id } : { kind: 'tasmi', misi: id })
  }
  const draf = !!state.draft[`${id}.1`] || !!state.draft[`${id}.2`] || has(state, id, '1')
  return (
    <Helaian tajuk={nama} kecil={`${m(`${id}.tajuk`)} · ${m(`ui.aras.${tierOf(id)}`)}`} lambang="kitab-emas">
      {kata ? (
        <Kata siapa={nama}>{m(kata)}</Kata>
      ) : serah ? (
        <Kata siapa={saya} saya>
          {m('ui.iniBarang')}
        </Kata>
      ) : (
        <Kata siapa={nama}>{ada(`salam.${guru}`) ? m(`salam.${guru}`) : m('salam.guru')}</Kata>
      )}
      <div className="mguru">
        {LANGKAH_GURU.map(({ langkah, label }) => {
          const sudah = langkah === '1' ? has(state, id, '2') : has(state, id, langkah)
          const sebab = sudah ? null : alasan(langkah)
          const kini = depan.langkah === langkah || (langkah === '1' && depan.langkah === '2')
          const menunggu = langkah === 'bantu' && kini && p.terima && !p.beli
          return (
            <button key={langkah} disabled={sudah ? langkah !== 'ajar' : sebab !== null || menunggu} data-utama={(kini && !menunggu) || undefined} data-kini={kini && !menunggu} onClick={() => jalan(langkah)}>
              <b>{m(langkah === '1' && draf ? 'ui.sambungTasmi' : langkah === 'bantu' && serah ? 'ui.serahBarang' : label)}</b>
              <small>{sudah ? m('ui.sudah') : menunggu ? m('ui.belumBeli', { siapa: M.siapa(misi.bantu.di!) }) : (sebab ?? m(`ui.boleh.${langkah === '1' ? 'tasmi' : langkah}`))}</small>
            </button>
          )
        })}
        <button onClick={() => setMuka('arah')}>
          <b>{m('ui.tanyaArah')}</b>
          <small>{m('ui.boleh.arah')}</small>
        </button>
        <button onClick={() => setMuka('catatan')}>
          <b>{m('ui.catatan')}</b>
          <small>{m('ui.boleh.catatan', { n: (['a', 'b'] as const).filter((l) => has(state, id, l)).length })}</small>
        </button>
        <button onClick={tutup}>
          <b>{m('ui.keluar')}</b>
        </button>
      </div>
    </Helaian>
  )
}

/* ------------------------------------------------------------------ the lesson */

export function AjarPanel({ misi }: { misi: string }) {
  const { m, senarai } = useM()
  const kota = usePlace((s) => s.place)
  const d = useKandungan((s) => s.misi[misi])
  const sudah = useMisi((s) => has(s.state, misi, 'ajar'))
  const [i, setI] = useState(0)
  const muka = senarai(`${misi}.ajar.isi`)
  if (!d || !muka.length) return null
  const akhir = i === muka.length - 1
  const nama = m(`orang.${GURU[kota]}`)
  return (
    <Helaian
      luas
      tajuk={m(`${misi}.tajuk`)}
      kecil={`${m('ui.belajar')} · ${i + 1}/${muka.length}`}
      lambang="kitab-emas"
      kaki={
        <>
          {i > 0 && <Butang onClick={() => setI(i - 1)}>{m('ui.sebelum')}</Butang>}
          <Butang
            utama
            onClick={() => {
              if (!akhir) return setI(i + 1)
              useMisi.getState().act((s) => take(s, misi, 'ajar'))
              buka({ kind: 'guru', kata: sudah ? undefined : 'ui.siapBelajar' })
            }}
          >
            {m(akhir ? 'ui.sayaFaham' : 'ui.seterusnya')}
          </Butang>
        </>
      }
    >
      <Kata siapa={nama} key={i}>
        {muka[i]}
      </Kata>
      <h3 className="msub">{m('ui.buktiPelajaran')}</h3>
      <div className="mbukti__dua">
        {d.ajar.map((b) => (
          <BuktiKad key={b} id={b} />
        ))}
      </div>
    </Helaian>
  )
}

/* ------------------------------------------------------------------ the teacher has accepted it */

export function HasilPanel({ misi }: { misi: string }) {
  const M = useM()
  const { m } = M
  const kota = usePlace((s) => s.place)
  const state = useMisi((s) => s.state)
  const kandungan = useKandungan((s) => s.misi)
  const siap = cityDone(state, kota)
  const depan = hala(state, kandungan, kota)
  return (
    <Helaian
      tajuk={m(siap ? 'ui.kotaSiap' : 'ui.diterima')}
      kecil={m(`${misi}.tajuk`)}
      lambang="khatam"
      kaki={
        siap ? (
          <>
            <Butang utama onClick={() => buka({ kind: 'rantau' })}>
              {m('ui.bukaPetaJalan')}
            </Butang>
            <Butang onClick={tutup}>{m('ui.tinggalSini')}</Butang>
          </>
        ) : (
          <>
            <Butang
              utama
              onClick={() => {
                useMisi.getState().setJejak(true)
                tutup()
              }}
            >
              {m('ui.jejakSeterusnya')}
            </Butang>
            <Butang onClick={tutup}>{m('ui.nanti')}</Butang>
          </>
        )
      }
    >
      <Kata siapa={m(`orang.${GURU[kota]}`)}>{m(`${misi}.t.hasil`)}</Kata>
      <ol className="mtiga">
        {missionsOf(kota).map((q) => (
          <li key={q} data-siap={state.done.includes(q)}>
            <i>{state.done.includes(q) ? '✓' : missionsOf(kota).indexOf(q) + 1}</i>
            <span>
              {m(`${q}.tajuk`)}
              <small>{m(`ui.aras.${tierOf(q)}`)}</small>
            </span>
          </li>
        ))}
      </ol>
      {siap ? <p className="mdepan">{m(kota === 'fustat' ? 'ui.tamatUtama' : kota === 'baghdad' ? 'ui.tamatBaghdad' : 'ui.kotaSiapAyat')}</p> : depan && <p className="mdepan">{arahOf(M, depan.misi, depan.langkah)}</p>}
    </Helaian>
  )
}
