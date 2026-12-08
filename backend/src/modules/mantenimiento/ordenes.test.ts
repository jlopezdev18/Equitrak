// Consulta de las órdenes de mantenimiento (JOS-54): la lista de abiertas y
// cerradas, el detalle con sus reservas afectadas y las opciones del formulario.
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearAlquiler,
  crearEquipo,
  crearLinea,
  crearOrden,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { dia, equipoEn, iniciarSesion } from './testing.ts'

let cookie: string
let personalId: number

beforeEach(async () => {
  ;({ cookie, personalId } = await iniciarSesion())
})

function get(url: string) {
  return request(crearAppDePrueba()).get(url).set('Cookie', cookie)
}

/** Orden cerrada por Luis Mejía con su coste final. */
async function ordenCerrada(datos: Parameters<typeof crearOrden>[0] = {}) {
  const { id: cerradaPor } = await crearPersonal({ nombreCompleto: 'Luis Mejía' })
  return crearOrden({
    fechaApertura: dia(-10),
    fechaCierre: dia(-8),
    cerradaPor,
    costo: '2500.00',
    abiertaPor: personalId,
    ...datos,
  })
}

describe('rutas de /api/ordenes-mantenimiento sin sesión', () => {
  it.each([
    '/api/ordenes-mantenimiento',
    '/api/ordenes-mantenimiento/opciones',
    '/api/ordenes-mantenimiento/1',
  ])('GET %s responde 401', async (url) => {
    const respuesta = await request(crearAppDePrueba()).get(url)

    expect(respuesta.status).toBe(401)
  })
})

describe('GET /api/ordenes-mantenimiento', () => {
  it('lista las órdenes de la abierta más recientemente a la más antigua, con su equipo y su personal', async () => {
    const excavadora = await equipoEn('en_mantenimiento')
    const compactadora = await crearEquipo({ codigoInterno: 'COM-001', nombre: 'Rodo compactador' })
    const cerrada = await ordenCerrada({
      equipoId: compactadora.id,
      tipo: 'preventiva',
      descripcion: 'Cambio de aceite',
    })
    const abierta = await crearOrden({
      equipoId: excavadora.id,
      fechaApertura: dia(-1),
      abiertaPor: personalId,
    })

    const respuesta = await get('/api/ordenes-mantenimiento')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      datos: [
        {
          id: abierta.id,
          equipoId: excavadora.id,
          codigoInterno: 'EXC-001',
          equipo: 'Excavadora CAT 320',
          tipo: 'correctiva',
          descripcion: 'Cambio de mangueras hidráulicas',
          estado: 'abierta',
          costo: null,
          fechaApertura: dia(-1),
          fechaCierre: null,
          abiertaPor: 'Ana López',
          cerradaPor: null,
        },
        {
          id: cerrada.id,
          equipoId: compactadora.id,
          codigoInterno: 'COM-001',
          equipo: 'Rodo compactador',
          tipo: 'preventiva',
          descripcion: 'Cambio de aceite',
          estado: 'cerrada',
          costo: '2500.00',
          fechaApertura: dia(-10),
          fechaCierre: dia(-8),
          abiertaPor: 'Ana López',
          cerradaPor: 'Luis Mejía',
        },
      ],
      pagina: 1,
      limite: 20,
      total: 2,
    })
  })

  it('filtra las abiertas o las cerradas con ?estado=', async () => {
    const abierta = await crearOrden({ fechaApertura: dia(-1) })
    const cerrada = await ordenCerrada()

    const abiertas = await get('/api/ordenes-mantenimiento?estado=abierta')
    const cerradas = await get('/api/ordenes-mantenimiento?estado=cerrada')

    expect(abiertas.body).toMatchObject({ datos: [{ id: abierta.id }], total: 1 })
    expect(cerradas.body).toMatchObject({ datos: [{ id: cerrada.id }], total: 1 })
  })

  it('filtra las órdenes de un equipo con ?equipo=', async () => {
    const equipo = await crearEquipo()
    const delEquipo = await ordenCerrada({ equipoId: equipo.id })
    await crearOrden({ fechaApertura: dia(-1) })

    const respuesta = await get(`/api/ordenes-mantenimiento?equipo=${equipo.id}`)

    expect(respuesta.body).toMatchObject({ datos: [{ id: delEquipo.id }], total: 1 })
  })

  it('pagina con ?pagina=&limite=', async () => {
    const equipo = await crearEquipo()
    for (const dias of [-30, -20, -10]) {
      await ordenCerrada({
        equipoId: equipo.id,
        fechaApertura: dia(dias),
        fechaCierre: dia(dias + 1),
      })
    }

    const respuesta = await get('/api/ordenes-mantenimiento?pagina=2&limite=2')

    expect(respuesta.body).toMatchObject({
      datos: [{ fechaApertura: dia(-30) }],
      pagina: 2,
      limite: 2,
      total: 3,
    })
  })

  it.each(['estado=pendiente', 'equipo=abc', 'pagina=0', 'limite=101'])(
    'responde 400 VALIDACION con ?%s',
    async (consulta) => {
      const respuesta = await get(`/api/ordenes-mantenimiento?${consulta}`)

      expect(respuesta.status).toBe(400)
      expect(respuesta.body.error.codigo).toBe('VALIDACION')
    },
  )
})

