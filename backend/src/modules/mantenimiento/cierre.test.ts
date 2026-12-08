// Cierre de una orden de mantenimiento (JOS-54): la orden queda cerrada con su
// coste final y su equipo vuelve a disponible, en una sola transacción.
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearOrden } from '../../test/datos-de-prueba.ts'
import {
  dia,
  equipoEn,
  estadoDelEquipo,
  forzarFalloDelHistorial,
  historialDelEquipo,
  iniciarSesion,
  ordenesDelEquipo,
  quitarFalloDelHistorial,
  type EstadoFisico,
} from './testing.ts'

let cookie: string
let personalId: number

beforeEach(async () => {
  ;({ cookie, personalId } = await iniciarSesion())
})

function api() {
  const app = crearAppDePrueba()
  return {
    get: (url: string) => request(app).get(url).set('Cookie', cookie),
    abrir: (datos: object) =>
      request(app).post('/api/ordenes-mantenimiento').set('Cookie', cookie).send(datos),
    cerrar: (id: number | string, datos: object = { costo: '2500' }) =>
      request(app)
        .post(`/api/ordenes-mantenimiento/${id}/cierre`)
        .set('Cookie', cookie)
        .send(datos),
  }
}

/** Orden abierta hace dos días sobre un equipo en ese estado, en la bodega. */
async function ordenAbierta(estadoDelEquipo: EstadoFisico = 'en_mantenimiento') {
  const equipo = await equipoEn(estadoDelEquipo)
  const orden = await crearOrden({ equipoId: equipo.id, fechaApertura: dia(-2) })
  return { equipo, orden }
}

describe('POST /api/ordenes-mantenimiento/:id/cierre sin sesión', () => {
  it('responde 401', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/ordenes-mantenimiento/1/cierre')
      .send({ costo: '0' })

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })
})

describe('POST /api/ordenes-mantenimiento/:id/cierre', () => {
  it('responde 200 con la orden cerrada hoy, su coste final y quien la cerró', async () => {
    const { equipo, orden } = await ordenAbierta()

    const respuesta = await api().cerrar(orden.id, { costo: '1,250.5' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id: orden.id,
      equipoId: equipo.id,
      estado: 'cerrada',
      costo: '1250.50',
      fechaApertura: dia(-2),
      fechaCierre: dia(0),
      cerradaPor: 'Ana López',
      reservasAfectadas: [],
    })
    expect(await ordenesDelEquipo(equipo.id)).toMatchObject([
      { id: orden.id, costo: '1250.50', fechaCierre: dia(0), cerradaPor: personalId },
    ])
  })

  it('devuelve el equipo a disponible donde estaba y lo anota en su historial', async () => {
    const { equipo, orden } = await ordenAbierta()

    await api().cerrar(orden.id)

    expect(await estadoDelEquipo(equipo.id)).toEqual({
      estadoFisico: 'disponible',
      ubicacionDeclarada: 'Bodega',
    })
    expect(await historialDelEquipo(equipo.id)).toMatchObject([
      {
        estadoAnterior: 'en_mantenimiento',
        estadoNuevo: 'disponible',
        ubicacion: 'Bodega',
        nota: `Cierre de la orden de mantenimiento n.º ${orden.id}.`,
        personalId,
      },
    ])
    const { body } = await api().get(`/api/equipos/${equipo.id}`)
    expect(body).toMatchObject({ estadoFisico: 'disponible', estadoMostrado: 'disponible' })
  })

  it('abrir y cerrar una orden deja los dos cambios en el historial del equipo', async () => {
    const equipo = await equipoEn('disponible')
    const { body: orden } = await api().abrir({
      equipoId: equipo.id,
      tipo: 'preventiva',
      descripcion: 'Cambio de aceite',
    })

    const respuesta = await api().cerrar(orden.id, { costo: '0' })

    expect(respuesta.body).toMatchObject({ estado: 'cerrada', costo: '0.00' })
    const { body } = await api().get(`/api/equipos/${equipo.id}/historial`)
    expect(body.datos).toMatchObject([
      { estadoAnterior: 'en_mantenimiento', estadoNuevo: 'disponible', personal: 'Ana López' },
      { estadoAnterior: 'disponible', estadoNuevo: 'en_mantenimiento', personal: 'Ana López' },
    ])
  })

  it('cierra la orden de un equipo dado de baja mientras tanto sin reactivarlo', async () => {
    const { equipo, orden } = await ordenAbierta('fuera_de_servicio')

    const respuesta = await api().cerrar(orden.id)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({ estado: 'cerrada' })
    expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: 'fuera_de_servicio' })
    expect(await historialDelEquipo(equipo.id)).toEqual([])
  })

  it('responde 409 ORDEN_CERRADA si la orden ya está cerrada, sin cambiar nada', async () => {
    const equipo = await equipoEn('disponible')
    const orden = await crearOrden({
      equipoId: equipo.id,
      fechaApertura: dia(-5),
      fechaCierre: dia(-1),
      cerradaPor: personalId,
      costo: '800.00',
    })

    const respuesta = await api().cerrar(orden.id, { costo: '100' })

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: { codigo: 'ORDEN_CERRADA', mensaje: 'La orden ya está cerrada.' },
    })
    expect(await ordenesDelEquipo(equipo.id)).toMatchObject([
      { costo: '800.00', fechaCierre: dia(-1) },
    ])
    expect(await historialDelEquipo(equipo.id)).toEqual([])
  })

  it.each([
    [{}, 'Por favor, ingrese el coste final.'],
    [{ costo: '' }, 'Por favor, ingrese el coste final.'],
    [
      { costo: '-1' },
      'Ingrese el coste en lempiras, de 0 en adelante y con hasta 2 decimales (ej. 2500.00).',
    ],
  ])('responde 400 VALIDACION con el coste %j, sin cerrar la orden', async (datos, mensaje) => {
    const { equipo, orden } = await ordenAbierta()

    const respuesta = await api().cerrar(orden.id, datos)

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: { costo: mensaje },
      },
    })
    expect(await ordenesDelEquipo(equipo.id)).toMatchObject([{ fechaCierre: null }])
  })

  it.each(['999', 'abc', '0', '2147483648'])('responde 404 para la orden %j', async (id) => {
    const respuesta = await api().cerrar(id)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'La orden de mantenimiento no existe.' },
    })
  })

  it('dos cierres simultáneos de la misma orden registran uno solo', async () => {
    const { equipo, orden } = await ordenAbierta()

    const respuestas = await Promise.all([api().cerrar(orden.id), api().cerrar(orden.id)])

    expect(respuestas.map(({ status }) => status).toSorted()).toEqual([200, 409])
    expect(await historialDelEquipo(equipo.id)).toHaveLength(1)
  })

  describe('si falla el cambio de estado del equipo', () => {
    beforeEach(async () => {
      await forzarFalloDelHistorial()
      vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(async () => {
      await quitarFalloDelHistorial()
      vi.restoreAllMocks()
    })

    it('responde 500 y la orden sigue abierta', async () => {
      const { equipo, orden } = await ordenAbierta()

      const respuesta = await api().cerrar(orden.id)

      expect(respuesta.status).toBe(500)
      expect(await ordenesDelEquipo(equipo.id)).toMatchObject([
        { fechaCierre: null, cerradaPor: null, costo: null },
      ])
      expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: 'en_mantenimiento' })
    })
  })
})
