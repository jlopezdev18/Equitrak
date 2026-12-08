import { describe, expect, it, vi } from 'vitest'
import { cargarConfig } from '../../shared/config.ts'
import {
  ENV_PLANTILLAS_TWILIO,
  ENV_TWILIO,
  PLANTILLAS_TWILIO,
} from '../../test/twilio-de-prueba.ts'
import { crearEnviadorMensajes } from './crear-enviador-mensajes.ts'
import { EnviadorMensajesConsola } from './enviador-mensajes-consola.ts'
import { EnviadorMensajesTwilio } from './enviador-mensajes-twilio.ts'

const DATABASE_URL = 'postgres://equitrak:equitrak@localhost:5432/equitrak'

describe('crearEnviadorMensajes', () => {
  it('usa la consola en las pruebas, así que nunca llama a Twilio', () => {
    const config = cargarConfig({ ...process.env, DATABASE_URL })

    expect(crearEnviadorMensajes(config)).toBeInstanceOf(EnviadorMensajesConsola)
  })

  it('usa Twilio cuando MENSAJES_PROVEEDOR es twilio', () => {
    const config = cargarConfig({ DATABASE_URL, MENSAJES_PROVEEDOR: 'twilio', ...ENV_TWILIO })

    expect(crearEnviadorMensajes(config)).toBeInstanceOf(EnviadorMensajesTwilio)
  })

  it('pasa a Twilio las plantillas configuradas', async () => {
    const config = cargarConfig({
      DATABASE_URL,
      MENSAJES_PROVEEDOR: 'twilio',
      ...ENV_TWILIO,
      ...ENV_PLANTILLAS_TWILIO,
    })
    const fetchSimulado = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 201 }))

    await crearEnviadorMensajes(config).enviar('+50499998888', {
      tipo: 'recordatorio',
      equipo: 'Andamio',
      obra: 'Torre Morazán',
      fechaFin: '2026-03-12',
    })

    const campos = new URLSearchParams(String(fetchSimulado.mock.calls[0]![1]?.body))
    expect(campos.get('ContentSid')).toBe(PLANTILLAS_TWILIO.recordatorio)
    fetchSimulado.mockRestore()
  })
})
