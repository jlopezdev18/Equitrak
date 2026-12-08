// Devolución de una línea de alquiler (JOS-52, ADR 0013): la línea pasa a devuelta
// con su fecha y su cargo por retraso, y su equipo vuelve a la bodega disponible o
// en mantenimiento, en una sola transacción.
import { hoyEnTegucigalpa, sumarDias, type ValoresDevolucion } from '@equitrak/shared'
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

const enBuenEstado: ValoresDevolucion = { condicion: 'buen_estado' }

let cookie: string
let personalId: number

/** Sesión vigente de un empleado aprobado: devolver no exige ser admin. */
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
    devolver: (
      alquilerId: number | string,
      lineaId: number | string,
      datos: unknown = enBuenEstado,
    ) =>
      request(app)
        .post(`/api/alquileres/${alquilerId}/lineas/${lineaId}/devolucion`)
        .set('Cookie', cookie)
        .send(datos as object),
  }
}

/** Equipo con su estado físico actual, como lo deja seguimiento. */
async function equipoEn(estadoFisico: EstadoFisico, ubicacionDeclarada: string) {
  const equipo = await crearEquipo()
  await baseDePruebas()
    .insert(estadosEquipo)
    .values({ equipoId: equipo.id, estadoFisico, ubicacionDeclarada })
  return equipo
}

/**
 * Línea entregada hace 5 días en la obra Residencial Los Pinos, con su equipo
 * alquilado allí. Termina dentro de 2 días, salvo que se indique otra fecha de fin.
 */
