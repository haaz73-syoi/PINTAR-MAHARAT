/*
 * The Twilax edition of RAWI (twilax.com): the same game out of ../src, with four things exchanged.
 *   - Firebase: progress is kept by Twilax (src/simpanan.ts), and nobody signs in.
 *   - The azan recording and models the game no longer uses stay out of it.
 *   - __TWILAX__ is true (../src/build.d.ts): no links out, no question about the location.
 *   - src/main.ts starts it: reads the save, minds the pause, then opens the game.
 * The site on Firebase is built by ../vite.config.ts and knows nothing of this folder.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { cp, readdir } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const HERE = import.meta.dirname
const GAME = resolve(HERE, '..')
const PUBLIC = join(GAME, 'public')

/** Files of the game that have another one in their place here. */
const INSTEAD: Record<string, string> = {
  'src/firebase/account.ts': 'akaun.ts',
  'src/firebase/heroes.ts': 'heroes.ts',
  'src/firebase/misi.ts': 'misi.ts',
  'src/firebase/bab1.ts': 'bab1.ts',
  'src/ui/account/UserChip.tsx': 'tiada.ts',
  'src/ui/account/AuthPanel.tsx': 'tiada.ts',
  'src/ui/account/VerifyEmail.tsx': 'tiada.ts',
  'src/ui/account/ProfileForm.tsx': 'tiada.ts',
}

/** Never in this edition: a recording that is not ours to give away, notes, and models no code asks for. */
const LEFT_OUT = [/^audio\/azan\.mp3$/, /\.md$/, /^models\/haiwan\/kuda\.glb$/, /^models\/madinah-v2\/.+-jauh\.glb$/]
/** Of the heroes only the files the game plays with: an older model may have a licence of its own. */
const PLAYED = readFileSync(join(GAME, 'src/world/madinah/characters.ts'), 'utf8')
const leftOut = (f: string) => LEFT_OUT.some((no) => no.test(f)) || (/^models\/watak\/.+\.glb$/.test(f) && !PLAYED.includes(`/${f}`))

/** The game has mounts.ts and Mounts.tsx side by side, which a Mac takes for one name. Here a name is spelled as the file is. */
function spelled(): Plugin {
  const names = new Map<string, Set<string>>()
  return {
    name: 'rawi-twilax-ejaan',
    enforce: 'pre',
    resolveId(source, importer, options) {
      if (!importer || !/^\.\.?\//.test(source) || importer.includes('node_modules')) return
      const path = resolve(dirname(importer.split('?')[0]), source)
      const folder = dirname(path)
      if (!names.has(folder)) names.set(folder, new Set(readdirSync(folder)))
      const end = ['.ts', '.tsx'].find((e) => names.get(folder)!.has(basename(path) + e))
      return end && this.resolve(path + end, importer, { ...options, skipSelf: true })
    },
  }
}

function instead(): Plugin {
  return {
    name: 'rawi-twilax-ganti',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer || !/firebase|account/i.test(source)) return
      const found = await this.resolve(source, importer, { ...options, skipSelf: true })
      if (!found) return
      const file = relative(GAME, found.id.split('?')[0])
      if (INSTEAD[file]) return join(HERE, 'src/ganti', INSTEAD[file])
      if (file.startsWith('src/firebase/') || /node_modules\/@?firebase\//.test(file)) this.error(`${file} must not be part of the Twilax edition`)
    },
  }
}

function publicFiles(): Plugin {
  let out = ''
  return {
    name: 'rawi-twilax-public',
    apply: 'build',
    configResolved: (c) => void (out = resolve(c.root, c.build.outDir)),
    async closeBundle() {
      const all = (await readdir(PUBLIC, { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => relative(PUBLIC, join(f.parentPath, f.name)))
      for (const f of all) if (!leftOut(f)) await cp(join(PUBLIC, f), join(out, f))
      await cp(join(HERE, 'halaman'), out, { recursive: true })
    },
  }
}

export default defineConfig({
  root: HERE,
  publicDir: PUBLIC,
  plugins: [instead(), spelled(), react(), publicFiles()],
  define: { __AZAN__: 'false', __TWILAX__: 'true' },
  server: { fs: { allow: [GAME] } },
  build: { outDir: join(HERE, 'dist'), emptyOutDir: true, copyPublicDir: false },
})
