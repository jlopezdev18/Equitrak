import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { ejecutarTarea } from './arranque.ts'

const DATABASE_URL = 'postgres://equitrak:clave-secreta@localhost:5432/equitrak'
const fallo = 'No se pudo completar la tarea'

let consolaError: MockInstance<typeof console.error>

beforeEach(() => {
  consolaError = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  consolaError.mockRestore()
})

/** Todo lo que la tarea escribió con console.error, en un solo texto. */
function errores(): string {
  return consolaError.mock.calls.flat().join('\n')
}

describe('ejecutarTarea', () => {
  it('pasa a la tarea la configuración validada y el entorno, y devuelve 0', async () => {
    const env = { DATABASE_URL, PORT: '8080', OTRA: 'valor' }
    const tarea = vi.fn(async () => {})

    await expect(ejecutarTarea(tarea, { env, fallo })).resolves.toBe(0)

    expect(tarea).toHaveBeenCalledWith(
      { NODE_ENV: 'development', PORT: 8080, DATABASE_URL, MENSAJES_PROVEEDOR: 'consola' },
      env,
    )
    expect(consolaError).not.toHaveBeenCalled()
  })

  it('no ejecuta la tarea si la configuración es inválida y nombra la variable', async () => {
    const tarea = vi.fn(async () => {})

    await expect(ejecutarTarea(tarea, { env: { DATABASE_URL, PORT: 'abc' }, fallo })).resolves.toBe(
      1,
    )

    expect(tarea).not.toHaveBeenCalled()
    expect(errores()).toContain(fallo)
    expect(errores()).toContain('PORT')
  })

  it('devuelve 1 si falta DATABASE_URL, sin mostrar otras variables del entorno', async () => {
    const env = { PORT: '3999', ADMIN_CONTRASENA: 'clave-secreta' }

    await expect(ejecutarTarea(async () => {}, { env, fallo })).resolves.toBe(1)

    expect(errores()).toContain('DATABASE_URL')
    expect(errores()).not.toContain('clave-secreta')
  })

  it('devuelve 1 en producción sin las claves de Twilio y nombra la que falta (ADR 0017)', async () => {
    const env = {
      NODE_ENV: 'production',
      DATABASE_URL,
      TWILIO_ACCOUNT_SID: '',
      TWILIO_AUTH_TOKEN: '',
      TWILIO_FROM: '',
    }
    const tarea = vi.fn(async () => {})

    await expect(ejecutarTarea(tarea, { env, fallo })).resolves.toBe(1)

    expect(tarea).not.toHaveBeenCalled()
    expect(errores()).toContain('TWILIO_AUTH_TOKEN')
    expect(errores()).not.toContain('clave-secreta')
  })

  it('devuelve 1 si la tarea falla y muestra el error con su cadena de causas', async () => {
    const causa = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5433'), {
      code: 'ECONNREFUSED',
    })
    const tarea = async () => {
      throw new Error('Failed query: insert into "personal"\nparams: clave-secreta', {
        cause: causa,
      })
    }

    await expect(ejecutarTarea(tarea, { env: { DATABASE_URL }, fallo })).resolves.toBe(1)

    expect(consolaError).toHaveBeenCalledOnce()
    expect(errores()).toBe(
      `${fallo}: Failed query: insert into "personal" ← connect ECONNREFUSED 127.0.0.1:5433`,
    )
  })

  it('no muestra la pila ni los valores de un error que no es de la clase Error', async () => {
    const tarea = async () => {
      throw 'algo inesperado'
    }

    await expect(ejecutarTarea(tarea, { env: { DATABASE_URL }, fallo })).resolves.toBe(1)

    expect(errores()).toBe(`${fallo}: algo inesperado`)
  })
})
