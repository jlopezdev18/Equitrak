// Entrega de una línea de alquiler (JOS-51, ADR 0013): la línea pasa a entregada
// y su equipo, a alquilado en la obra, en una sola transacción.
import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { asc, eq, sql } from 'drizzle-orm'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearAlquiler,
  crearEquipo,
  crearLinea,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { sesiones } from '../auth/schema.ts'
import { generarToken, hashDelToken } from '../auth/sesiones.ts'
import { estadosEquipo, historialEstado } from '../seguimiento/schema.ts'
import { lineasAlquiler } from './schema.ts'

type EstadoFisico = (typeof estadosEquipo.$inferInsert)['estadoFisico']

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

let cookie: string
let personalId: number

/** Sesión vigente de un empleado aprobado: entregar no exige ser admin. */
beforeEach(async () => {
  const miembro = await crearPersonal({
    estadoCuenta: 'aprobada',
    rol: 'empleado',
    nombreCompleto: 'Ana López',
  })
  personalId = miembro.id
  const token = generarToken()
  await baseDePruebas()
    .insert(sesiones)
    .values({
      id: hashDelToken(token),
      personalId,
      expiraEn: new Date(Date.now() + 60_000),
      recordarme: false,
    })
  cookie = `equitrak_sesion=${token}`
})

function api() {
  const app = crearAppDePrueba()
  return {
    get: (url: string) => request(app).get(url).set('Cookie', cookie),
    entregar: (alquilerId: number | string, lineaId: number | string) =>
      request(app)
        .post(`/api/alquileres/${alquilerId}/lineas/${lineaId}/entrega`)
        .set('Cookie', cookie),
  }
}

/** Equipo con su estado físico actual en la bodega, como lo deja seguimiento. */
async function equipoEn(estadoFisico: EstadoFisico = 'disponible') {
  const equipo = await crearEquipo({ codigoInterno: 'EXC-001', nombre: 'Excavadora CAT 320' })
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: equipo.id, estadoFisico, ubicacionDeclarada: 'Bodega' })
  return equipo
}

/** Alquiler para la obra Residencial Los Pinos con una línea reservada que empieza hoy. */
async function lineaReservada(
  datos: Partial<typeof lineasAlquiler.$inferInsert> = {},
  estadoDelEquipo: EstadoFisico = 'disponible',
) {
  const alquiler = await crearAlquiler({ obra: 'Residencial Los Pinos' })
  const equipo = await equipoEn(estadoDelEquipo)
  const linea = await crearLinea({
    alquilerId: alquiler.id,
    equipoId: equipo.id,
    fechaInicio: dia(0),
    fechaFin: dia(3),
    ...datos,
  })
  return { alquiler, equipo, linea }
}

async function lineaGuardada(id: number) {
  const [linea] = await baseDePruebas()
    .select()
    .from(lineasAlquiler)
    .where(eq(lineasAlquiler.id, id))
  return linea
}

async function estadoDelEquipo(equipoId: number) {
  const [estado] = await baseDePruebas()
    .select({
      estadoFisico: estadosEquipo.estadoFisico,
      ubicacionDeclarada: estadosEquipo.ubicacionDeclarada,
    })
    .from(estadosEquipo)
    .where(eq(estadosEquipo.equipoId, equipoId))
  return estado
}

function historialDelEquipo(equipoId: number) {
  return baseDePruebas()
    .select()
    .from(historialEstado)
    .where(eq(historialEstado.equipoId, equipoId))
    .orderBy(asc(historialEstado.id))
}

describe('POST /api/alquileres/:id/lineas/:linea/entrega sin sesión', () => {
  it('responde 401', async () => {
    const respuesta = await request(crearAppDePrueba()).post('/api/alquileres/1/lineas/1/entrega')

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })
})

