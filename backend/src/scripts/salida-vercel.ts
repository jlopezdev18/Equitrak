// Genera el despliegue en el formato de la Build Output API v3 de Vercel (ADR 0014):
// el frontend como archivos estáticos y la API como una sola función de Node.js.
import { access, cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rutasDelFrontend } from '@equitrak/shared/rutas-del-frontend'
import { build } from 'esbuild'

const entradaFuncion = fileURLToPath(new URL('../vercel.ts', import.meta.url))

export interface OpcionesSalidaVercel {
  /** Carpeta con el frontend compilado (`frontend/dist`). */
  frontendDist: string
  /** Carpeta de salida; para desplegar, `.vercel/output` en la raíz. */
  salida: string
}

/**
 * Headers de seguridad de todas las respuestas: frontend, index.html de respaldo y /api.
 * Este es el archivo de configuración que los define: con `vercel deploy --prebuilt`,
 * Vercel no aplica los `headers` de vercel.json, solo el config.json que se genera aquí.
 */
const headersSeguridad = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
}

/**
 * `/` y las rutas de React Router, con lo que cuelga de ellas (como /equipos/12).
 * La lista vive en `shared` para que el frontend compruebe que coincide con routes.tsx.
 */
const rutaDelFrontend = `^/(?:(?:${rutasDelFrontend.join('|')})(?:/.*)?)?$`

const config = {
  version: 3,
  routes: [
    // Primera regla, para que se aplique a cualquier ruta; `continue` sigue con las demás.
    { src: '^/.*$', headers: headersSeguridad, continue: true },
    // Vite pone un hash en el nombre de cada asset, así que nunca cambian.
    {
      src: '^/assets/(.*)$',
      headers: { 'cache-control': 'public, max-age=31536000, immutable' },
      continue: true,
    },
    // El tipo del manifest de la PWA se declara para no depender de cómo Vercel trata .webmanifest.
    {
      src: '^/manifest\\.webmanifest$',
      headers: { 'Content-Type': 'application/manifest+json' },
      continue: true,
    },
    // El login, con el formulario ya escrito en el HTML para quien no ejecuta JavaScript.
    // `/` también: React Router lleva de ahí a /login. Va antes de `filesystem`, que
    // respondería index.html en `/`.
    { src: '^/(?:login/?)?$', dest: '/login.html' },
    // Después, los archivos de static/; lo que no exista sigue con las reglas siguientes.
    { handle: 'filesystem' },
    { src: '^/api(?:/.*)?$', dest: '/api' },
    // Rutas del frontend, como /registro: React Router las resuelve en el navegador.
    { src: rutaDelFrontend, dest: '/index.html' },
    // Cualquier otra: la página no encontrada, ya escrita en el HTML y con estado 404.
    { src: '^/.*$', dest: '/404.html', status: 404 },
  ],
}

const configFuncion = {
  runtime: 'nodejs24.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  // Express ya tiene sus propios helpers de petición y respuesta.
  shouldAddHelpers: false,
}

async function escribirJson(ruta: string, datos: unknown): Promise<void> {
  await writeFile(ruta, `${JSON.stringify(datos, null, 2)}\n`)
}

/**
 * Empaqueta la API en un único archivo: Vercel solo incluye en la función lo que
 * está dentro de su carpeta `.func`, sin node_modules ni el paquete shared.
 */
async function empaquetarFuncion(carpetaFuncion: string): Promise<void> {
  await build({
    entryPoints: [entradaFuncion],
    outfile: join(carpetaFuncion, 'index.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    // Dependencia opcional de pg que no se usa.
    external: ['pg-native'],
    // Las dependencias en CommonJS (express, pg) llaman a require dentro del ESM.
    banner: {
      js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
    },
    logLevel: 'warning',
  })
  await escribirJson(join(carpetaFuncion, '.vc-config.json'), configFuncion)
}

export async function construirSalidaVercel({
  frontendDist,
  salida,
}: OpcionesSalidaVercel): Promise<void> {
  // Sin 404.html, las rutas que no existen recibirían la página 404 genérica de Vercel;
  // sin login.html, / y /login también.
  for (const pagina of ['404.html', 'login.html']) {
    await access(join(frontendDist, pagina)).catch((causa: unknown) => {
      throw new Error(`Falta ${pagina} en ${frontendDist}; lo genera vite.config.ts.`, {
        cause: causa,
      })
    })
  }

  await rm(salida, { recursive: true, force: true })
  await mkdir(salida, { recursive: true })

  await cp(frontendDist, join(salida, 'static'), { recursive: true })
  await empaquetarFuncion(join(salida, 'functions', 'api.func'))
  await escribirJson(join(salida, 'config.json'), config)
}
