import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { RequestListener } from 'node:http'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { urlBaseDePruebas } from '../test/base-de-pruebas.ts'
import { construirSalidaVercel } from './salida-vercel.ts'

let carpeta: string
let salida: string

interface Regla {
  src?: string
  dest?: string
  status?: number
  headers?: Record<string, string>
  handle?: string
  continue?: boolean
}

const rutaDelFrontend =
  '^/(?:(?:login|registro|logout|cambiar-contrasena|dashboard|equipos|clientes|alquileres|facturas|mantenimiento|personal|reportes)(?:/.*)?)?$'

/** Rutas que en static/ son un archivo; en `/`, Vercel sirve index.html. */
const archivosEstaticos = new Set(['/', '/index.html', '/404.html', '/login.html'])

/**
 * Lo que resuelve una ruta, como hace Vercel: recorre las reglas en orden, sin las
 * de headers (`continue`). En `handle: filesystem` responde el archivo, si existe;
 * si no, la primera regla cuyo `src` coincide.
 */
async function reglaDeRuta(ruta: string): Promise<Regla | { archivo: string } | undefined> {
  const { routes } = (await leerJson(join(salida, 'config.json'))) as { routes: Regla[] }
  for (const regla of routes) {
    if (regla.handle === 'filesystem') {
      if (archivosEstaticos.has(ruta)) return { archivo: ruta }
    } else if (!regla.continue && regla.src && new RegExp(regla.src).test(ruta)) {
      return regla
    }
  }
  return undefined
}

async function leerJson(ruta: string): Promise<unknown> {
  return JSON.parse(await readFile(ruta, 'utf8'))
}

/** Importa la función empaquetada como la cargaría Vercel. */
async function cargarFuncion(): Promise<RequestListener> {
  process.env.DATABASE_URL = urlBaseDePruebas()
  const modulo = await import(pathToFileURL(join(salida, 'functions/api.func/index.mjs')).href)
  return modulo.default
}

beforeAll(async () => {
  carpeta = await mkdtemp(join(tmpdir(), 'equitrak-vercel-'))
  const frontendDist = join(carpeta, 'dist')
  await mkdir(join(frontendDist, 'assets'), { recursive: true })
  await writeFile(join(frontendDist, 'index.html'), '<!doctype html><title>Equitrak</title>')
  await writeFile(join(frontendDist, '404.html'), '<!doctype html><h1>Página no encontrada</h1>')
  await writeFile(join(frontendDist, 'login.html'), '<!doctype html><input type="password" />')
  await writeFile(join(frontendDist, 'assets/app.js'), 'console.log("app")')

  salida = join(carpeta, 'output')
  await construirSalidaVercel({ frontendDist, salida })
}, 60_000)

afterAll(async () => {
  await rm(carpeta, { recursive: true, force: true })
})

