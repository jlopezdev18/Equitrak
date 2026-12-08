import { describe, expect, it } from 'vitest'
import { cargarConfig } from '../../shared/config.ts'
import { ENV_TWILIO } from '../../test/twilio-de-prueba.ts'
import { crearEnviadorSms } from './crear-enviador-sms.ts'
import { EnviadorSmsConsola } from './enviador-sms-consola.ts'
import { EnviadorSmsTwilio } from './enviador-sms-twilio.ts'

const DATABASE_URL = 'postgres://equitrak:equitrak@localhost:5432/equitrak'

describe('crearEnviadorSms', () => {
  it('usa la consola en las pruebas, así que nunca llama a Twilio', () => {
    const config = cargarConfig({ ...process.env, DATABASE_URL })

    expect(crearEnviadorSms(config)).toBeInstanceOf(EnviadorSmsConsola)
  })

  it('usa Twilio cuando SMS_PROVEEDOR es twilio', () => {
    const config = cargarConfig({
      DATABASE_URL,
      SMS_PROVEEDOR: 'twilio',
      ...ENV_TWILIO,
    })

    expect(crearEnviadorSms(config)).toBeInstanceOf(EnviadorSmsTwilio)
  })
})
