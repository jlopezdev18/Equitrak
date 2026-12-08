// Apertura de una orden de mantenimiento (JOS-54): la orden queda abierta y su
// equipo, en mantenimiento, en una sola transacción.
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearAlquiler, crearLinea, crearOrden } from '../../test/datos-de-prueba.ts'
import { cambiarEstado } from '../seguimiento/index.ts'
import {
  dia,
  equipoEn,
  estadoDelEquipo,
  forzarFalloDelHistorial,
  historialDelEquipo,
  iniciarSesion,
  ordenesDelEquipo,
  quitarFalloDelHistorial,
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
  }
}

/** Orden correctiva para el equipo, como la envía el formulario. */
function datosDeOrden(equipoId: number | string) {
  return { equipoId, tipo: 'correctiva', descripcion: 'Cambio de mangueras hidráulicas' }
}

describe('POST /api/ordenes-mantenimiento sin sesión', () => {
  it('responde 401', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/ordenes-mantenimiento')
      .send(datosDeOrden(1))

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })
})

describe('POST /api/ordenes-mantenimiento', () => {
  it('responde 201 con la orden abierta hoy a nombre de quien la abrió', async () => {
    const equipo = await equipoEn('disponible')

    const respuesta = await api().abrir(datosDeOrden(String(equipo.id)))

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      equipoId: equipo.id,
      codigoInterno: 'EXC-001',
      equipo: 'Excavadora CAT 320',
      tipo: 'correctiva',
      descripcion: 'Cambio de mangueras hidráulicas',
      estado: 'abierta',
      costo: null,
      fechaApertura: dia(0),
      fechaCierre: null,
      abiertaPor: 'Ana López',
      cerradaPor: null,
      reservasAfectadas: [],
    })
    expect(await ordenesDelEquipo(equipo.id)).toMatchObject([
      {
        id: respuesta.body.id,
        tipo: 'correctiva',
        fechaApertura: dia(0),
        fechaCierre: null,
        abiertaPor: personalId,
      },
    ])
  })

  it('deja el equipo en mantenimiento donde estaba y lo anota en su historial', async () => {
    const equipo = await equipoEn('disponible')

    const { body: orden } = await api().abrir(datosDeOrden(equipo.id))

    expect(await estadoDelEquipo(equipo.id)).toEqual({
      estadoFisico: 'en_mantenimiento',
      ubicacionDeclarada: 'Bodega',
    })
    expect(await historialDelEquipo(equipo.id)).toMatchObject([
      {
        estadoAnterior: 'disponible',
        estadoNuevo: 'en_mantenimiento',
        ubicacion: 'Bodega',
        nota: `Apertura de la orden de mantenimiento n.º ${orden.id}.`,
        personalId,
      },
    ])
    const { body } = await api().get(`/api/equipos/${equipo.id}`)
    expect(body).toMatchObject({
      estadoFisico: 'en_mantenimiento',
      estadoMostrado: 'en_mantenimiento',
    })
  })

  it('abre la orden aunque el equipo tenga reservas próximas, y avisa con cada una y sus fechas', async () => {
    const equipo = await equipoEn('disponible')
    const pinos = await crearAlquiler({ obra: 'Residencial Los Pinos' })
    const puente = await crearAlquiler({ obra: 'Puente Choluteca' })
    await crearLinea({
      alquilerId: puente.id,
      equipoId: equipo.id,
      fechaInicio: dia(10),
      fechaFin: dia(12),
    })
    await crearLinea({
      alquilerId: pinos.id,
      equipoId: equipo.id,
      fechaInicio: dia(2),
      fechaFin: dia(5),
    })
    // Ya terminó: no se ve afectada.
    await crearLinea({ equipoId: equipo.id, fechaInicio: dia(-5), fechaFin: dia(-1) })

    const respuesta = await api().abrir(datosDeOrden(equipo.id))

    expect(respuesta.status).toBe(201)
    expect(respuesta.body.reservasAfectadas).toEqual([
      {
        alquilerId: pinos.id,
        obra: 'Residencial Los Pinos',
        fechaInicio: dia(2),
        fechaFin: dia(5),
      },
      { alquilerId: puente.id, obra: 'Puente Choluteca', fechaInicio: dia(10), fechaFin: dia(12) },
    ])
    expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: 'en_mantenimiento' })
  })

  it('abre la orden de un equipo devuelto con daños, ya en mantenimiento, sin cambiar su estado', async () => {
    const equipo = await equipoEn('disponible')
    await cambiarEstado(baseDePruebas(), {
      equipoId: equipo.id,
      estadoNuevo: 'en_mantenimiento',
      ubicacion: 'Taller',
      nota: 'Devuelto con daños.',
      personalId,
    })

    const respuesta = await api().abrir(datosDeOrden(equipo.id))

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toMatchObject({ estado: 'abierta', equipoId: equipo.id })
    expect(await estadoDelEquipo(equipo.id)).toEqual({
      estadoFisico: 'en_mantenimiento',
      ubicacionDeclarada: 'Taller',
    })
    expect(await historialDelEquipo(equipo.id)).toMatchObject([{ nota: 'Devuelto con daños.' }])
  })

  it.each([
    ['alquilado', 'El equipo está alquilado: registre antes su devolución.'],
    ['fuera_de_servicio', 'El equipo está fuera de servicio: reactívelo antes de abrir una orden.'],
  ] as const)(
    'responde 409 EQUIPO_NO_DISPONIBLE si el equipo está %s, sin abrir la orden',
    async (estado, mensaje) => {
      const equipo = await equipoEn(estado)

      const respuesta = await api().abrir(datosDeOrden(equipo.id))

      expect(respuesta.status).toBe(409)
      expect(respuesta.body).toEqual({
        error: {
          codigo: 'EQUIPO_NO_DISPONIBLE',
          mensaje: 'El equipo no puede recibir una orden de mantenimiento.',
          campos: { equipoId: mensaje },
        },
      })
      expect(await ordenesDelEquipo(equipo.id)).toEqual([])
      expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: estado })
      expect(await historialDelEquipo(equipo.id)).toEqual([])
    },
  )

  it('responde 409 ORDEN_ABIERTA si el equipo ya tiene una orden abierta', async () => {
    const equipo = await equipoEn('en_mantenimiento')
    await crearOrden({ equipoId: equipo.id, fechaApertura: dia(-1) })

    const respuesta = await api().abrir(datosDeOrden(equipo.id))

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'ORDEN_ABIERTA',
        mensaje: 'El equipo ya tiene una orden de mantenimiento abierta.',
        campos: { equipoId: 'Cierre la orden abierta de este equipo antes de abrir otra.' },
      },
    })
    expect(await ordenesDelEquipo(equipo.id)).toHaveLength(1)
  })

  it('dos aperturas simultáneas sobre el mismo equipo abren una sola orden', async () => {
    const equipo = await equipoEn('disponible')

    const respuestas = await Promise.all([
      api().abrir(datosDeOrden(equipo.id)),
      api().abrir(datosDeOrden(equipo.id)),
    ])

    expect(respuestas.map(({ status }) => status).toSorted()).toEqual([201, 409])
    expect(respuestas.find(({ status }) => status === 409)?.body.error.codigo).toBe('ORDEN_ABIERTA')
    expect(await ordenesDelEquipo(equipo.id)).toHaveLength(1)
    expect(await historialDelEquipo(equipo.id)).toHaveLength(1)
  })

  it('responde 400 VALIDACION con el error de cada campo', async () => {
    const respuesta = await api().abrir({ equipoId: '', tipo: 'programada', descripcion: ' ' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: {
          equipoId: 'Por favor, elija el equipo.',
          tipo: 'Por favor, elija el tipo de mantenimiento.',
          descripcion: 'Por favor, describa el trabajo.',
        },
      },
    })
  })

  it('responde 400 VALIDACION si el equipo no existe', async () => {
    const respuesta = await api().abrir(datosDeOrden(999))

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: { equipoId: 'El equipo elegido no existe.' },
      },
    })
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

    it('responde 500 y no queda ninguna orden abierta', async () => {
      const equipo = await equipoEn('disponible')

      const respuesta = await api().abrir(datosDeOrden(equipo.id))

      expect(respuesta.status).toBe(500)
      expect(await ordenesDelEquipo(equipo.id)).toEqual([])
      expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: 'disponible' })
    })
  })
})
