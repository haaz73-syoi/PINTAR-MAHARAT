/* The Book (K): what has been found, the teachers and pupils it joins up, the work accepted, and the places read about. */
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Language } from '../../../i18n'
import { usePlace } from '../../../app/place'
import { CLUES, NOTES } from '../../../world/madinah/bab1/content'
import { useBab1 } from '../../../world/madinah/bab1/store'
import { buktiAda, hala, lanjutTerbuka } from '../../../world/misi/alir'
import { IMAM, kodOf, type Profil } from '../../../world/misi/bukti'
import { JOURNEY, cityOf, has, missionsOf, read, tierOf } from '../../../world/misi/keadaan'
import { muatLagi, muatStruktur, useKandungan } from '../../../world/misi/muat'
import { SEJARAH, rujukanSejarah, type Sejarah } from '../../../world/misi/sejarah'
import { useMisi } from '../../../world/misi/store'
import { susunanAwal, type Susunan } from '../../../world/misi/tasmi'
import { BuktiKad } from './Bukti'
import { Butang, Helaian, Kata } from './Helaian'
import { BahagianPapar } from './Tasmi'
import { arahOf, useM, useTeksSejarah } from './bahasa'

const TAB = ['catatan', 'guruMurid', 'hasil', 'sejarah'] as const
type Tab = (typeof TAB)[number]

export function JurnalPanel({ tab }: { tab?: string }) {
  const { m } = useM()
  const { i18n } = useTranslation()
  const [kini, setKini] = useState<Tab>(TAB.find((q) => q === tab) ?? 'catatan')
  const state = useMisi((s) => s.state)
  // Whatever the notes of other cities need is fetched now, not before.
  const kota = useMemo(() => JOURNEY.filter((c) => missionsOf(c).some((id) => has(state, id, 'a') || has(state, id, 'b'))), [state])
  const bahasa = i18n.language as Language
  const kunci = kota.join()
  useEffect(() => {
    const semua = kunci.split(',').filter(Boolean) as (typeof JOURNEY)[number][]
    void Promise.all(semua.map(muatStruktur)).then(() => muatLagi(['sejarah', ...semua], bahasa))
  }, [kunci, bahasa])
  return (
    <Helaian luas tajuk={m('ui.jurnal')} lambang="kitab-emas" kaki={<Butang onClick={useMisi.getState().close}>{m('ui.tutup')}</Butang>}>
      <div className="mtab" role="tablist">
        {TAB.map((q) => (
          <button key={q} role="tab" aria-selected={kini === q} onClick={() => setKini(q)}>
            {m(`ui.tab.${q}`)}
          </button>
        ))}
      </div>
      {kini === 'catatan' ? <Catatan kota={kota} /> : kini === 'guruMurid' ? <GuruMurid /> : kini === 'hasil' ? <Hasil /> : <Tempat />}
    </Helaian>
  )
}

function Catatan({ kota }: { kota: (typeof JOURNEY)[number][] }) {
  const { m } = useM()
  const { t } = useTranslation()
  const state = useMisi((s) => s.state)
  const kandungan = useKandungan((s) => s.misi)
  const bab = useBab1((s) => s.state)
  const dengar = CLUES.filter((c) => bab.heard.includes(c.id))
  const tulis = NOTES.filter((n) => bab.notes.includes(n.id))
  return (
    <>
      {!kota.length && !dengar.length && <p className="mnota mnota--tutup">{m('ui.tiadaCatatan')}</p>}
      {(dengar.length > 0 || tulis.length > 0) && (
        <section className="mcatatan">
          <h3>{t('bab1.title')}</h3>
          {tulis.map((n) => (
            <p key={n.id} className="mnota">
              <b>{t(`bab1.content.${n.id}.title`)}</b> {t(`bab1.content.${n.id}.text`)}
            </p>
          ))}
          {dengar.map((c) => (
            <p key={c.id} className="mnota">
              {t(`bab1.content.${c.id}.text`)}
            </p>
          ))}
        </section>
      )}
      {kota.map((c) => (
        <section key={c} className="mcatatan">
          <h3>{t(`world.cities.${c}`)}</h3>
          {missionsOf(c).flatMap((id) =>
            (['a', 'b'] as const)
              .filter((l) => has(state, id, l) && kandungan[id])
              .map((l) => (
                <details key={`${id}.${l}`} className="mlipat">
                  <summary>{m(`${id}.${l}.nota.tajuk`)}</summary>
                  <p className="mnota">{m(`${id}.${l}.nota.isi`)}</p>
                  {kandungan[id][l].bukti.map((b) => (
                    <BuktiKad key={b} id={b} />
                  ))}
                </details>
              )),
          )}
        </section>
      ))}
    </>
  )
}

