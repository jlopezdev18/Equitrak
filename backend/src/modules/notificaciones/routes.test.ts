import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearAlquiler, crearLinea } from '../../test/datos-de-prueba.ts'
import { EnviadorMensajesConsola } from './enviador-mensajes-consola.ts'

/** Clave de las tareas inventada para las pruebas. */
const clave = 'k'.repeat(40)
const URL = '/api/tareas/recordatorios'

const noAutenticado = {
  error: { codigo: 'NO_AUTENTICADO', mensaje: 'La clave de la tarea no es válida.' },
}

let enviador: EnviadorMensajesConsola

beforeEach(() => {
  enviador = new EnviadorMensajesConsola(() => {})
})

afterEach(() => {
  vi.useRealTimers()
})

function app(claveTareas: string | undefined = clave) {
  return crearAppDePrueba({ claveTareas, enviadorMensajes: enviador })
}

/** Ejecuta la tarea con esa cabecera Authorization; con null, sin la cabecera. */
function ejecutar(autorizacion: string | null = `Bearer ${clave}`) {
  const solicitud = request(app()).post(URL)
  return autorizacion === null ? solicitud : solicitud.set('Authorization', autorizacion)
}

/** Fija el reloj en ese instante; solo `Date`, para no detener las conexiones. */
function relojEn(instante: string) {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(instante) })
}

/** Línea entregada de su propio alquiler que termina `fechaFin`. */
async function lineaEntregada(fechaFin: string) {
  const alquiler = await crearAlquiler()
  return crearLinea({
    alquilerId: alquiler.id,
    estado: 'entregada',
    fechaInicio: '2027-02-01',
    fechaEntrega: '2027-02-01',
    fechaFin,
  })
}

describe('POST /api/tareas/recordatorios', () => {
  it.each([
    ['sin la cabecera Authorization', null],
    ['con una clave incorrecta de la misma longitud', `Bearer ${'x'.repeat(40)}`],
    ['con una clave incorrecta de otra longitud', 'Bearer otra-clave'],
    ['con la clave sin el esquema Bearer', clave],
    ['con otro esquema', `Basic ${clave}`],
    ['con el esquema y sin clave', 'Bearer '],
  ])('responde 401 %s y no envía nada', async (_caso, autorizacion) => {
    await lineaEntregada('2027-03-13')

    const respuesta = await ejecutar(autorizacion)

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual(noAutenticado)
    expect(enviador.enviados).toEqual([])
  })

  it('responde 401 a cualquier clave si TAREAS_CLAVE no está configurada', async () => {
    const respuesta = await request(app(undefined))
      .post(URL)
      .set('Authorization', 'Bearer undefined')

    expect(respuesta.status).toBe(401)
    expect(respuesta.body).toEqual(noAutenticado)
  })

  it('con la clave, responde 200 con el número de mensajes enviados', async () => {
    relojEn('2027-03-12T18:00:00Z')
    await lineaEntregada('2027-03-13')
    await lineaEntregada('2027-03-10')

    const respuesta = await ejecutar()

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({ enviados: 2, fallidos: 0 })
    expect(enviador.enviados.map(({ mensaje }) => mensaje.tipo)).toEqual([
      'recordatorio',
      'aviso_vencimiento',
    ])
  })

  it('una segunda ejecución no envía otra vez los mismos mensajes', async () => {
    relojEn('2027-03-12T18:00:00Z')
    await lineaEntregada('2027-03-13')

    await ejecutar()
    const segunda = await ejecutar()

    expect(segunda.status).toBe(200)
    expect(segunda.body).toEqual({ enviados: 0, fallidos: 0 })
    expect(enviador.enviados).toHaveLength(1)
  })

  it('calcula «mañana» y «vencida» con la fecha de Tegucigalpa, no la de UTC', async () => {
    // Las 23:30 del 12 de marzo en Tegucigalpa: en UTC ya es 13 de marzo.
    relojEn('2027-03-13T05:30:00Z')
    const manana = await lineaEntregada('2027-03-13')
    await lineaEntregada('2027-03-12')

    const respuesta = await ejecutar()

    expect(respuesta.body).toEqual({ enviados: 1, fallidos: 0 })
    expect(enviador.enviados).toEqual([
      expect.objectContaining({
        mensaje: expect.objectContaining({ tipo: 'recordatorio', fechaFin: manana.fechaFin }),
      }),
    ])
  })
})
