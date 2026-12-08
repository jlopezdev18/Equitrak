import { describe, expect, it, vi } from 'vitest'
import { EnviadorMensajesConsola } from './enviador-mensajes-consola.ts'
import type { Mensaje } from './mensaje.ts'

const recordatorio: Mensaje = {
  tipo: 'recordatorio',
  equipo: 'Mezcladora 1 saco',
  obra: 'Puente Río Blanco',
  fechaFin: '2026-03-12',
}
const aviso: Mensaje = { ...recordatorio, tipo: 'aviso_vencimiento' }

describe('EnviadorMensajesConsola', () => {
  it('guarda los mensajes enviados con su texto para comprobarlos', async () => {
    const enviador = new EnviadorMensajesConsola(() => {})

    await enviador.enviar('+50499998888', recordatorio)
    await enviador.enviar('+50433334444', aviso)

    expect(enviador.enviados).toEqual([
      {
        telefono: '+50499998888',
        mensaje: recordatorio,
        texto: expect.stringContaining('termina mañana, 12/03/2026'),
      },
      {
        telefono: '+50433334444',
        mensaje: aviso,
        texto: expect.stringContaining('terminó el 12/03/2026'),
      },
    ])
  })

  it('escribe cada mensaje en el log', async () => {
    const log = vi.fn()

    await new EnviadorMensajesConsola(log).enviar('+50499998888', recordatorio)

    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/^\[WhatsApp consola\] \+50499998888: Equitrak: el alquiler de/),
    )
  })

  it('escribe en la consola si no recibe un log', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})

    await new EnviadorMensajesConsola().enviar('+50499998888', recordatorio)

    expect(info).toHaveBeenCalledWith(expect.stringContaining('[WhatsApp consola] +50499998888'))
    info.mockRestore()
  })
})