async function lineaEntregada(
  datos: Partial<typeof lineasAlquiler.$inferInsert> = {},
  estadoDelEquipo: EstadoFisico = 'alquilado',
) {
  const alquiler = await crearAlquiler({ obra: 'Residencial Los Pinos' })
  const equipo = await equipoEn(estadoDelEquipo, 'Residencial Los Pinos')
  const linea = await crearLinea({
    alquilerId: alquiler.id,
    equipoId: equipo.id,
    fechaInicio: dia(-5),
    fechaFin: dia(2),
    tarifaDiaria: '1500.00',
    estado: 'entregada',
    fechaEntrega: dia(-5),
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

describe('POST /api/alquileres/:id/lineas/:linea/devolucion sin sesión', () => {
  it('responde 401', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/alquileres/1/lineas/1/devolucion')
      .send(enBuenEstado)

    expect(respuesta.status).toBe(401)
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO')
  })
})

describe('POST /api/alquileres/:id/lineas/:linea/devolucion', () => {
  it('responde 200 con la línea devuelta hoy, sin cargo si vuelve a tiempo', async () => {
    const { alquiler, linea } = await lineaEntregada()

    const respuesta = await api().devolver(alquiler.id, linea.id)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id: alquiler.id,
      lineas: [{ id: linea.id, estado: 'devuelta', diasDeAtraso: 0, cargoPorRetraso: '0.00' }],
    })
    expect(await lineaGuardada(linea.id)).toMatchObject({
      estado: 'devuelta',
      fechaDevolucion: hoyEnTegucigalpa(),
      cargoPorRetraso: '0.00',
      devueltaConDanos: false,
    })
  })

  it('devolver el mismo día de la fecha de fin no genera cargo', async () => {
    const { alquiler, linea } = await lineaEntregada({ fechaFin: dia(0) })

    const respuesta = await api().devolver(alquiler.id, linea.id)

    expect(respuesta.body.lineas[0].cargoPorRetraso).toBe('0.00')
  })

  it('cobra la tarifa diaria por cada día de atraso: 3 días de L 1,500.00 son L 4,500.00', async () => {
    const { alquiler, linea } = await lineaEntregada({ fechaFin: dia(-3) })

    const respuesta = await api().devolver(alquiler.id, linea.id)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body.lineas[0]).toMatchObject({ cargoPorRetraso: '4500.00', diasDeAtraso: 0 })
    expect(respuesta.body.vencido).toBe(false)
    expect(await lineaGuardada(linea.id)).toMatchObject({ cargoPorRetraso: '4500.00' })
  })

  it('deja el equipo en buen estado disponible en la bodega', async () => {
    const { alquiler, equipo, linea } = await lineaEntregada()

    await api().devolver(alquiler.id, linea.id, { condicion: 'buen_estado' })

    expect(await estadoDelEquipo(equipo.id)).toEqual({
      estadoFisico: 'disponible',
      ubicacionDeclarada: 'Bodega',
    })
  })

  it('deja el equipo con daños en mantenimiento en la bodega', async () => {
    const { alquiler, equipo, linea } = await lineaEntregada()

    await api().devolver(alquiler.id, linea.id, { condicion: 'con_danos' })

    expect(await estadoDelEquipo(equipo.id)).toEqual({
      estadoFisico: 'en_mantenimiento',
      ubicacionDeclarada: 'Bodega',
    })
    expect(await lineaGuardada(linea.id)).toMatchObject({ devueltaConDanos: true })
  })

  it('anota el cambio en el historial del equipo, con la condición y la nota, a nombre de quien recibió', async () => {
    const { alquiler, equipo, linea } = await lineaEntregada()

    await api().devolver(alquiler.id, linea.id, {
      condicion: 'con_danos',
      nota: ' Llanta trasera ponchada. ',
    })

    expect(await historialDelEquipo(equipo.id)).toEqual([
      expect.objectContaining({
        estadoAnterior: 'alquilado',
        estadoNuevo: 'en_mantenimiento',
        ubicacion: 'Bodega',
        nota: `Devolución del alquiler n.º ${alquiler.id} con daños. Llanta trasera ponchada.`,
        personalId,
      }),
    ])
  })

  it('sin nota, el historial dice solo de qué alquiler vuelve y en qué condición', async () => {
    const { alquiler, equipo, linea } = await lineaEntregada()

    await api().devolver(alquiler.id, linea.id, { condicion: 'buen_estado', nota: '' })

    expect(await historialDelEquipo(equipo.id)).toEqual([
      expect.objectContaining({
        estadoNuevo: 'disponible',
        nota: `Devolución del alquiler n.º ${alquiler.id} en buen estado.`,
      }),
    ])
  })

  it('el alquiler sigue entregado mientras quede otra línea en la obra, y pasa a devuelto con la última', async () => {
    const { alquiler, linea } = await lineaEntregada()
    const otroEquipo = await equipoEn('alquilado', 'Residencial Los Pinos')
    const otra = await crearLinea({
      alquilerId: alquiler.id,
      equipoId: otroEquipo.id,
      fechaInicio: dia(-5),
      fechaFin: dia(2),
      estado: 'entregada',
      fechaEntrega: dia(-5),
    })

    const primera = await api().devolver(alquiler.id, linea.id)
    const ultima = await api().devolver(alquiler.id, otra.id)

    expect(primera.body.estado).toBe('entregado')
    expect(ultima.body.estado).toBe('devuelto')
  })

  it.each([
    ['reservada', 'La línea aún no se ha entregado.', {}],
    [
      'devuelta',
      'La línea ya se devolvió.',
      { fechaDevolucion: dia(-1), cargoPorRetraso: '0.00', devueltaConDanos: false },
    ],
  ] as const)(
    'responde 409 LINEA_NO_DEVOLVIBLE para una línea %s, sin cambiar nada',
    async (estado, mensaje, datos) => {
      const { alquiler, equipo, linea } = await lineaEntregada({
        estado,
        fechaEntrega: estado === 'reservada' ? null : dia(-5),
        ...datos,
      })

      const respuesta = await api().devolver(alquiler.id, linea.id)

      expect(respuesta.status).toBe(409)
      expect(respuesta.body).toEqual({ error: { codigo: 'LINEA_NO_DEVOLVIBLE', mensaje } })
      expect(await lineaGuardada(linea.id)).toMatchObject({ estado })
      expect(await historialDelEquipo(equipo.id)).toEqual([])
    },
  )

  it('responde 409 LINEA_NO_DEVOLVIBLE para una línea cancelada', async () => {
    const { alquiler, linea } = await lineaEntregada({ estado: 'cancelada', fechaEntrega: null })

    const respuesta = await api().devolver(alquiler.id, linea.id)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body.error).toEqual({
      codigo: 'LINEA_NO_DEVOLVIBLE',
      mensaje: 'La línea está cancelada: no se puede devolver.',
    })
  })

  it('responde 409 EQUIPO_NO_DEVOLVIBLE si el equipo ya no figura como alquilado, sin cambiar nada', async () => {
    const { alquiler, equipo, linea } = await lineaEntregada({}, 'fuera_de_servicio')

    const respuesta = await api().devolver(alquiler.id, linea.id)

    expect(respuesta.status).toBe(409)
    expect(respuesta.body.error).toEqual({
      codigo: 'EQUIPO_NO_DEVOLVIBLE',
      mensaje:
        'El equipo figura como fuera de servicio, no como alquilado: revise su estado antes de registrar la devolución.',
    })
    expect(await lineaGuardada(linea.id)).toMatchObject({ estado: 'entregada' })
    expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: 'fuera_de_servicio' })
  })

  it('responde 400 si falta la condición del equipo, sin cambiar nada', async () => {
    const { alquiler, linea } = await lineaEntregada()

    const respuesta = await api().devolver(alquiler.id, linea.id, { nota: 'Sin condición' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error).toMatchObject({
      codigo: 'VALIDACION',
      campos: { condicion: 'Por favor, indique la condición del equipo.' },
    })
    expect(await lineaGuardada(linea.id)).toMatchObject({ estado: 'entregada' })
  })

  it('responde 404 si el alquiler no existe', async () => {
    const respuesta = await api().devolver(999, 1)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'El alquiler no existe.' },
    })
  })

  it('responde 404 si la línea no existe o es de otro alquiler', async () => {
    const { alquiler } = await lineaEntregada()
    const { linea: deOtro } = await lineaEntregada()

    for (const lineaId of [999, deOtro.id, 'abc']) {
      const respuesta = await api().devolver(alquiler.id, lineaId)

      expect(respuesta.status).toBe(404)
      expect(respuesta.body.error.mensaje).toBe('La línea no existe en este alquiler.')
    }
    expect(await lineaGuardada(deOtro.id)).toMatchObject({ estado: 'entregada' })
  })

  it('dos devoluciones simultáneas de la misma línea registran una sola', async () => {
    const { alquiler, equipo, linea } = await lineaEntregada()

    const respuestas = await Promise.all([
      api().devolver(alquiler.id, linea.id),
      api().devolver(alquiler.id, linea.id),
    ])

    expect(respuestas.map(({ status }) => status).toSorted()).toEqual([200, 409])
    expect(await historialDelEquipo(equipo.id)).toHaveLength(1)
  })

  describe('si falla el cambio de estado del equipo', () => {
    beforeEach(async () => {
      // Hace fallar la escritura del historial, que seguimiento hace después de devolver la línea.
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

    it('responde 500 y la línea sigue entregada', async () => {
      const { alquiler, equipo, linea } = await lineaEntregada()

      const respuesta = await api().devolver(alquiler.id, linea.id)

      expect(respuesta.status).toBe(500)
      expect(await lineaGuardada(linea.id)).toMatchObject({
        estado: 'entregada',
        fechaDevolucion: null,
        cargoPorRetraso: null,
      })
      expect(await estadoDelEquipo(equipo.id)).toEqual({
        estadoFisico: 'alquilado',
        ubicacionDeclarada: 'Residencial Los Pinos',
      })
    })
  })
})
