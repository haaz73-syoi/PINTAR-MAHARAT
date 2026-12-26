import { existsSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The azan is heard only in a game built with its recording (src/audio/azan.ts).
  define: { __AZAN__: JSON.stringify(existsSync(new URL('public/audio/azan.mp3', import.meta.url))), __TWILAX__: 'false' },
})
