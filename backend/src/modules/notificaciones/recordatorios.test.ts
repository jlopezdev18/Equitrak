import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseDeLaApi, baseDePruebas } from '../../test/base-de-pruebas.ts'
import { crearAlquiler, crearCliente, crearEquipo, crearLinea } from '../../test/datos-de-prueba.ts'
import { ErrorEnvioMensaje, type EnviadorMensajes } from './enviador-mensajes.ts'
import { EnviadorMensajesConsola } from './enviador-mensajes-consola.ts'
import type { Mensaje } from './mensaje.ts'
import { enviarRecordatorios } from './recordatorios.ts'
import { notificacionesEnviadas } from './schema.ts'

/** Hoy en Tegucigalpa en estas pruebas: mañana es el 13 y ayer, el 11. */
const hoy = '2027-03-12'

let enviador: EnviadorMensajesConsola

beforeEach(() => {
  enviador = new EnviadorMensajesConsola(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

interface DatosLinea {
  fechaFin: string
  estado?: 'reservada' | 'entregada' | 'devuelta' | 'cancelada'
  telefono?: string
  equipo?: string
  obra?: string
}

/** Línea de un alquiler propio, entregada salvo que se indique otro estado. */
async function crearLineaDe({
  fechaFin,
  estado = 'entregada',
  telefono = '+50499990000',
  equipo = 'Retroexcavadora CAT 420F',
  obra = 'Residencial Las Lomas',
}: DatosLinea) {
  const cliente = await crearCliente({ telefono })
  const alquiler = await crearAlquiler({ clienteId: cliente.id, obra })
  const { id: equipoId } = await crearEquipo({ nombre: equipo })
  const fechas = { fechaInicio: '2027-02-01', fechaFin }
  const entrega =
    estado === 'reservada' || estado === 'cancelada' ? {} : { fechaEntrega: '2027-02-01' }
  const devolucion =
    estado === 'devuelta'
      ? { fechaDevolucion: '2027-03-05', cargoPorRetraso: '0.00', devueltaConDanos: false }
      : {}
  return crearLinea({
    alquilerId: alquiler.id,
    equipoId,
    estado,
    ...fechas,
    ...entrega,
    ...devolucion,
  })
}

/** Mensajes registrados en la base, como `{ lineaAlquilerId, tipo }`. */
async function registrados() {
  return baseDePruebas()
    .select({
      lineaAlquilerId: notificacionesEnviadas.lineaAlquilerId,
      tipo: notificacionesEnviadas.tipo,
    })
    .from(notificacionesEnviadas)
    .orderBy(notificacionesEnviadas.id)
}

/** Enviador que falla en el primer envío a `telefono` y después envía con normalidad. */
class EnviadorQueFallaUnaVez implements EnviadorMensajes {
  readonly consola = new EnviadorMensajesConsola(() => {})
  readonly #telefono: string
  readonly #error: Error
  #fallo = false

  constructor(telefono: string, error: Error = new ErrorEnvioMensaje('Twilio respondió 503.')) {
    this.#telefono = telefono
    this.#error = error
  }

  async enviar(telefono: string, mensaje: Mensaje): Promise<void> {
    if (telefono === this.#telefono && !this.#fallo) {
      this.#fallo = true
      throw this.#error
    }
    await this.consola.enviar(telefono, mensaje)
  }
}

describe('enviarRecordatorios', () => {
  it('envía el recordatorio de cada línea entregada que termina mañana al teléfono del cliente', async () => {
    const linea = await crearLineaDe({ fechaFin: '2027-03-13', telefono: '+50433334444' })

    const resultado = await enviarRecordatorios(baseDeLaApi(), enviador, hoy)

    expect(resultado).toEqual({ enviados: 1, fallidos: 0 })
    expect(enviador.enviados).toEqual([
      {
        telefono: '+50433334444',
        mensaje: {
          tipo: 'recordatorio',
          equipo: 'Retroexcavadora CAT 420F',
          obra: 'Residencial Las Lomas',
          fechaFin: '2027-03-13',
        },
        texto:
          'Equitrak: el alquiler de Retroexcavadora CAT 420F en la obra Residencial Las Lomas ' +
          'termina mañana, 13/03/2027. Por favor, prepare el equipo para su devolución.',
      },
    ])
    expect(await registrados()).toEqual([{ lineaAlquilerId: linea.id, tipo: 'recordatorio' }])
  })

  it('envía el aviso de vencimiento de cada línea entregada cuya fecha de fin ya pasó', async () => {
    const ayer = await crearLineaDe({
      fechaFin: '2027-03-11',
      equipo: 'Mezcladora 1 saco',
      obra: 'Puente Río Blanco',
    })
    const haceUnMes = await crearLineaDe({ fechaFin: '2027-02-12', telefono: '+50488887777' })

    const resultado = await enviarRecordatorios(baseDeLaApi(), enviador, hoy)

    expect(resultado).toEqual({ enviados: 2, fallidos: 0 })
    expect(enviador.enviados.map(({ telefono, mensaje }) => ({ telefono, mensaje }))).toEqual([
      {
        telefono: '+50488887777',
        mensaje: {
          tipo: 'aviso_vencimiento',
          equipo: 'Retroexcavadora CAT 420F',
          obra: 'Residencial Las Lomas',
          fechaFin: '2027-02-12',
        },
      },
      {
        telefono: '+50499990000',
        mensaje: {
          tipo: 'aviso_vencimiento',
          equipo: 'Mezcladora 1 saco',
          obra: 'Puente Río Blanco',
          fechaFin: '2027-03-11',
        },
      },
    ])
    expect(enviador.enviados[1]?.texto).toContain('terminó el 11/03/2027')
    expect(await registrados()).toEqual([
      { lineaAlquilerId: haceUnMes.id, tipo: 'aviso_vencimiento' },
      { lineaAlquilerId: ayer.id, tipo: 'aviso_vencimiento' },
    ])
  })

  it('no avisa de líneas devueltas, reservadas o canceladas, ni de las que terminan hoy o después de mañana', async () => {
    await crearLineaDe({ fechaFin: '2027-03-13', estado: 'devuelta' })
    await crearLineaDe({ fechaFin: '2027-03-11', estado: 'devuelta' })
    await crearLineaDe({ fechaFin: '2027-03-13', estado: 'reservada' })
    await crearLineaDe({ fechaFin: '2027-03-11', estado: 'cancelada' })
    await crearLineaDe({ fechaFin: '2027-03-12' })
    await crearLineaDe({ fechaFin: '2027-03-14' })

    const resultado = await enviarRecordatorios(baseDeLaApi(), enviador, hoy)

    expect(resultado).toEqual({ enviados: 0, fallidos: 0 })
    expect(enviador.enviados).toEqual([])
    expect(await registrados()).toEqual([])
  })

  it('no envía dos veces el mismo mensaje si la tarea se ejecuta de nuevo', async () => {
    await crearLineaDe({ fechaFin: '2027-03-13' })
    await crearLineaDe({ fechaFin: '2027-03-10' })

    await enviarRecordatorios(baseDeLaApi(), enviador, hoy)
    const segunda = await enviarRecordatorios(baseDeLaApi(), enviador, hoy)

    expect(segunda).toEqual({ enviados: 0, fallidos: 0 })
    expect(enviador.enviados.map(({ mensaje }) => mensaje.tipo)).toEqual([
      'recordatorio',
      'aviso_vencimiento',
    ])
  })

  it('envía el aviso de vencimiento de una línea que ya recibió su recordatorio', async () => {
    const linea = await crearLineaDe({ fechaFin: '2027-03-13' })
    await enviarRecordatorios(baseDeLaApi(), enviador, hoy)

    const pasadoManana = await enviarRecordatorios(baseDeLaApi(), enviador, '2027-03-14')

    expect(pasadoManana).toEqual({ enviados: 1, fallidos: 0 })
    expect(await registrados()).toEqual([
      { lineaAlquilerId: linea.id, tipo: 'recordatorio' },
      { lineaAlquilerId: linea.id, tipo: 'aviso_vencimiento' },
    ])
  })

  it('si un envío falla, sigue con los demás, borra su registro y lo reintenta en la siguiente ejecución', async () => {
    const fallida = await crearLineaDe({ fechaFin: '2027-03-13', telefono: '+50411112222' })
    const enviada = await crearLineaDe({ fechaFin: '2027-03-13' })
    const conFallo = new EnviadorQueFallaUnaVez('+50411112222')

    const primera = await enviarRecordatorios(baseDeLaApi(), conFallo, hoy)

    expect(primera).toEqual({ enviados: 1, fallidos: 1 })
    expect(await registrados()).toEqual([{ lineaAlquilerId: enviada.id, tipo: 'recordatorio' }])

    const segunda = await enviarRecordatorios(baseDeLaApi(), conFallo, hoy)

    expect(segunda).toEqual({ enviados: 1, fallidos: 0 })
    expect(conFallo.consola.enviados.map(({ telefono }) => telefono)).toEqual([
      '+50499990000',
      '+50411112222',
    ])
    expect(await registrados()).toEqual([
      { lineaAlquilerId: enviada.id, tipo: 'recordatorio' },
      { lineaAlquilerId: fallida.id, tipo: 'recordatorio' },
    ])
  })

  it('anota en el log el fallo con su detalle, sin el teléfono del cliente', async () => {
    const linea = await crearLineaDe({ fechaFin: '2027-03-13', telefono: '+50411112222' })

    await enviarRecordatorios(baseDeLaApi(), new EnviadorQueFallaUnaVez('+50411112222'), hoy)

    expect(console.error).toHaveBeenCalledWith(
      `No se envió el recordatorio de la línea ${linea.id}: Twilio respondió 503.`,
    )
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('50411112222')
  })

  it('ante un error inesperado del enviador, borra el registro y lo propaga', async () => {
    await crearLineaDe({ fechaFin: '2027-03-13', telefono: '+50411112222' })
    const inesperado = new Error('Fallo inesperado')
    const conFallo = new EnviadorQueFallaUnaVez('+50411112222', inesperado)

    await expect(enviarRecordatorios(baseDeLaApi(), conFallo, hoy)).rejects.toBe(inesperado)

    expect(await registrados()).toEqual([])
  })
})