/** The ten imams, one profile each, filled only with what has been met; under Nafi' his two readers. */
function GuruMurid() {
  const { i18n } = useTranslation()
  const { m, nama } = useM()
  const state = useMisi((s) => s.state)
  const kandungan = useKandungan((s) => s.misi)
  const ada = buktiAda(state, kandungan)
  const terbuka = lanjutTerbuka(state, kandungan)
  const baris = ({ id, bukti, lanjut }: Profil, bawah = false) => {
    const kena = bukti.filter((b) => ada.has(b))
    const lagi = kena.length ? (lanjut ?? []).filter((b) => terbuka.has(kodOf(b))) : []
    return (
      <article key={id} className="mimam" data-ada={kena.length > 0} data-bawah={bawah}>
        <h4>{kena.length ? nama(id) : i18n.language === 'ar' ? '؟' : '?'}</h4>
        {kena.length ? (
          <ul>
            {kena.map((b) => (
              <li key={b}>{m(`bukti.${b}`)}</li>
            ))}
          </ul>
        ) : (
          <p>{m('ui.belumKenal')}</p>
        )}
        {lagi.length > 0 && (
          <details className="mimam__lanjut">
            <summary>{m('ui.bacaanLanjut')}</summary>
            {lagi.map((b) => (
              <BuktiKad key={b} id={b} />
            ))}
          </details>
        )}
      </article>
    )
  }
  return (
    <div className="mimam__semua">
      {IMAM.map((q) => (
        <div key={q.id}>
          {baris(q)}
          {q.bawah?.map((r) => baris(r, true))}
        </div>
      ))}
    </div>
  )
}

/** Work the teachers have accepted: to look at, not to change. */
function Hasil() {
  const { m } = useM()
  const { t } = useTranslation()
  const state = useMisi((s) => s.state)
  const kandungan = useKandungan((s) => s.misi)
  if (!state.done.length) return <p className="mnota mnota--tutup">{m('ui.tiadaHasil')}</p>
  return (
    <>
      {state.done.map((id) => {
        const kerja = state.works[id] as Record<string, Record<string, Susunan>> | undefined
        return (
          <details key={id} className="mlipat mlipat--hasil">
            <summary>
              {t(`world.cities.${cityOf(id)}`)} · {m(`${id}.tajuk`)} <small>{m(`ui.aras.${tierOf(id)}`)}</small>
            </summary>
            {kandungan[id] &&
              kerja &&
              ([1, 2] as const).map((n) => (
                <div key={n}>
                  <h4 className="msub">{m(`${id}.t.${n}.tajuk`)}</h4>
                  {kandungan[id].tasmi[n - 1].bahagian.map((b) => (
                    <BahagianPapar key={b.id} misi={id} permainan={n} b={b} s={kerja[n]?.[b.id] ?? susunanAwal(b)} set={() => undefined} salah={[]} baca />
                  ))}
                </div>
              ))}
          </details>
        )
      })}
    </>
  )
}

