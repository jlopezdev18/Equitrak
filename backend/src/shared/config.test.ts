import { describe, expect, it } from 'vitest'
import { cargarConfig } from './config.ts'

const DATABASE_URL = 'postgres://equitrak:equitrak@localhost:5432/equitrak'

// Valores con el formato de Twilio, inventados para las pruebas.
const TWILIO = {
  TWILIO_ACCOUNT_SID: 'AC0123456789abcdef0123456789abcdef',
  TWILIO_AUTH_TOKEN: 'token-secreto-de-prueba',
  TWILIO_FROM: '+15005550006',
}

describe('cargarConfig', () => {
  it('usa los valores por defecto de las variables opcionales', () => {
    expect(cargarConfig({ DATABASE_URL })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
      SMS_PROVEEDOR: 'consola',
    })
  })

  it('convierte PORT a número', () => {
    const env = { DATABASE_URL, PORT: '8080', NODE_ENV: 'production', ...TWILIO }

    expect(cargarConfig(env)).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
      DATABASE_URL,
      SMS_PROVEEDOR: 'twilio',
      ...TWILIO,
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

describe('cargarConfig: SMS (ADR 0009)', () => {
  it('usa el enviador de consola en pruebas, sin claves de Twilio', () => {
    expect(cargarConfig({ DATABASE_URL, NODE_ENV: 'test' }).SMS_PROVEEDOR).toBe('consola')
  })

  it('acepta Twilio con sus tres variables', () => {
    expect(cargarConfig({ DATABASE_URL, SMS_PROVEEDOR: 'twilio', ...TWILIO })).toMatchObject({
      SMS_PROVEEDOR: 'twilio',
      ...TWILIO,
    })
  })

  it('exige las claves de Twilio cuando SMS_PROVEEDOR es twilio', () => {
    const error = capturarError({ DATABASE_URL, SMS_PROVEEDOR: 'twilio' })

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
      cargarConfig({ DATABASE_URL, NODE_ENV: 'production', SMS_PROVEEDOR: 'consola', ...TWILIO }),
    ).toThrow(/SMS_PROVEEDOR/)
  })

  it('rechaza un proveedor desconocido', () => {
    expect(() => cargarConfig({ DATABASE_URL, SMS_PROVEEDOR: 'correo' })).toThrow(/SMS_PROVEEDOR/)
  })

  it('rechaza un Account SID o un remitente mal formados sin mostrar sus valores', () => {
    const error = capturarError({
      DATABASE_URL,
      SMS_PROVEEDOR: 'twilio',
      ...TWILIO,
      TWILIO_ACCOUNT_SID: 'sid-secreto',
      TWILIO_FROM: '5005550006',
    })

    expect(error).toMatch(/TWILIO_ACCOUNT_SID/)
    expect(error).toMatch(/TWILIO_FROM/)
    expect(error).not.toMatch(/sid-secreto/)
    expect(error).not.toMatch(/5005550006/)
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
