import { describe, expect, it, vi } from 'vitest'
import { describirCausas } from '../../shared/errors.ts'
import { ErrorEnvioSms } from './enviador-sms.ts'
import { EnviadorSmsTwilio } from './enviador-sms-twilio.ts'

// Credenciales inventadas: las pruebas nunca llaman a Twilio, simulan fetch.
const CREDENCIALES = {
  accountSid: 'AC0123456789abcdef0123456789abcdef',
  authToken: 'token-secreto-de-prueba',
  from: '+15005550006',
}

function respuesta(status: number, cuerpo: unknown) {
  return new Response(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), { status })
}

function fetchQueResponde(status: number, cuerpo: unknown) {
  return vi.fn<typeof fetch>(async () => respuesta(status, cuerpo))
}

async function capturarError(promesa: Promise<unknown>): Promise<ErrorEnvioSms> {
  try {
    await promesa
  } catch (error) {
    if (error instanceof ErrorEnvioSms) return error
    throw error
  }
  throw new Error('El envío no falló')
}

/** Todo lo que un error puede mostrar en un log o una respuesta. */
function textoVisible(error: ErrorEnvioSms): string {
  return [error.message, error.detalle, error.stack, describirCausas(error), JSON.stringify(error)]
    .map(String)
    .join('\n')
}

describe('EnviadorSmsTwilio', () => {
  it('envía el SMS con la API REST de Twilio', async () => {
    const fetchSimulado = fetchQueResponde(201, { sid: 'SM0123' })
    const enviador = new EnviadorSmsTwilio(CREDENCIALES, fetchSimulado)

    await enviador.enviar('+50499998888', 'Su alquiler vence mañana.')

    expect(fetchSimulado).toHaveBeenCalledOnce()
    const [url, init] = fetchSimulado.mock.calls[0]!
    expect(url).toBe(
      'https://api.twilio.com/2010-04-01/Accounts/AC0123456789abcdef0123456789abcdef/Messages.json',
    )
    expect(init?.method).toBe('POST')
    const basica = Buffer.from(`${CREDENCIALES.accountSid}:${CREDENCIALES.authToken}`).toString(
      'base64',
    )
    expect(new Headers(init?.headers).get('authorization')).toBe(`Basic ${basica}`)
    expect(Object.fromEntries(new URLSearchParams(String(init?.body)))).toEqual({
      To: '+50499998888',
      From: '+15005550006',
      Body: 'Su alquiler vence mañana.',
    })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('convierte un error de Twilio en un ErrorEnvioSms sin exponer las claves', async () => {
    const fetchSimulado = fetchQueResponde(401, {
      code: 20003,
      message: `Authenticate ${CREDENCIALES.authToken}`,
      status: 401,
    })
    const enviador = new EnviadorSmsTwilio(CREDENCIALES, fetchSimulado)

    const error = await capturarError(enviador.enviar('+50499998888', 'Hola'))

    expect(error).toMatchObject({ status: 502, codigo: 'SMS_NO_ENVIADO' })
    expect(error.detalle).toBe('Twilio respondió 401 (código 20003).')
    expect(textoVisible(error)).not.toContain(CREDENCIALES.authToken)
    expect(textoVisible(error)).not.toContain(CREDENCIALES.accountSid)
  })

  it('acepta una respuesta de error que no es JSON', async () => {
    const enviador = new EnviadorSmsTwilio(CREDENCIALES, fetchQueResponde(503, '<html>'))

    const error = await capturarError(enviador.enviar('+50499998888', 'Hola'))

    expect(error.detalle).toBe('Twilio respondió 503.')
  })

  it('convierte un fallo de red en un ErrorEnvioSms sin exponer las claves', async () => {
    const fetchSimulado = vi.fn<typeof fetch>(async () => {
      throw new TypeError(`fetch failed ${CREDENCIALES.accountSid}:${CREDENCIALES.authToken}`)
    })
    const enviador = new EnviadorSmsTwilio(CREDENCIALES, fetchSimulado)

    const error = await capturarError(enviador.enviar('+50499998888', 'Hola'))

    expect(error).toMatchObject({ status: 502, codigo: 'SMS_NO_ENVIADO' })
    expect(error.detalle).toBe('Twilio no respondió (TypeError).')
    expect(textoVisible(error)).not.toContain(CREDENCIALES.authToken)
    expect(textoVisible(error)).not.toContain(CREDENCIALES.accountSid)
  })
})
