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
import { lineasDeLaFactura, facturasGuardadas } from '../facturacion/testing.ts'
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

describe('factura al devolver la última línea', () => {
  /** Segunda línea entregada del mismo alquiler, con su propio equipo en la obra. */
  async function otraLineaEntregada(
    alquilerId: number,
    datos: Partial<typeof lineasAlquiler.$inferInsert> = {},
  ) {
    const equipo = await equipoEn('alquilado', 'Residencial Los Pinos')
    return crearLinea({
      alquilerId,
      equipoId: equipo.id,
      fechaInicio: dia(-5),
      fechaFin: dia(2),
      tarifaDiaria: '1500.00',
      estado: 'entregada',
      fechaEntrega: dia(-5),
      ...datos,
    })
  }

  it('devolver la única línea emite la factura y la incluye en la respuesta', async () => {
    const { alquiler, linea } = await lineaEntregada()

    const respuesta = await api().devolver(alquiler.id, linea.id)

    const [factura] = await facturasGuardadas()
    expect(respuesta.status).toBe(200)
    expect(respuesta.body.factura).toEqual({
      id: factura.id,
      numero: 'EQ-000001',
      total: '13800.00',
    })
    // 8 días de L 1,500.00 sin cargo por retraso, más el 15 % de ISV.
    expect(factura).toMatchObject({
      alquilerId: alquiler.id,
      clienteId: alquiler.clienteId,
      subtotal: '12000.00',
      tasaIsv: '0.1500',
      isv: '1800.00',
      emitidaPor: personalId,
    })
  })

  it('devolver una línea mientras otra sigue en la obra no emite ninguna; la última emite exactamente una con las dos', async () => {
    const { alquiler, equipo, linea } = await lineaEntregada({ fechaFin: dia(-2) })
    const otra = await otraLineaEntregada(alquiler.id)

    const primera = await api().devolver(alquiler.id, linea.id)
    expect(primera.body.factura).toBeNull()
    expect(await facturasGuardadas()).toEqual([])

    const ultima = await api().devolver(alquiler.id, otra.id)

    const facturas = await facturasGuardadas()
    expect(facturas).toHaveLength(1)
    expect(ultima.body.factura).toMatchObject({ id: facturas[0].id, numero: 'EQ-000001' })
    // La primera volvió 2 días tarde: 4 días de alquiler más L 3,000.00 de cargo.
    expect(await lineasDeLaFactura(facturas[0].id)).toEqual([
      expect.objectContaining({
        lineaAlquilerId: linea.id,
        descripcion: `${equipo.codigoInterno} Excavadora CAT 320`,
        dias: 4,
        cargoPorRetraso: '3000.00',
        importe: '9000.00',
      }),
      expect.objectContaining({
        lineaAlquilerId: otra.id,
        dias: 8,
        cargoPorRetraso: '0.00',
        importe: '12000.00',
      }),
    ])
    expect(facturas[0]).toMatchObject({ subtotal: '21000.00', isv: '3150.00', total: '24150.00' })
  })

  it('no emite factura mientras quede una línea sin entregar', async () => {
    const { alquiler, linea } = await lineaEntregada()
    await otraLineaEntregada(alquiler.id, {
      estado: 'reservada',
      fechaEntrega: null,
      fechaInicio: dia(5),
      fechaFin: dia(8),
    })

    const respuesta = await api().devolver(alquiler.id, linea.id)

    expect(respuesta.body).toMatchObject({ estado: 'entregado', factura: null })
    expect(await facturasGuardadas()).toEqual([])
  })

  it('el detalle del alquiler devuelto muestra su factura', async () => {
    const { alquiler, linea } = await lineaEntregada()
    const { body: devuelto } = await api().devolver(alquiler.id, linea.id)

    const respuesta = await request(crearAppDePrueba())
      .get(`/api/alquileres/${alquiler.id}`)
      .set('Cookie', cookie)

    expect(respuesta.body.factura).toEqual(devuelto.factura)
  })

  it('dos devoluciones simultáneas de las dos últimas líneas emiten una sola factura', async () => {
    const { alquiler, linea } = await lineaEntregada()
    const otra = await otraLineaEntregada(alquiler.id)

    const respuestas = await Promise.all([
      api().devolver(alquiler.id, linea.id),
      api().devolver(alquiler.id, otra.id),
    ])

    expect(respuestas.map(({ status }) => status)).toEqual([200, 200])
    const facturas = await facturasGuardadas()
    expect(facturas).toHaveLength(1)
    expect(await lineasDeLaFactura(facturas[0].id)).toHaveLength(2)
  })

  it('numera sin huecos ni repetidos las facturas de devoluciones simultáneas', async () => {
    const devoluciones = await Promise.all(Array.from({ length: 4 }, () => lineaEntregada()))

    const respuestas = await Promise.all(
      devoluciones.map(({ alquiler, linea }) => api().devolver(alquiler.id, linea.id)),
    )

    expect(respuestas.map(({ body }) => body.factura.numero).toSorted()).toEqual([
      'EQ-000001',
      'EQ-000002',
      'EQ-000003',
      'EQ-000004',
    ])
  })

  describe('si falla la emisión de la factura', () => {
    beforeEach(async () => {
      await baseDePruebas().execute(sql`
        create function fallar_factura() returns trigger language plpgsql as $$
        begin
          raise exception 'Falla forzada de la factura';
        end
        $$`)
      await baseDePruebas().execute(sql`
        create trigger fallar_factura before insert on facturas
        for each row execute function fallar_factura()`)
      vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(async () => {
      await baseDePruebas().execute(sql`drop trigger if exists fallar_factura on facturas`)
      await baseDePruebas().execute(sql`drop function if exists fallar_factura()`)
      vi.restoreAllMocks()
    })

    it('responde 500 y no registra la devolución', async () => {
      const { alquiler, equipo, linea } = await lineaEntregada()

      const respuesta = await api().devolver(alquiler.id, linea.id)

      expect(respuesta.status).toBe(500)
      expect(await lineaGuardada(linea.id)).toMatchObject({ estado: 'entregada' })
      expect(await estadoDelEquipo(equipo.id)).toMatchObject({ estadoFisico: 'alquilado' })
    })
  })
})
