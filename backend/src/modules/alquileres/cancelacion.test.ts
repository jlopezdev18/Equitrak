import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { eq, sql } from 'drizzle-orm'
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
import { alquileres, lineasAlquiler } from './schema.ts'

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

let cookie: string
let personalId: number

/** Sesión vigente de un empleado aprobado: cancelar una reserva no exige ser admin. */
beforeEach(async () => {
  const { id } = await crearPersonal({ estadoCuenta: 'aprobada', rol: 'empleado' })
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
  personalId = id
})

function cancelar(id: number | string) {
  return request(crearAppDePrueba())
    .post(`/api/alquileres/${id}/cancelacion`)
    .set('Cookie', cookie)
    .send({})
}

/** Alquiler con dos líneas reservadas, del día 3 al 5 y del 4 al 6 a partir de hoy. */
async function reservaConDosLineas() {
  const alquiler = await crearAlquiler()
  const [primera, segunda] = [
    await crearLinea({ alquilerId: alquiler.id, fechaInicio: dia(3), fechaFin: dia(5) }),
    await crearLinea({ alquilerId: alquiler.id, fechaInicio: dia(4), fechaFin: dia(6) }),
  ]
  return { alquiler, lineas: [primera, segunda] }
}

async function filaDelAlquiler(id: number) {
  const [fila] = await baseDePruebas().select().from(alquileres).where(eq(alquileres.id, id))
  return fila
}

async function estadosDeLasLineas(alquilerId: number) {
  const filas = await baseDePruebas()
    .select({ estado: lineasAlquiler.estado })
    .from(lineasAlquiler)
    .where(eq(lineasAlquiler.alquilerId, alquilerId))
    .orderBy(lineasAlquiler.id)
  return filas.map(({ estado }) => estado)
}

/**
 * Espera a que alguna consulta de la base esté bloqueada esperando un candado,
 * para comprobar qué hace la cancelación cuando otra transacción tiene la línea.
 */
async function esperarConsultaBloqueada() {
  for (let intento = 0; intento < 100; intento++) {
    const { rows } = await baseDePruebas().execute<{ bloqueadas: number }>(
      sql`select count(*)::int as bloqueadas from pg_stat_activity
        where datname = current_database() and wait_event_type = 'Lock'`,
    )
    if (rows[0].bloqueadas > 0) return
    await new Promise((resolver) => setTimeout(resolver, 20))
  }
  throw new Error('Ninguna consulta llegó a esperar el candado.')
}

const conEntregas = {
  error: {
    codigo: 'ALQUILER_CON_ENTREGAS',
    mensaje: 'No se puede cancelar: alguna línea del alquiler ya se entregó.',
  },
}

const yaCancelado = {
  error: { codigo: 'ALQUILER_CANCELADO', mensaje: 'El alquiler ya está cancelado.' },
}

