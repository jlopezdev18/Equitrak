import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { notFoundHtml } from './src/features/not-found/notFoundHtml.ts'

/**
 * Añade dist/404.html, el index.html compilado con la página no encontrada ya
 * escrita. Vercel lo sirve con estado 404 (backend/src/scripts/salida-vercel.ts).
 */
function notFoundPage(): Plugin {
  return {
    name: 'equitrak:404',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') {
        this.error('No se encontró index.html para crear 404.html.')
      }
      this.emitFile({
        type: 'asset',
        fileName: '404.html',
        source: notFoundHtml(String(index.source)),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), notFoundPage()],
  // En desarrollo, la API corre aparte (npm run dev:backend); en Vercel comparten origen (ADR 0014).
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
