import type { Config } from '../../shared/config.ts'
import type { EnviadorMensajes } from './enviador-mensajes.ts'
import { EnviadorMensajesConsola } from './enviador-mensajes-consola.ts'
import { EnviadorMensajesTwilio } from './enviador-mensajes-twilio.ts'

/** Elige el enviador según MENSAJES_PROVEEDOR, ya validado por cargarConfig (ADR 0017). */
export function crearEnviadorMensajes(config: Config): EnviadorMensajes {
  if (config.MENSAJES_PROVEEDOR === 'twilio') {
    return new EnviadorMensajesTwilio({
      accountSid: config.TWILIO_ACCOUNT_SID,
      authToken: config.TWILIO_AUTH_TOKEN,
      from: config.TWILIO_FROM,
      plantillas: {
        recordatorio: config.TWILIO_PLANTILLA_RECORDATORIO,
        aviso_vencimiento: config.TWILIO_PLANTILLA_AVISO_VENCIMIENTO,
      },
    })
  }
  return new EnviadorMensajesConsola()
}
