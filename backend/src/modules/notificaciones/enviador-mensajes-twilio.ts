import { ErrorEnvioMensaje, type EnviadorMensajes } from './enviador-mensajes.ts'
import { textoDelMensaje, variablesDelMensaje, type Mensaje, type TipoMensaje } from './mensaje.ts'

export interface CredencialesTwilio {
  accountSid: string
  authToken: string
  /** Número de WhatsApp de Twilio que envía los mensajes, en formato E.164 y sin `whatsapp:`. */
  from: string
  /** ContentSid de cada plantilla aprobada por Meta. Un tipo sin plantilla se envía como texto. */
  plantillas?: Partial<Record<TipoMensaje, string>>
}

/** Tiempo máximo de espera a Twilio, para no agotar el tiempo de la función de Vercel. */
const TIEMPO_MAXIMO_MS = 10_000

/**
 * Enviador de producción: envía por WhatsApp con la API REST de Twilio y `fetch`,
 * sin su SDK. Las pruebas le pasan un `fetch` simulado.
 * https://www.twilio.com/docs/messaging/api/message-resource#create-a-message-resource
 */
export class EnviadorMensajesTwilio implements EnviadorMensajes {
  readonly #credenciales: CredencialesTwilio
  readonly #fetch: typeof fetch

  constructor(credenciales: CredencialesTwilio, fetchImpl: typeof fetch = fetch) {
    this.#credenciales = credenciales
    this.#fetch = fetchImpl
  }

  async enviar(telefono: string, mensaje: Mensaje): Promise<void> {
    const { accountSid, authToken, from, plantillas } = this.#credenciales
    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`
    const basica = Buffer.from(`${accountSid}:${authToken}`).toString('base64')
    const campos = new URLSearchParams({ To: `whatsapp:${telefono}`, From: `whatsapp:${from}` })
    const plantilla = plantillas?.[mensaje.tipo]
    if (plantilla) {
      // Fuera de las 24 h desde el último mensaje del cliente, WhatsApp solo acepta
      // plantillas aprobadas; el texto libre falla con el error 63016 (ADR 0017).
      campos.set('ContentSid', plantilla)
      campos.set('ContentVariables', JSON.stringify(variablesDelMensaje(mensaje)))
    } else {
      campos.set('Body', textoDelMensaje(mensaje))
    }

    let respuesta: Response
    try {
      respuesta = await this.#fetch(url, {
        method: 'POST',
        headers: { Authorization: `Basic ${basica}` },
        body: campos,
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      })
    } catch (error) {
      // El mensaje del error de red podría incluir la URL con el Account SID.
      const tipo = error instanceof Error ? error.name : typeof error
      throw new ErrorEnvioMensaje(`Twilio no respondió (${tipo}).`)
    }

    if (!respuesta.ok) {
      const codigo = await codigoDeError(respuesta)
      const sufijo = codigo === undefined ? '' : ` (código ${codigo})`
      throw new ErrorEnvioMensaje(`Twilio respondió ${respuesta.status}${sufijo}.`)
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
