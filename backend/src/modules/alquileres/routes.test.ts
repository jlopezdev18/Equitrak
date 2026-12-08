import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { eq } from 'drizzle-orm'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearAlquiler,
  crearCliente,
  crearEquipo,
  crearLinea,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { equipos } from '../catalogo/schema.ts'
import { estadosEquipo } from '../seguimiento/schema.ts'
import { alquileres, lineasAlquiler } from './schema.ts'

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

let cookie: string

/** Sesión vigente de un empleado aprobado: reservar no exige ser admin. */
beforeEach(async () => {
  const { id } = await crearPersonal({
    estadoCuenta: 'aprobada',
    rol: 'empleado',
    nombreCompleto: 'Ana López',
  })
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId: id,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  cookie = `equitrak_sesion=${token}`
})

function api() {
  const app = crearAppDePrueba()
  return {
    get: (url: string) => request(app).get(url).set('Cookie', cookie),
    post: (url: string, datos: object) => request(app).post(url).set('Cookie', cookie).send(datos),
  }
}

async function equipoEnEstado(
  estadoFisico: 'disponible' | 'alquilado' | 'en_mantenimiento' | 'fuera_de_servicio',
  datos: Partial<typeof equipos.$inferInsert> = {},
) {
  const equipo = await crearEquipo(datos)
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: equipo.id, estadoFisico, ubicacionDeclarada: 'Bodega' })
  return equipo
}

interface LineaPedida {
  equipoId: number
  fechaInicio?: string
  fechaFin?: string
}

/** Reserva del día 3 al 5 a partir de hoy para cada equipo, salvo otras fechas. */
function reserva(clienteId: number, lineas: LineaPedida[], obra = 'Residencial Los Pinos') {
  return {
    clienteId,
    obra,
    lineas: lineas.map(({ equipoId, fechaInicio = dia(3), fechaFin = dia(5) }) => ({
      equipoId,
      fechaInicio,
      fechaFin,
    })),
  }
}

function lineasDelEquipo(equipoId: number) {
  return baseDePruebas().select().from(lineasAlquiler).where(eq(lineasAlquiler.equipoId, equipoId))
}

const noDisponible = (campo: string) => ({
  error: {
    codigo: 'EQUIPO_NO_DISPONIBLE',
    mensaje: 'Uno de los equipos no está disponible en las fechas elegidas.',
    campos: { [campo]: 'El equipo ya está reservado o entregado en esas fechas.' },
  },
})

describe('rutas de alquileres sin sesión', () => {
  it.each([
    ['get', '/api/alquileres/opciones'],
    ['get', '/api/alquileres/1'],
    ['post', '/api/alquileres'],
  ] as const)('%s %s responde 401', async (metodo, url) => {
    const respuesta = await request(crearAppDePrueba())[metodo](url).send({})

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })
})