describe('POST /api/alquileres/:id/lineas/:linea/entrega', () => {
  it('responde 200 con la línea entregada y el alquiler entregado', async () => {
    const { alquiler, linea } = await lineaReservada()

    const respuesta = await api().entregar(alquiler.id, linea.id)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id: alquiler.id,
      estado: 'entregado',
      lineas: [{ id: linea.id, estado: 'entregada' }],
    })
    expect(await lineaGuardada(linea.id)).toMatchObject({
      estado: 'entregada',
      fechaEntrega: hoyEnTegucigalpa(),
    })
  })

  it('deja el equipo alquilado en la obra del alquiler', async () => {
    const { alquiler, equipo, linea } = await lineaReservada()

    await api().entregar(alquiler.id, linea.id)

    expect(await estadoDelEquipo(equipo.id)).toEqual({
      estadoFisico: 'alquilado',
      ubicacionDeclarada: 'Residencial Los Pinos',
    })
    const { body } = await api().get(`/api/equipos/${equipo.id}`)
    expect(body).toMatchObject({
      estadoFisico: 'alquilado',
      ubicacionDeclarada: 'Residencial Los Pinos',
    })
  })

  it('anota el cambio en el historial del equipo a nombre de quien entregó', async () => {
    const { alquiler, equipo, linea } = await lineaReservada()

    await api().entregar(alquiler.id, linea.id)

    expect(await historialDelEquipo(equipo.id)).toMatchObject([
      {
        estadoAnterior: 'disponible',
        estadoNuevo: 'alquilado',
        ubicacion: 'Residencial Los Pinos',
        nota: `Entrega del alquiler n.º ${alquiler.id}.`,
        personalId,
      },
    ])
    const { body } = await api().get(`/api/equipos/${equipo.id}/historial`)
    expect(body.datos[0]).toMatchObject({ estadoNuevo: 'alquilado', personal: 'Ana López' })
  })

  it('el alquiler pasa a entregado con la primera entrega aunque queden líneas reservadas', async () => {
    const { alquiler, linea } = await lineaReservada()
    const otra = await crearLinea({
      alquilerId: alquiler.id,
      fechaInicio: dia(2),
      fechaFin: dia(4),
    })

    const respuesta = await api().entregar(alquiler.id, linea.id)

    expect(respuesta.body.estado).toBe('entregado')
    expect(respuesta.body.lineas).toMatchObject([
      { id: linea.id, estado: 'entregada' },
      { id: otra.id, estado: 'reservada' },
    ])
  })

  it('entrega una línea que empezó antes de hoy', async () => {
    const { alquiler, linea } = await lineaReservada({ fechaInicio: dia(-2), fechaFin: dia(3) })

    const respuesta = await api().entregar(alquiler.id, linea.id)

    expect(respuesta.status).toBe(200)
    expect(await lineaGuardada(linea.id)).toMatchObject({ fechaEntrega: hoyEnTegucigalpa() })
  })

  it('responde 409 ENTREGA_ANTICIPADA antes del día de inicio de la línea, sin cambiar nada', async () => {
    const { alquiler, equipo, linea } = await lineaReservada({
      fechaInicio: dia(1),
      fechaFin: dia(3),
    })

    const respuesta = await api().entregar(alquiler.id, linea.id)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'ENTREGA_ANTICIPADA',
        mensaje: `La línea empieza el ${dia(1)}: se puede entregar desde ese día.`,
      },
    })
    expect(await lineaGuardada(linea.id)).toMatchObject({ estado: 'reservada', fechaEntrega: null })
    expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: 'disponible' })
  })

  it.each([
    ['cancelada', { estado: 'cancelada' }, 'La línea está cancelada: no se puede entregar.'],
    ['entregada', { estado: 'entregada', fechaEntrega: dia(0) }, 'La línea ya se entregó.'],
    [
      'devuelta',
      {
        estado: 'devuelta',
        fechaEntrega: dia(0),
        fechaDevolucion: dia(0),
        cargoPorRetraso: '0.00',
        devueltaConDanos: false,
      },
      'La línea ya se devolvió.',
    ],
  ] as const)(
    'responde 409 LINEA_NO_ENTREGABLE para una línea %s',
    async (_caso, datos, mensaje) => {
      const { alquiler, equipo, linea } = await lineaReservada(datos)

      const respuesta = await api().entregar(alquiler.id, linea.id)

      expect(respuesta.status).toBe(409)
      expect(respuesta.body).toEqual({ error: { codigo: 'LINEA_NO_ENTREGABLE', mensaje } })
      expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: 'disponible' })
      expect(await historialDelEquipo(equipo.id)).toEqual([])
    },
  )

  it.each([
    ['en_mantenimiento', 'El equipo está en mantenimiento: no se puede entregar.'],
    ['fuera_de_servicio', 'El equipo está fuera de servicio: no se puede entregar.'],
    ['alquilado', 'El equipo sigue alquilado: registre antes su devolución.'],
  ] as const)(
    'responde 409 EQUIPO_NO_ENTREGABLE si el equipo está %s, sin entregar la línea',
    async (estado, mensaje) => {
      const { alquiler, equipo, linea } = await lineaReservada({}, estado)

      const respuesta = await api().entregar(alquiler.id, linea.id)

      expect(respuesta.status).toBe(409)
      expect(respuesta.body).toEqual({ error: { codigo: 'EQUIPO_NO_ENTREGABLE', mensaje } })
      expect(await lineaGuardada(linea.id)).toMatchObject({
        estado: 'reservada',
        fechaEntrega: null,
      })
      expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: estado })
    },
  )

  it('responde 409 ALQUILER_CANCELADO para una línea de un alquiler cancelado', async () => {
    const { alquiler, linea } = await lineaReservada()
    // Un alquiler cancelado tiene sus líneas canceladas, pero el alquiler se revisa primero.
    await baseDePruebas().execute(
      sql`update alquileres set cancelado_en = now(), cancelado_por = ${personalId} where id = ${alquiler.id}`,
    )

    const respuesta = await api().entregar(alquiler.id, linea.id)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'ALQUILER_CANCELADO',
        mensaje: 'El alquiler está cancelado: sus líneas no se pueden entregar.',
      },
    })
    expect(await lineaGuardada(linea.id)).toMatchObject({ estado: 'reservada' })
  })

  it('responde 404 si el alquiler no existe', async () => {
    const { linea } = await lineaReservada()

    const respuesta = await api().entregar(999, linea.id)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'El alquiler no existe.' },
    })
  })

  it('responde 404 si la línea no existe o es de otro alquiler', async () => {
    const { alquiler } = await lineaReservada()
    const deOtro = await crearLinea()

    for (const lineaId of [999, deOtro.id]) {
      const respuesta = await api().entregar(alquiler.id, lineaId)

      expect(respuesta.status).toBe(404)
      expect(respuesta.body).toEqual({
        error: { codigo: 'NO_ENCONTRADO', mensaje: 'La línea no existe en este alquiler.' },
      })
    }
    expect(await lineaGuardada(deOtro.id)).toMatchObject({ estado: 'reservada' })
  })

  it.each([
    ['abc', '1', 'El alquiler no existe.'],
    ['0', '1', 'El alquiler no existe.'],
    ['1', 'abc', 'La línea no existe en este alquiler.'],
    ['1', '2147483648', 'La línea no existe en este alquiler.'],
  ])('responde 404 para el alquiler %j y la línea %j', async (alquilerId, lineaId, mensaje) => {
    await lineaReservada()

    const respuesta = await api().entregar(alquilerId, lineaId)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body.error.mensaje).toBe(mensaje)
  })

  it('dos entregas simultáneas de la misma línea registran una sola', async () => {
    const { alquiler, equipo, linea } = await lineaReservada()

    const respuestas = await Promise.all([
      api().entregar(alquiler.id, linea.id),
      api().entregar(alquiler.id, linea.id),
    ])

    expect(respuestas.map(({ status }) => status).toSorted()).toEqual([200, 409])
    expect(await historialDelEquipo(equipo.id)).toHaveLength(1)
  })

  describe('si falla el cambio de estado del equipo', () => {
    beforeEach(async () => {
      // Hace fallar la escritura del historial, que seguimiento hace después de entregar la línea.
      await baseDePruebas().execute(sql`
        create function fallar_historial() returns trigger language plpgsql as $$
        begin
          raise exception 'Falla forzada del historial';
        end
        $$`)
      await baseDePruebas().execute(sql`
        create trigger fallar_historial before insert on historial_estado
        for each row execute function fallar_historial()`)
      vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(async () => {
      await baseDePruebas().execute(
        sql`drop trigger if exists fallar_historial on historial_estado`,
      )
      await baseDePruebas().execute(sql`drop function if exists fallar_historial()`)
      vi.restoreAllMocks()
    })

    it('responde 500 y la línea no queda entregada', async () => {
      const { alquiler, equipo, linea } = await lineaReservada()

      const respuesta = await api().entregar(alquiler.id, linea.id)

      expect(respuesta.status).toBe(500)
      expect(await lineaGuardada(linea.id)).toMatchObject({
        estado: 'reservada',
        fechaEntrega: null,
      })
      expect(await estadoDelEquipo(equipo.id)).toEqual({
        estadoFisico: 'disponible',
        ubicacionDeclarada: 'Bodega',
      })
    })
  })
})
