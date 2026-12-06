import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { Features } from 'lightningcss'
import { build, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { notFoundHtml } from './src/features/not-found/notFoundHtml.ts'
import { withRootContent } from './src/staticHtml.ts'

/**
 * Compila renderLogin.tsx para Node y lo ejecuta. Se escribe dentro de
 * node_modules para que Node encuentre react y las demás dependencias externas.
 */
async function renderLoginPage(root: string): Promise<string> {
  const outDir = join(root, 'node_modules/.equitrak-prerender')
  await build({
    configFile: false,
    root,
    logLevel: 'warn',
    plugins: [react()],
    build: {
      ssr: 'src/features/auth/renderLogin.tsx',
      outDir,
      emptyOutDir: true,
      copyPublicDir: false,
      // .mjs: Node no lee el "type": "module" de package.json desde node_modules.
      rolldownOptions: { output: { entryFileNames: 'renderLogin.mjs' } },
    },
  })
  const { renderLogin } = (await import(pathToFileURL(join(outDir, 'renderLogin.mjs')).href)) as {
    renderLogin: () => Promise<string>
  }
  return renderLogin()
}

/**
 * Añade dist/login.html, el index.html compilado con la página de inicio de sesión
 * ya renderizada por React. Vercel lo sirve en / y /login
 * (backend/src/scripts/salida-vercel.ts), así el formulario está en el HTML.
 */
function loginPage(): Plugin {
  let root = ''
  return {
    name: 'equitrak:login',
    // No en la compilación para Node de renderLoginPage.
    apply: (_config, { command, isSsrBuild }) => command === 'build' && !isSsrBuild,
    enforce: 'post',
    configResolved(config) {
      root = config.root
    },
    async generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') {
        this.error('No se encontró index.html para crear login.html.')
      }
      this.emitFile({
        type: 'asset',
        fileName: 'login.html',
        source: withRootContent(String(index.source), await renderLoginPage(root)),
      })
    },
  }
}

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
  plugins: [react(), notFoundPage(), loginPage()],
  css: {
    lightningcss: {
      // Al minificar, Lightning CSS reescribe `(max-width: 40rem)` como `(width<=40rem)`.
      // Se conservan min-width y max-width para quien revise el CSS publicado buscándolos.
      include: Features.MediaRangeSyntax,
    },
  },
  // En desarrollo, la API corre aparte (npm run dev:backend); en Vercel comparten origen (ADR 0014).
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
