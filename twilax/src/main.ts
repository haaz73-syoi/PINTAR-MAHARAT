/* The start of the Twilax edition: read what is kept, open the game, and say when its first picture is there. */
import { twilax } from '@twilax/sdk'
import { dijeda } from './jeda'
import { bacaSimpanan, rosak } from './simpanan'
import { bacaTetapan } from './tetapan'

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const picture = (src: string) => {
  const img = new Image()
  img.src = src
  return img.decode().catch(() => undefined)
}

async function begin() {
  await Promise.all([bacaTetapan(), bacaSimpanan()])
  await import('./permainan')
  const [{ MENU_ART }, { useSession }, { default: i18n }] = await Promise.all([import('../../src/ui/MenuArt'), import('../../src/app/session'), import('../../src/i18n')])

  const known = new Promise<void>((done) => {
    if (useSession.getState().status !== 'loading') return done()
    const stop = useSession.subscribe((s) => {
      if (s.status === 'loading') return
      stop()
      done()
    })
  })
  // The painting, the logo, the letters and the player: the menu as it is meant to be seen.
  await Promise.race([Promise.all([picture(MENU_ART), picture('/brand/rawi-logo.webp'), document.fonts.ready, known]), wait(12_000)])
  await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn)))
  await twilax.ready()

  if (rosak) {
    const note = Object.assign(document.createElement('p'), { className: 'twilax-nota', textContent: i18n.t('twilax.rosak') })
    note.setAttribute('role', 'status')
    document.body.append(note)
    setTimeout(() => note.remove(), 9000)
  }
  void tellTester()
}

/** For `twilax dev` and `twilax mcp`: what decides the game, in plain data. Does nothing once published. */
async function tellTester() {
  const [{ useAppStore }, { usePlace }, { useBab1 }, { useMisi }, { playerPosition }, { useSettings }, { useSession }, { useWorldReady }] = await Promise.all([
    import('../../src/app/store'),
    import('../../src/app/place'),
    import('../../src/world/madinah/bab1/store'),
    import('../../src/world/misi/store'),
    import('../../src/world/madinah/playerState'),
    import('../../src/app/settings'),
    import('../../src/app/session'),
    import('../../src/world/madinah/ready'),
  ])
  twilax.debug.expose(() => {
    const bab = useBab1.getState()
    const misi = useMisi.getState()
    return {
      skrin: useAppStore.getState().screen,
      kota: usePlace.getState().place,
      siap: useWorldReady.getState().opened,
      watak: useSession.getState().heroes?.map((h) => h.id) ?? null,
      kedudukan: [playerPosition.x, playerPosition.y, playerPosition.z].map((v) => Math.round(v * 10) / 10),
      bab1: { status: bab.status, rev: bab.rev, panel: bab.panel, dekat: bab.prompt, state: bab.state },
      misi: { status: misi.status, rev: misi.rev, panel: misi.panel?.kind ?? null, dekat: misi.prompt, langkah: misi.state.steps, selesai: misi.state.done },
      tetapan: useSettings.getState().page,
      dijeda: dijeda(),
    }
  })
}

void begin()
