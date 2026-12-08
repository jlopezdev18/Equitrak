import { ErrorEnvioSms, type EnviadorSms } from './enviador-sms.ts'

export interface CredencialesTwilio {
  accountSid: string
  authToken: string
  /** Número de Twilio que envía los SMS, en formato E.164. */
  from: string
}

/** Tiempo máximo de espera a Twilio, para no agotar el tiempo de la función de Vercel. */
const TIEMPO_MAXIMO_MS = 10_000

/**
 * Enviador de producción: llama a la API REST de Twilio con `fetch`, sin su SDK.
 * Las pruebas le pasan un `fetch` simulado.
 * https://www.twilio.com/docs/messaging/api/message-resource#create-a-message-resource
 */
export class EnviadorSmsTwilio implements EnviadorSms {
  readonly #credenciales: CredencialesTwilio
  readonly #fetch: typeof fetch

  constructor(credenciales: CredencialesTwilio, fetchImpl: typeof fetch = fetch) {
    this.#credenciales = credenciales
    this.#fetch = fetchImpl
  }

  async enviar(telefono: string, mensaje: string): Promise<void> {
    const { accountSid, authToken, from } = this.#credenciales
    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`
    const basica = Buffer.from(`${accountSid}:${authToken}`).toString('base64')

    let respuesta: Response
    try {
      respuesta = await this.#fetch(url, {
        method: 'POST',
        headers: { Authorization: `Basic ${basica}` },
        body: new URLSearchParams({ To: telefono, From: from, Body: mensaje }),
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      })
    } catch (error) {
      // El mensaje del error de red podría incluir la URL con el Account SID.
      const tipo = error instanceof Error ? error.name : typeof error
      throw new ErrorEnvioSms(`Twilio no respondió (${tipo}).`)
    }

    if (!respuesta.ok) {
      const codigo = await codigoDeError(respuesta)
      throw new ErrorEnvioSms(
        `Twilio respondió ${respuesta.status}${codigo === undefined ? '' : ` (código ${codigo})`}.`,
      )
    }
  }
}

/**
 * Código de error de Twilio (https://www.twilio.com/docs/api/errors). Solo se usa
 * el código: el mensaje de Twilio puede incluir el teléfono del cliente.
 */
async function codigoDeError(respuesta: Response): Promise<number | undefined> {
  try {
    const cuerpo: unknown = await respuesta.json()
    if (typeof cuerpo === 'object' && cuerpo !== null && 'code' in cuerpo) {
      return typeof cuerpo.code === 'number' ? cuerpo.code : undefined
    }
  } catch {
    // Una respuesta que no es JSON, como una página de error de un proxy.
  }
  return undefined
}
