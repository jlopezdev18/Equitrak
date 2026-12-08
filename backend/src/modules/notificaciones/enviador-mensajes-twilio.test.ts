import { describe, expect, it, vi } from 'vitest'
import { describirCausas } from '../../shared/errors.ts'
import {
  CREDENCIALES_TWILIO as CREDENCIALES,
  PLANTILLAS_TWILIO,
} from '../../test/twilio-de-prueba.ts'
import { ErrorEnvioMensaje } from './enviador-mensajes.ts'
import { EnviadorMensajesTwilio } from './enviador-mensajes-twilio.ts'
import { textoDelMensaje, type Mensaje } from './mensaje.ts'

const recordatorio: Mensaje = {
  tipo: 'recordatorio',
  equipo: 'Compactadora de rodillo',
  obra: 'Bulevar del Norte',
  fechaFin: '2026-03-12',
}

function respuesta(status: number, cuerpo: unknown) {
  return new Response(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), { status })
}

function fetchQueResponde(status: number, cuerpo: unknown) {
  return vi.fn<typeof fetch>(async () => respuesta(status, cuerpo))
}

/** Los campos del formulario que el enviador mandó a Twilio. */
function camposEnviados(fetchSimulado: ReturnType<typeof fetchQueResponde>) {
  const [, init] = fetchSimulado.mock.calls[0]!
  return Object.fromEntries(new URLSearchParams(String(init?.body)))
}

async function capturarError(promesa: Promise<unknown>): Promise<ErrorEnvioMensaje> {
  try {
    await promesa
  } catch (error) {
    if (error instanceof ErrorEnvioMensaje) return error
    throw error
  }
  throw new Error('El envío no falló')
}

/** Todo lo que un error puede mostrar en un log o una respuesta. */
function textoVisible(error: ErrorEnvioMensaje): string {
  return [error.message, error.detalle, error.stack, describirCausas(error), JSON.stringify(error)]
    .map(String)
    .join('\n')
}

describe('EnviadorMensajesTwilio', () => {
  it('envía el texto por WhatsApp con la API REST de Twilio', async () => {
    const fetchSimulado = fetchQueResponde(201, { sid: 'SM0123' })
    const enviador = new EnviadorMensajesTwilio(CREDENCIALES, fetchSimulado)

    await enviador.enviar('+50499998888', recordatorio)

    expect(fetchSimulado).toHaveBeenCalledOnce()
    const [url, init] = fetchSimulado.mock.calls[0]!
    expect(url).toBe(
      `https://api.twilio.com/2010-04-01/Accounts/${CREDENCIALES.accountSid}/Messages.json`,
    )
    expect(init?.method).toBe('POST')
    const basica = Buffer.from(`${CREDENCIALES.accountSid}:${CREDENCIALES.authToken}`).toString(
      'base64',
    )
    expect(new Headers(init?.headers).get('authorization')).toBe(`Basic ${basica}`)
    expect(camposEnviados(fetchSimulado)).toEqual({
      To: 'whatsapp:+50499998888',
      From: `whatsapp:${CREDENCIALES.from}`,
      Body: textoDelMensaje(recordatorio),
    })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('envía la plantilla con sus variables si está configurada para el tipo', async () => {
    const fetchSimulado = fetchQueResponde(201, { sid: 'SM0123' })
    const enviador = new EnviadorMensajesTwilio(
      { ...CREDENCIALES, plantillas: PLANTILLAS_TWILIO },
      fetchSimulado,
    )

    await enviador.enviar('+50499998888', { ...recordatorio, tipo: 'aviso_vencimiento' })

    const campos = camposEnviados(fetchSimulado)
    expect(campos).toEqual({
      To: 'whatsapp:+50499998888',
      From: `whatsapp:${CREDENCIALES.from}`,
      ContentSid: PLANTILLAS_TWILIO.aviso_vencimiento,
      ContentVariables: expect.any(String),
    })
    expect(JSON.parse(campos.ContentVariables!)).toEqual({
      1: 'Compactadora de rodillo',
      2: 'Bulevar del Norte',
      3: '12/03/2026',
    })
  })

  it('envía el texto si solo está configurada la plantilla del otro tipo', async () => {
    const fetchSimulado = fetchQueResponde(201, { sid: 'SM0123' })
    const plantillas = { aviso_vencimiento: PLANTILLAS_TWILIO.aviso_vencimiento }
    const enviador = new EnviadorMensajesTwilio({ ...CREDENCIALES, plantillas }, fetchSimulado)

    await enviador.enviar('+50499998888', recordatorio)

    expect(camposEnviados(fetchSimulado)).toMatchObject({ Body: textoDelMensaje(recordatorio) })
    expect(camposEnviados(fetchSimulado)).not.toHaveProperty('ContentSid')
  })

  it('convierte un error de Twilio en un ErrorEnvioMensaje sin exponer las claves', async () => {
    const fetchSimulado = fetchQueResponde(401, {
      code: 20003,
      message: `Authenticate ${CREDENCIALES.authToken}`,
      status: 401,
    })
    const enviador = new EnviadorMensajesTwilio(CREDENCIALES, fetchSimulado)

    const error = await capturarError(enviador.enviar('+50499998888', recordatorio))

    expect(error).toMatchObject({ status: 502, codigo: 'MENSAJE_NO_ENVIADO' })
    expect(error.detalle).toBe('Twilio respondió 401 (código 20003).')
    expect(textoVisible(error)).not.toContain(CREDENCIALES.authToken)
    expect(textoVisible(error)).not.toContain(CREDENCIALES.accountSid)
  })

  it('acepta una respuesta de error que no es JSON', async () => {
    const enviador = new EnviadorMensajesTwilio(CREDENCIALES, fetchQueResponde(503, '<html>'))

    const error = await capturarError(enviador.enviar('+50499998888', recordatorio))

    expect(error.detalle).toBe('Twilio respondió 503.')
  })

  it('convierte un fallo de red en un ErrorEnvioMensaje sin exponer las claves', async () => {
    const fetchSimulado = vi.fn<typeof fetch>(async () => {
      throw new TypeError(`fetch failed ${CREDENCIALES.accountSid}:${CREDENCIALES.authToken}`)
    })
    const enviador = new EnviadorMensajesTwilio(CREDENCIALES, fetchSimulado)

    const error = await capturarError(enviador.enviar('+50499998888', recordatorio))

    expect(error).toMatchObject({ status: 502, codigo: 'MENSAJE_NO_ENVIADO' })
    expect(error.detalle).toBe('Twilio no respondió (TypeError).')
    expect(textoVisible(error)).not.toContain(CREDENCIALES.authToken)
    expect(textoVisible(error)).not.toContain(CREDENCIALES.accountSid)
  })
})