describe('POST /api/alquileres', () => {
  it('responde 201 con el alquiler reservado, sus líneas, la tarifa vigente y el total', async () => {
    const cliente = await crearCliente({ nombre: 'Constructora Lempira' })
    const excavadora = await equipoEnEstado('disponible', {
      codigoInterno: 'EXC-001',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500',
    })
    // Un equipo alquilado o en mantenimiento se puede reservar para después.
    const compactadora = await equipoEnEstado('en_mantenimiento', {
      codigoInterno: 'COM-001',
      nombre: 'Rodo compactador',
      tarifaDiaria: '1800.50',
    })

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [
        { equipoId: excavadora.id },
        { equipoId: compactadora.id, fechaInicio: dia(4), fechaFin: dia(4) },
      ]),
    )

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toMatchObject({
      clienteId: cliente.id,
      cliente: 'Constructora Lempira',
      obra: 'Residencial Los Pinos',
      registradoPor: 'Ana López',
      estado: 'reservado',
      total: '15300.50',
      lineas: [
        {
          equipoId: excavadora.id,
          codigoInterno: 'EXC-001',
          equipo: 'Excavadora CAT 320',
          fechaInicio: dia(3),
          fechaFin: dia(5),
          dias: 3,
          tarifaDiaria: '4500.00',
          importe: '13500.00',
          estado: 'reservada',
        },
        {
          equipoId: compactadora.id,
          dias: 1,
          tarifaDiaria: '1800.50',
          importe: '1800.50',
          estado: 'reservada',
        },
      ],
    })
    expect(await lineasDelEquipo(excavadora.id)).toHaveLength(1)
  })

  it('no cambia el estado físico del equipo al reservar', async () => {
    const cliente = await crearCliente()
    const equipo = await equipoEnEstado('disponible')

    await api().post('/api/alquileres', reserva(cliente.id, [{ equipoId: equipo.id }]))

    const [estado] = await baseDePruebas()
      .select()
      .from(estadosEquipo)
      .where(eq(estadosEquipo.equipoId, equipo.id))
    expect(estado.estadoFisico).toBe('disponible')
  })

  it('responde 400 si la fecha de fin es anterior a la de inicio, junto a esa línea', async () => {
    const cliente = await crearCliente()
    const equipo = await equipoEnEstado('disponible')

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [{ equipoId: equipo.id, fechaInicio: dia(5), fechaFin: dia(4) }]),
    )

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toMatchObject({
      codigo: 'VALIDACION',
      campos: { 'lineas.0.fechaFin': 'La fecha de fin no puede ser anterior a la de inicio.' },
    })
  })

  it('responde 400 si la fecha de inicio ya pasó en Tegucigalpa', async () => {
    const cliente = await crearCliente()
    const equipo = await equipoEnEstado('disponible')

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [{ equipoId: equipo.id, fechaInicio: dia(-1), fechaFin: dia(2) }]),
    )

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({
      'lineas.0.fechaInicio': 'La fecha de inicio no puede ser anterior a hoy.',
    })
  })

  it('responde 409 EQUIPO_NO_DISPONIBLE junto a la línea que se solapa, sin crear nada', async () => {
    const cliente = await crearCliente()
    const libre = await equipoEnEstado('disponible')
    const ocupado = await equipoEnEstado('disponible')
    await crearLinea({ equipoId: ocupado.id, fechaInicio: dia(5), fechaFin: dia(8) })
    const alquileresAntes = await baseDePruebas().$count(alquileres)

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [{ equipoId: libre.id }, { equipoId: ocupado.id }]),
    )

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(noDisponible('lineas.1.equipoId'))
    expect(await baseDePruebas().$count(alquileres)).toBe(alquileresAntes)
    expect(await lineasDelEquipo(libre.id)).toEqual([])
  })

  it('responde 409 si dos líneas de la misma reserva usan el mismo equipo en días comunes', async () => {
    const cliente = await crearCliente()
    const equipo = await equipoEnEstado('disponible')

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [
        { equipoId: equipo.id },
        { equipoId: equipo.id, fechaInicio: dia(5), fechaFin: dia(6) },
      ]),
    )

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(noDisponible('lineas.1.equipoId'))
  })

  it('acepta el mismo equipo en dos líneas con días distintos', async () => {
    const cliente = await crearCliente()
    const equipo = await equipoEnEstado('disponible')

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [
        { equipoId: equipo.id },
        { equipoId: equipo.id, fechaInicio: dia(6), fechaFin: dia(7) },
      ]),
    )

    expect(respuesta.status).toBe(201)
  })

  it.each([
    ['cancelada', { estado: 'cancelada' }],
    [
      'devuelta',
      {
        estado: 'devuelta',
        fechaEntrega: dia(3),
        fechaDevolucion: dia(4),
        cargoPorRetraso: '0.00',
        devueltaConDanos: false,
      },
    ],
  ] as const)('una línea %s no bloquea sus fechas', async (_caso, datos) => {
    const cliente = await crearCliente()
    const equipo = await equipoEnEstado('disponible')
    await crearLinea({ ...datos, equipoId: equipo.id, fechaInicio: dia(3), fechaFin: dia(5) })

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [{ equipoId: equipo.id }]),
    )

    expect(respuesta.status).toBe(201)
  })

  it('dos reservas simultáneas del mismo equipo y fechas crean una sola', async () => {
    const [clienteA, clienteB] = await Promise.all([crearCliente(), crearCliente()])
    const equipo = await equipoEnEstado('disponible')

    const respuestas = await Promise.all([
      api().post('/api/alquileres', reserva(clienteA.id, [{ equipoId: equipo.id }])),
      api().post('/api/alquileres', reserva(clienteB.id, [{ equipoId: equipo.id }])),
    ])

    expect(respuestas.map(({ status }) => status).toSorted()).toEqual([201, 409])
    expect(await lineasDelEquipo(equipo.id)).toHaveLength(1)
  })

  it('responde 409 EQUIPO_FUERA_DE_SERVICIO junto a la línea de un equipo dado de baja', async () => {
    const cliente = await crearCliente()
    const disponible = await equipoEnEstado('disponible')
    const deBaja = await equipoEnEstado('fuera_de_servicio')

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [{ equipoId: disponible.id }, { equipoId: deBaja.id }]),
    )

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'EQUIPO_FUERA_DE_SERVICIO',
        mensaje: 'Revise los campos marcados.',
        campos: { 'lineas.1.equipoId': 'El equipo está fuera de servicio.' },
      },
    })
    expect(await lineasDelEquipo(disponible.id)).toEqual([])
  })

  it('responde 400 si un equipo no existe', async () => {
    const cliente = await crearCliente()

    const respuesta = await api().post('/api/alquileres', reserva(cliente.id, [{ equipoId: 999 }]))

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toEqual({
      codigo: 'VALIDACION',
      mensaje: 'Revise los campos marcados.',
      campos: { 'lineas.0.equipoId': 'El equipo elegido no existe.' },
    })
  })

  it('responde 409 CLIENTE_INACTIVO para un cliente inactivo', async () => {
    const cliente = await crearCliente({ activo: false })
    const equipo = await equipoEnEstado('disponible')

    const respuesta = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [{ equipoId: equipo.id }]),
    )

    expect(respuesta.status).toBe(409)
    expect(respuesta.body.error).toEqual({
      codigo: 'CLIENTE_INACTIVO',
      mensaje: 'Revise los campos marcados.',
      campos: { clienteId: 'El cliente está inactivo: no se le pueden crear alquileres.' },
    })
    expect(await lineasDelEquipo(equipo.id)).toEqual([])
  })

  it('responde 400 si el cliente no existe', async () => {
    const equipo = await equipoEnEstado('disponible')

    const respuesta = await api().post('/api/alquileres', reserva(999, [{ equipoId: equipo.id }]))

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({ clienteId: 'El cliente elegido no existe.' })
  })

  it('cambiar después la tarifa del equipo no modifica la de la línea', async () => {
    const cliente = await crearCliente()
    const equipo = await equipoEnEstado('disponible', { tarifaDiaria: '4500' })
    const { body } = await api().post(
      '/api/alquileres',
      reserva(cliente.id, [{ equipoId: equipo.id }]),
    )

    await baseDePruebas()
      .update(equipos)
      .set({ tarifaDiaria: '9000' })
      .where(eq(equipos.id, equipo.id))
    const respuesta = await api().get(`/api/alquileres/${body.id}`)

    expect(respuesta.body.lineas[0]).toMatchObject({ tarifaDiaria: '4500.00', importe: '13500.00' })
  })
})

