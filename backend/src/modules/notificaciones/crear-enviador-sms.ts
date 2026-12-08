import type { Config } from '../../shared/config.ts'
import type { EnviadorSms } from './enviador-sms.ts'
import { EnviadorSmsConsola } from './enviador-sms-consola.ts'
import { EnviadorSmsTwilio } from './enviador-sms-twilio.ts'

/** Elige el enviador según SMS_PROVEEDOR, ya validado por cargarConfig (ADR 0009). */
export function crearEnviadorSms(config: Config): EnviadorSms {
  if (config.SMS_PROVEEDOR === 'twilio') {
    return new EnviadorSmsTwilio({
      accountSid: config.TWILIO_ACCOUNT_SID,
      authToken: config.TWILIO_AUTH_TOKEN,
      from: config.TWILIO_FROM,
    })
  }
  return new EnviadorSmsConsola()
}
