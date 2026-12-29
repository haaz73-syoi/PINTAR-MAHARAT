/* The start of the Twilax edition: read what is kept, open the game, and say when its first picture is there. */
import { twilax } from '@twilax/sdk'
import { dijeda } from './jeda'
import { nota } from './nota'
import { bacaSimpanan, rosak } from './simpanan'
import { bacaTetapan } from './tetapan'
import { actOnTouch } from '../../src/app/jari'

// While one plays, a button acts as the finger lands. In a panel and in the menus one may still slide off it, or scroll.
actOnTouch('.world button:not([role="dialog"] *, [role="alertdialog"] *, dialog *)')

/** `packs` in twilax.json: files that only a later place asks for. */
const PACKS = ['madinah', 'misi', 'kufah', 'makkah', 'basrah', 'damsyik', 'fustat', 'baghdad']

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const picture = (src: string) => {
  const img = new Image()
  img.src = src
  return img.decode().catch(() => undefined)
}

async function begin() {
  await Promise.all([bacaTetapan(), bacaSimpanan()])
  await import('./permainan')
  const [{ MENU_ART }, { useSession }] = await Promise.all([import('../../src/ui/MenuArt'), import('../../src/app/session')])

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
  // The rest of the game comes while one plays, in the order of the journey.
  for (const pack of PACKS) void twilax.packs.request(pack).catch(() => undefined)

  if (rosak) void nota('twilax.rosak')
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
