// Genera el despliegue en el formato de la Build Output API v3 de Vercel (ADR 0014):
// el frontend como archivos estáticos y la API como una sola función de Node.js.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const entradaFuncion = fileURLToPath(new URL('../vercel.ts', import.meta.url))

export interface OpcionesSalidaVercel {
  /** Carpeta con el frontend compilado (`frontend/dist`). */
  frontendDist: string
  /** Carpeta de salida; para desplegar, `.vercel/output` en la raíz. */
  salida: string
}

const config = {
  version: 3,
  routes: [
    // Vite pone un hash en el nombre de cada asset, así que nunca cambian.
    {
      src: '^/assets/(.*)$',
      headers: { 'cache-control': 'public, max-age=31536000, immutable' },
      continue: true,
    },
    // Primero los archivos de static/; lo que no exista sigue con las reglas siguientes.
    { handle: 'filesystem' },
    { src: '^/api(?:/.*)?$', dest: '/api' },
    // Rutas del frontend, como /registro: React Router las resuelve en el navegador.
    { src: '^/.*$', dest: '/index.html' },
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
  await rm(salida, { recursive: true, force: true })
  await mkdir(salida, { recursive: true })

  await cp(frontendDist, join(salida, 'static'), { recursive: true })
  await empaquetarFuncion(join(salida, 'functions', 'api.func'))
  await escribirJson(join(salida, 'config.json'), config)
}