function Tempat() {
  const { m } = useM()
  const { t } = useTranslation()
  const baca = useMisi((s) => s.state.stories)
  if (!baca.length) return <p className="mnota mnota--tutup">{m('ui.tiadaSejarah')}</p>
  return (
    <>
      {JOURNEY.map((c) => {
        const semua = SEJARAH.filter((s) => s.kota === c)
        const milik = semua.filter((s) => baca.includes(s.id))
        return (
          !!milik.length && (
            <section key={c} className="mcatatan">
              <h3>
                {t(`world.cities.${c}`)} <small>{m('ui.bilanganSejarah', { n: milik.length, semua: semua.length })}</small>
              </h3>
              {milik.map((s) => (
                <details key={s.id} className="mlipat">
                  <summary>{m(`sejarah.${s.id}.tajuk`)}</summary>
                  <IsiSejarah s={s} />
                </details>
              ))}
            </section>
          )
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ the history of a place */

/** The account paragraph by paragraph, each with its kind and its own sources. */
function IsiSejarah({ s }: { s: Sejarah }) {
  const { m, senarai } = useM()
  const teks = senarai(`sejarah.${s.id}.isi`)
  return (
    <div className="msejarah">
      {s.isi.map(({ jenis, sumber }, i) => (
        <article key={i} data-jenis={jenis}>
          <p className="mnota">
            <b className="msejarah__jenis" title={m(`ui.maksudJenis.${jenis}`)}>
              {m(`ui.jenisSejarah.${jenis}`)}
            </b>
            {teks[i]}
          </p>
          <ul>
            {sumber.map((q) => {
              const r = rujukanSejarah(q)
              return (
                <li key={q}>
                  <bdi>{m(`sumber.${r.kunci}`, { no: r.no })}</bdi>
                  {!__TWILAX__ && (
                    <>
                      {' '}
                      <a href={r.url} target="_blank" rel="noopener noreferrer">
                        {m('ui.bukaRujukan')}
                      </a>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </article>
      ))}
    </div>
  )
}

export function SejarahPanel({ id }: { id: string }) {
  const { m, ada } = useM()
  const { t } = useTranslation()
  const s = SEJARAH.find((q) => q.id === id)
  const sudah = useMisi((q) => q.state.stories.includes(id))
  useTeksSejarah()
  if (!s) return null
  const siap = ada(`sejarah.${id}.tajuk`)
  return (
    <Helaian
      tajuk={siap ? m(`sejarah.${id}.tajuk`) : '…'}
      kecil={`${t(`world.cities.${s.kota}`)} · ${m('ui.sejarahTempat')}`}
      lambang="kitab"
      kaki={
        <>
          {!sudah && (
            <Butang
              utama
              onClick={() => {
                useMisi.getState().act((q) => read(q, id))
                useMisi.getState().close()
              }}
            >
              {m('ui.simpanJurnal')}
            </Butang>
          )}
          <Butang onClick={useMisi.getState().close}>{m(sudah ? 'ui.tutup' : 'ui.nanti')}</Butang>
        </>
      }
    >
      {siap && <IsiSejarah s={s} />}
      <div className="msejarah__kaki">
        {[...new Set(s.isi.map((q) => q.jenis))].map((q) => (
          <small key={q}>{m(`ui.maksudJenis.${q}`)}</small>
        ))}
        <small>
          {m('ui.olahan')} {m('ui.semakan')}
        </small>
      </div>
    </Helaian>
  )
}

/* ------------------------------------------------------------------ Bayyinah: where one is, what is next */

export function BayyinahPanel() {
  const M = useM()
  const { m } = M
  const kota = usePlace((s) => s.place)
  const state = useMisi((s) => s.state)
  const jejak = useMisi((s) => s.jejak)
  const kandungan = useKandungan((s) => s.misi)
  // Three steps of help: the lead again, the place, the very person; the maps follow the same count.
  const aras = Math.max(1, useMisi((s) => s.bantuan))
  const depan = hala(state, kandungan, kota)
  const tutup = useMisi.getState().close
  const { t } = useTranslation()
  const tamat = missionsOf(kota).every((id) => state.done.includes(id))
  // Its words are still on their way: a panel with nothing on it would hold the traveller still, with no way out.
  const kosong = !depan && !tamat
  useEffect(() => {
    if (kosong) tutup()
  }, [kosong, tutup])
  if (kosong) return null
  if (!depan)
    return (
      <Helaian tajuk={t(`world.cities.${kota}`)} kecil={m('ui.kotaTamat')} kaki={<Butang utama onClick={tutup}>{m('ui.tutup')}</Butang>}>
        <Kata siapa={m('ui.petunjukSekarang')}>{m('ui.mulaJalan')}</Kata>
      </Helaian>
    )
  return (
    <Helaian
      tajuk={m('ui.bayyinah')}
      kecil={`${m(`${depan.misi}.tajuk`)} · ${m(`ui.aras.${tierOf(depan.misi)}`)}`}
      lambang="gulungan"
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
          <Butang onClick={() => {
              const { bantuan, mintaBantuan } = useMisi.getState()
              if (!bantuan) mintaBantuan()
              mintaBantuan()
            }}
            disabled={aras >= 3}>
            {m('ui.lagiPetunjuk')}
          </Butang>
          <Butang
            onClick={() => {
              if (jejak) useMisi.getState().setJejak(false)
              tutup()
            }}
          >
            {m('ui.nanti')}
          </Butang>
        </>
      }
    >
      <Kata siapa={m('ui.petunjukSekarang')}>{arahOf(M, depan.misi, depan.langkah, depan.pesan)}</Kata>
      {aras >= 2 && <p className="mdepan">{m('ui.tempatnya', { tempat: m(`tempat.${depan.siapa}`) })}</p>}
      {aras >= 3 && <p className="mdepan">{m('ui.orangnya', { siapa: m(`orang.${depan.siapa}`) })}</p>}
    </Helaian>
  )
}
