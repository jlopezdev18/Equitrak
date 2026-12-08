import { describe, expect, it } from 'vitest'
import { ENV_PLANTILLAS_TWILIO, ENV_TWILIO } from '../test/twilio-de-prueba.ts'
import { cargarConfig } from './config.ts'

const DATABASE_URL = 'postgres://equitrak:equitrak@localhost:5432/equitrak'

/** Clave de las tareas programadas inventada para las pruebas, con la longitud mínima. */
const TAREAS_CLAVE = 't'.repeat(32)

describe('cargarConfig', () => {
  it('usa los valores por defecto de las variables opcionales', () => {
    expect(cargarConfig({ DATABASE_URL })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
      MENSAJES_PROVEEDOR: 'consola',
    })
  })

  it('convierte PORT a número', () => {
    const env = { DATABASE_URL, PORT: '8080', NODE_ENV: 'production', TAREAS_CLAVE, ...ENV_TWILIO }

    expect(cargarConfig(env)).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
      DATABASE_URL,
      TAREAS_CLAVE,
      MENSAJES_PROVEEDOR: 'twilio',
      ...ENV_TWILIO,
    })
  })

  it('acepta el esquema postgresql:// que usa Neon', () => {
    const neon = 'postgresql://usuario:clave@ep-ejemplo.neon.tech/equitrak?sslmode=require'

    expect(cargarConfig({ DATABASE_URL: neon }).DATABASE_URL).toBe(neon)
  })

  it('rechaza una configuración inválida e indica la variable', () => {
    expect(() => cargarConfig({ DATABASE_URL, PORT: 'abc' })).toThrow(/PORT/)
  })

  it('exige DATABASE_URL', () => {
    expect(() => cargarConfig({})).toThrow(/DATABASE_URL/)
  })

  it('rechaza una DATABASE_URL que no es de PostgreSQL sin mostrar su valor', () => {
    const url = 'mysql://usuario:clave-secreta@localhost/equitrak'

    expect(() => cargarConfig({ DATABASE_URL: url })).toThrow(/DATABASE_URL/)
    expect(() => cargarConfig({ DATABASE_URL: url })).not.toThrow(/clave-secreta/)
  })
})

describe('cargarConfig: mensajes por WhatsApp (ADR 0017)', () => {
  it('usa el enviador de consola en pruebas, sin claves de Twilio', () => {
    expect(cargarConfig({ DATABASE_URL, NODE_ENV: 'test' }).MENSAJES_PROVEEDOR).toBe('consola')
  })

  it('acepta Twilio con sus tres variables y sin plantillas', () => {
    expect(
      cargarConfig({ DATABASE_URL, MENSAJES_PROVEEDOR: 'twilio', ...ENV_TWILIO }),
    ).toMatchObject({ MENSAJES_PROVEEDOR: 'twilio', ...ENV_TWILIO })
  })

  it('acepta los ContentSid de las dos plantillas', () => {
    const env = {
      DATABASE_URL,
      MENSAJES_PROVEEDOR: 'twilio',
      ...ENV_TWILIO,
      ...ENV_PLANTILLAS_TWILIO,
    }

    expect(cargarConfig(env)).toMatchObject(ENV_PLANTILLAS_TWILIO)
  })

  it('exige las claves de Twilio cuando MENSAJES_PROVEEDOR es twilio', () => {
    const error = capturarError({ DATABASE_URL, MENSAJES_PROVEEDOR: 'twilio' })

    expect(error).toMatch(/TWILIO_ACCOUNT_SID/)
    expect(error).toMatch(/TWILIO_AUTH_TOKEN/)
    expect(error).toMatch(/TWILIO_FROM/)
  })

  it('usa Twilio por defecto en producción y no arranca sin sus claves', () => {
    expect(() => cargarConfig({ DATABASE_URL, NODE_ENV: 'production' })).toThrow(
      /TWILIO_AUTH_TOKEN/,
    )
  })

  it('no permite el enviador de consola en producción', () => {
    expect(() =>
      cargarConfig({
        DATABASE_URL,
        NODE_ENV: 'production',
        MENSAJES_PROVEEDOR: 'consola',
        TAREAS_CLAVE,
        ...ENV_TWILIO,
      }),
    ).toThrow(/MENSAJES_PROVEEDOR/)
  })

  it('rechaza un proveedor desconocido', () => {
    expect(() => cargarConfig({ DATABASE_URL, MENSAJES_PROVEEDOR: 'correo' })).toThrow(
      /MENSAJES_PROVEEDOR/,
    )
  })

  it('rechaza un Account SID, un remitente o una plantilla mal formados sin mostrar sus valores', () => {
    const error = capturarError({
      DATABASE_URL,
      MENSAJES_PROVEEDOR: 'twilio',
      ...ENV_TWILIO,
      TWILIO_ACCOUNT_SID: 'sid-secreto',
      TWILIO_FROM: 'whatsapp:+14155238886',
      TWILIO_PLANTILLA_RECORDATORIO: 'plantilla-mal',
    })

    expect(error).toMatch(/TWILIO_ACCOUNT_SID/)
    expect(error).toMatch(/TWILIO_FROM/)
    expect(error).toMatch(/TWILIO_PLANTILLA_RECORDATORIO/)
    expect(error).not.toMatch(/sid-secreto/)
    expect(error).not.toMatch(/14155238886/)
    expect(error).not.toMatch(/plantilla-mal/)
  })
})

describe('cargarConfig: clave de las tareas programadas (ADR 0017)', () => {
  it('acepta TAREAS_CLAVE de 32 caracteres o más', () => {
    expect(cargarConfig({ DATABASE_URL, TAREAS_CLAVE }).TAREAS_CLAVE).toBe(TAREAS_CLAVE)
  })

  it('no la exige fuera de producción', () => {
    expect(cargarConfig({ DATABASE_URL }).TAREAS_CLAVE).toBeUndefined()
  })

  it('exige TAREAS_CLAVE en producción', () => {
    expect(() => cargarConfig({ DATABASE_URL, NODE_ENV: 'production', ...ENV_TWILIO })).toThrow(
      /TAREAS_CLAVE/,
    )
  })

  it('rechaza una clave corta sin mostrar su valor', () => {
    const error = capturarError({ DATABASE_URL, TAREAS_CLAVE: 'clave-corta' })

    expect(error).toMatch(/TAREAS_CLAVE/)
    expect(error).not.toMatch(/clave-corta/)
  })
})

function capturarError(env: NodeJS.ProcessEnv): string {
  try {
    cargarConfig(env)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  throw new Error('cargarConfig no lanzó ningún error')
}