describe('construirSalidaVercel', () => {
  it('copia el frontend compilado a static/', async () => {
    expect(await readFile(join(salida, 'static/index.html'), 'utf8')).toContain('Equitrak')
    expect(await readFile(join(salida, 'static/assets/app.js'), 'utf8')).toContain('app')
  })

  it('envía los headers de seguridad en todas las respuestas, antes de las demás reglas', async () => {
    const { routes } = (await leerJson(join(salida, 'config.json'))) as { routes: unknown[] }

    // La primera regla cubre los archivos estáticos, el index.html de respaldo y /api.
    expect(routes[0]).toEqual({
      src: '^/.*$',
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
      },
      continue: true,
    })
  })

  it('envía / y /login a login.html antes de los archivos, /api a la función, las rutas del frontend a index.html y el resto a 404.html', async () => {
    expect(await leerJson(join(salida, 'config.json'))).toEqual({
      version: 3,
      routes: [
        {
          src: '^/.*$',
          headers: {
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
          },
          continue: true,
        },
        {
          src: '^/assets/(.*)$',
          headers: { 'cache-control': 'public, max-age=31536000, immutable' },
          continue: true,
        },
        {
          src: '^/manifest\\.webmanifest$',
          headers: { 'Content-Type': 'application/manifest+json' },
          continue: true,
        },
        { src: '^/(?:login/?)?$', dest: '/login.html' },
        { handle: 'filesystem' },
        { src: '^/api(?:/.*)?$', dest: '/api' },
        { src: rutaDelFrontend, dest: '/index.html' },
        { src: '^/.*$', dest: '/404.html', status: 404 },
      ],
    })
  })

  it.each(['/', '/login', '/login/'])(
    'sirve login.html, con el formulario ya escrito, en %s',
    async (ruta) => {
      expect(await reglaDeRuta(ruta)).toEqual({ src: '^/(?:login/?)?$', dest: '/login.html' })
    },
  )

  it.each([
    '/registro',
    '/cambiar-contrasena',
    '/dashboard',
    '/equipos',
    '/equipos/12',
    '/login/x',
  ])('sirve index.html con estado 200 en la ruta del frontend %s', async (ruta) => {
    expect(await reglaDeRuta(ruta)).toEqual({ src: rutaDelFrontend, dest: '/index.html' })
  })

  it.each(['/no-existe', '/loginx', '/wp-login.php', '/dashboard.php'])(
    'responde 404 con la página no encontrada en %s',
    async (ruta) => {
      expect(await reglaDeRuta(ruta)).toEqual({ src: '^/.*$', dest: '/404.html', status: 404 })
    },
  )

  it('sirve el manifest de la PWA como application/manifest+json', async () => {
    const { routes } = (await leerJson(join(salida, 'config.json'))) as { routes: Regla[] }
    // Vercel acumula los headers de cada regla con `continue` que coincide.
    const headers = Object.assign(
      {},
      ...routes
        .filter(
          ({ src, continue: sigue }) =>
            sigue && src && new RegExp(src).test('/manifest.webmanifest'),
        )
        .map((regla) => regla.headers),
    )

    expect(headers).toMatchObject({ 'Content-Type': 'application/manifest+json' })
    expect(headers).toMatchObject({ 'X-Content-Type-Options': 'nosniff' })
  })

  it('falla si el frontend compilado no trae 404.html', async () => {
    const sin404 = join(carpeta, 'dist-sin-404')
    await mkdir(sin404, { recursive: true })
    await writeFile(join(sin404, 'index.html'), '<!doctype html>')

    await expect(
      construirSalidaVercel({ frontendDist: sin404, salida: join(carpeta, 'salida-sin-404') }),
    ).rejects.toThrow(/404\.html/)
  })

  it('falla si el frontend compilado no trae login.html', async () => {
    const sinLogin = join(carpeta, 'dist-sin-login')
    await mkdir(sinLogin, { recursive: true })
    await writeFile(join(sinLogin, 'index.html'), '<!doctype html>')
    await writeFile(join(sinLogin, '404.html'), '<!doctype html>')

    await expect(
      construirSalidaVercel({ frontendDist: sinLogin, salida: join(carpeta, 'salida-sin-login') }),
    ).rejects.toThrow(/login\.html/)
  })

  it('declara la función de la API para Node.js 24', async () => {
    expect(await leerJson(join(salida, 'functions/api.func/.vc-config.json'))).toEqual({
      runtime: 'nodejs24.x',
      handler: 'index.mjs',
      launcherType: 'Nodejs',
      shouldAddHelpers: false,
    })
  })

  it('empaqueta una función que responde GET /api/salud con la base de datos', async () => {
    const respuesta = await request(await cargarFuncion()).get('/api/salud')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({ estado: 'ok' })
  })

  it('empaqueta una función que responde 404 con el formato común bajo /api', async () => {
    const respuesta = await request(await cargarFuncion()).get('/api/no-existe')

    expect(respuesta.status).toBe(404)
    expect(respuesta.body.error.codigo).toBe('NO_ENCONTRADO')
  })

  it('empaqueta una función cuya ruta privada responde 401 sin datos si no hay sesión', async () => {
    const respuesta = await request(await cargarFuncion()).get('/api/auth/yo')

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_AUTENTICADO', mensaje: 'Inicie sesión para continuar.' },
    })
  })
})