describe('POST /api/alquileres/:id/cancelacion', () => {
  it('responde 401 sin sesión', async () => {
    const respuesta = await request(crearAppDePrueba()).post('/api/alquileres/1/cancelacion')

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })

  it('responde 200 con el alquiler cancelado y todas sus líneas canceladas', async () => {
    const { alquiler } = await reservaConDosLineas()

    const respuesta = await cancelar(alquiler.id)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id: alquiler.id,
      estado: 'cancelado',
      lineas: [{ estado: 'cancelada' }, { estado: 'cancelada' }],
    })
    expect(await estadosDeLasLineas(alquiler.id)).toEqual(['cancelada', 'cancelada'])
  })

  it('guarda cuándo se canceló y quién lo hizo: el miembro del personal de la sesión', async () => {
    const { alquiler } = await reservaConDosLineas()
    const antes = new Date()

    await cancelar(alquiler.id)

    const fila = await filaDelAlquiler(alquiler.id)
    expect(fila.canceladoPor).toBe(personalId)
    expect(fila.canceladoEn?.getTime()).toBeGreaterThanOrEqual(antes.getTime() - 1000)
  })

  it('libera las fechas: después se puede reservar el mismo equipo en días que se solapan', async () => {
    const cliente = await crearCliente()
    const equipo = await crearEquipo()
    const alquiler = await crearAlquiler()
    await crearLinea({
      alquilerId: alquiler.id,
      equipoId: equipo.id,
      fechaInicio: dia(3),
      fechaFin: dia(5),
    })
    const reservar = () =>
      request(crearAppDePrueba())
        .post('/api/alquileres')
        .set('Cookie', cookie)
        .send({
          clienteId: cliente.id,
          obra: 'Puente Las Américas',
          lineas: [{ equipoId: equipo.id, fechaInicio: dia(4), fechaFin: dia(6) }],
        })
    expect((await reservar()).status).toBe(409)

    await cancelar(alquiler.id)

    expect((await reservar()).status).toBe(201)
  })

  it.each([
    ['entregada', { estado: 'entregada', fechaEntrega: dia(0) }],
    [
      'devuelta',
      {
        estado: 'devuelta',
        fechaEntrega: dia(0),
        fechaDevolucion: dia(0),
        cargoPorRetraso: '0.00',
        devueltaConDanos: false,
      },
    ],
  ] as const)('responde 409 si una línea está %s, sin cambiar nada', async (_caso, datos) => {
    const alquiler = await crearAlquiler()
    await crearLinea({ alquilerId: alquiler.id, fechaInicio: dia(3), fechaFin: dia(5) })
    await crearLinea({ ...datos, alquilerId: alquiler.id, fechaInicio: dia(0), fechaFin: dia(2) })

    const respuesta = await cancelar(alquiler.id)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(conEntregas)
    expect(await estadosDeLasLineas(alquiler.id)).toEqual(['reservada', datos.estado])
    expect((await filaDelAlquiler(alquiler.id)).canceladoEn).toBeNull()
  })

  it('responde 409 si el alquiler ya está cancelado, sin cambiar quién lo canceló', async () => {
    const otro = await crearPersonal()
    const canceladoEn = new Date('2026-12-01T15:00:00Z')
    const alquiler = await crearAlquiler({ canceladoEn, canceladoPor: otro.id })
    await crearLinea({ alquilerId: alquiler.id, estado: 'cancelada' })

    const respuesta = await cancelar(alquiler.id)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(yaCancelado)
    expect(await filaDelAlquiler(alquiler.id)).toMatchObject({ canceladoEn, canceladoPor: otro.id })
  })

  it.each(['999', 'abc', '0', '2147483648'])('responde 404 para el id %j', async (id) => {
    const respuesta = await cancelar(id)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'El alquiler no existe.' },
    })
  })

  it('dos cancelaciones simultáneas del mismo alquiler: una cancela y la otra responde 409', async () => {
    const { alquiler } = await reservaConDosLineas()

    const respuestas = await Promise.all([cancelar(alquiler.id), cancelar(alquiler.id)])

    expect(respuestas.map(({ status }) => status).toSorted()).toEqual([200, 409])
    expect(respuestas.find(({ status }) => status === 409)?.body).toEqual(yaCancelado)
  })

  it('espera a la entrega que tiene bloqueada una línea y entonces responde 409', async () => {
    const { alquiler, lineas } = await reservaConDosLineas()

    const { pendiente } = await baseDePruebas().transaction(async (tx) => {
      // Una entrega en curso: la línea queda bloqueada hasta que termina la transacción.
      await tx
        .update(lineasAlquiler)
        .set({ estado: 'entregada', fechaEntrega: dia(3) })
        .where(eq(lineasAlquiler.id, lineas[0].id))
      // `then` envía la petición; el objeto evita que la transacción espere su respuesta.
      const enviada = cancelar(alquiler.id).then((resultado) => resultado)
      await esperarConsultaBloqueada()
      return { pendiente: enviada }
    })
    const respuesta = await pendiente

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(conEntregas)
    expect(await estadosDeLasLineas(alquiler.id)).toEqual(['entregada', 'reservada'])
    expect((await filaDelAlquiler(alquiler.id)).canceladoEn).toBeNull()
  })
})