describe('GET /api/ordenes-mantenimiento/:id', () => {
  it('muestra la orden abierta con las reservas próximas de su equipo', async () => {
    const equipo = await equipoEn('en_mantenimiento')
    const alquiler = await crearAlquiler({ obra: 'Residencial Los Pinos' })
    await crearLinea({
      alquilerId: alquiler.id,
      equipoId: equipo.id,
      fechaInicio: dia(3),
      fechaFin: dia(4),
    })
    const orden = await crearOrden({ equipoId: equipo.id, fechaApertura: dia(-1) })

    const respuesta = await get(`/api/ordenes-mantenimiento/${orden.id}`)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id: orden.id,
      estado: 'abierta',
      reservasAfectadas: [
        {
          alquilerId: alquiler.id,
          obra: 'Residencial Los Pinos',
          fechaInicio: dia(3),
          fechaFin: dia(4),
        },
      ],
    })
  })

  it('una orden cerrada no avisa de reservas', async () => {
    const equipo = await crearEquipo()
    await crearLinea({ equipoId: equipo.id, fechaInicio: dia(3), fechaFin: dia(4) })
    const orden = await ordenCerrada({ equipoId: equipo.id })

    const respuesta = await get(`/api/ordenes-mantenimiento/${orden.id}`)

    expect(respuesta.body).toMatchObject({ estado: 'cerrada', reservasAfectadas: [] })
  })

  it.each(['999', 'abc', '0'])('responde 404 para la orden %j', async (id) => {
    const respuesta = await get(`/api/ordenes-mantenimiento/${id}`)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'La orden de mantenimiento no existe.' },
    })
  })
})

describe('GET /api/ordenes-mantenimiento/opciones', () => {
  it('ofrece los equipos disponibles y los que están en mantenimiento sin orden abierta', async () => {
    const disponible = await equipoEn('disponible', {
      codigoInterno: 'EXC-002',
      nombre: 'Excavadora 2',
    })
    const danado = await equipoEn('en_mantenimiento', {
      codigoInterno: 'COM-001',
      nombre: 'Rodo compactador',
    })
    const conOrden = await equipoEn('en_mantenimiento', { codigoInterno: 'GRU-001' })
    await crearOrden({ equipoId: conOrden.id, fechaApertura: dia(-1) })
    await equipoEn('alquilado', { codigoInterno: 'MIX-001' })
    await equipoEn('fuera_de_servicio', { codigoInterno: 'PLA-001' })

    const respuesta = await get('/api/ordenes-mantenimiento/opciones')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      equipos: [
        {
          id: danado.id,
          codigoInterno: 'COM-001',
          nombre: 'Rodo compactador',
          estadoFisico: 'en_mantenimiento',
        },
        {
          id: disponible.id,
          codigoInterno: 'EXC-002',
          nombre: 'Excavadora 2',
          estadoFisico: 'disponible',
        },
      ],
    })
  })
})