describe('GET /api/alquileres/:id', () => {
  it('responde 200 con el alquiler y sus líneas en orden', async () => {
    const cliente = await crearCliente({ nombre: 'Constructora Lempira' })
    const personal = await crearPersonal({ nombreCompleto: 'Luis Mejía' })
    const alquiler = await crearAlquiler({
      clienteId: cliente.id,
      registradoPor: personal.id,
      obra: 'Puente Las Américas',
    })
    const equipo = await crearEquipo({ codigoInterno: 'EXC-009', nombre: 'Excavadora' })
    await crearLinea({
      alquilerId: alquiler.id,
      equipoId: equipo.id,
      fechaInicio: '2027-03-01',
      fechaFin: '2027-03-10',
      tarifaDiaria: '1500.00',
    })

    const respuesta = await api().get(`/api/alquileres/${alquiler.id}`)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      id: alquiler.id,
      clienteId: cliente.id,
      cliente: 'Constructora Lempira',
      obra: 'Puente Las Américas',
      registradoPor: 'Luis Mejía',
      creadoEn: alquiler.creadoEn.toISOString(),
      estado: 'reservado',
      vencido: false,
      total: '15000.00',
      factura: null,
      lineas: [
        {
          id: expect.any(Number),
          equipoId: equipo.id,
          codigoInterno: 'EXC-009',
          equipo: 'Excavadora',
          fechaInicio: '2027-03-01',
          fechaFin: '2027-03-10',
          dias: 10,
          tarifaDiaria: '1500.00',
          importe: '15000.00',
          estado: 'reservada',
          diasDeAtraso: 0,
          cargoPorRetraso: null,
        },
      ],
    })
  })

  it('deduce el estado del alquiler de sus líneas', async () => {
    const alquiler = await crearAlquiler()
    await crearLinea({ alquilerId: alquiler.id, estado: 'entregada', fechaEntrega: '2027-03-01' })
    await crearLinea({ alquilerId: alquiler.id })

    const respuesta = await api().get(`/api/alquileres/${alquiler.id}`)

    expect(respuesta.body.estado).toBe('entregado')
  })

  it('marca vencido el alquiler y da los días de atraso de su línea vencida, según hoy en Tegucigalpa', async () => {
    const alquiler = await crearAlquiler()
    const entregada = { estado: 'entregada', fechaEntrega: dia(-10) } as const
    await crearLinea({
      ...entregada,
      alquilerId: alquiler.id,
      fechaInicio: dia(-10),
      fechaFin: dia(-3),
    })
    await crearLinea({
      ...entregada,
      alquilerId: alquiler.id,
      fechaInicio: dia(-10),
      fechaFin: dia(0),
    })

    const respuesta = await api().get(`/api/alquileres/${alquiler.id}`)

    expect(respuesta.body.vencido).toBe(true)
    expect(
      respuesta.body.lineas.map(({ diasDeAtraso }: { diasDeAtraso: number }) => diasDeAtraso),
    ).toEqual([3, 0])
  })

  it.each(['999', 'abc', '0', '2147483648'])('responde 404 para el id %j', async (id) => {
    const respuesta = await api().get(`/api/alquileres/${id}`)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'El alquiler no existe.' },
    })
  })
})

describe('GET /api/alquileres/opciones', () => {
  it('ofrece los clientes activos y los equipos que no están fuera de servicio', async () => {
    const activo = await crearCliente({ nombre: 'Constructora Lempira', documento: '0801-1' })
    await crearCliente({ nombre: 'Cliente inactivo', activo: false })
    const disponible = await equipoEnEstado('disponible', {
      codigoInterno: 'EXC-001',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500',
    })
    const alquilado = await equipoEnEstado('alquilado', { codigoInterno: 'EXC-002' })
    await equipoEnEstado('fuera_de_servicio', { codigoInterno: 'EXC-003' })

    const respuesta = await api().get('/api/alquileres/opciones')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      clientes: [{ id: activo.id, nombre: 'Constructora Lempira', documento: '0801-1' }],
      equipos: [
        {
          id: disponible.id,
          codigoInterno: 'EXC-001',
          nombre: 'Excavadora CAT 320',
          tarifaDiaria: '4500.00',
        },
        expect.objectContaining({ id: alquilado.id, codigoInterno: 'EXC-002' }),
      ],
    })
  })
})
