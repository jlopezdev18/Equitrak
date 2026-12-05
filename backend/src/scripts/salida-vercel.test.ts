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

  it('sirve primero los archivos, envía /api a la función y el resto a index.html', async () => {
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
        { handle: 'filesystem' },
        { src: '^/api(?:/.*)?$', dest: '/api' },
        { src: '^/.*$', dest: '/index.html' },
      ],
    })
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
