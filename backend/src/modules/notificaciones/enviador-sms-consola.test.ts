import { describe, expect, it, vi } from 'vitest'
import { EnviadorSmsConsola } from './enviador-sms-consola.ts'

describe('EnviadorSmsConsola', () => {
  it('guarda los mensajes enviados para comprobarlos', async () => {
    const enviador = new EnviadorSmsConsola(() => {})

    await enviador.enviar('+50499998888', 'Su alquiler vence mañana.')
    await enviador.enviar('+50433334444', 'Su alquiler venció hoy.')

    expect(enviador.enviados).toEqual([
      { telefono: '+50499998888', mensaje: 'Su alquiler vence mañana.' },
      { telefono: '+50433334444', mensaje: 'Su alquiler venció hoy.' },
    ])
  })

  it('escribe cada mensaje en el log', async () => {
    const log = vi.fn()
    const enviador = new EnviadorSmsConsola(log)

    await enviador.enviar('+50499998888', 'Su alquiler vence mañana.')

    expect(log).toHaveBeenCalledWith('[SMS consola] +50499998888: Su alquiler vence mañana.')
  })

  it('escribe en la consola si no recibe un log', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})

    await new EnviadorSmsConsola().enviar('+50499998888', 'Hola')

    expect(info).toHaveBeenCalledWith('[SMS consola] +50499998888: Hola')
    info.mockRestore()
  })
})
