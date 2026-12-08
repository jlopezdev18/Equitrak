// Pagos parciales de una factura (JOS-56): todo el personal con sesión los registra.
import { hoyEnTegucigalpa } from '@equitrak/shared'
import { eq, sql } from 'drizzle-orm'
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import { crearFactura, crearPersonal } from '../../test/datos-de-prueba.ts'
import { facturas } from './schema.ts'
import { agregarPago, iniciarSesion, pagosDeLaFactura } from './testing.ts'

let cookie: string
let personalId: number

beforeEach(async () => {
  ;({ cookie, personalId } = await iniciarSesion())
})

function pagar(facturaId: number | string, datos: unknown) {
  return request(crearAppDePrueba())
    .post(`/api/facturas/${facturaId}/pagos`)
    .set('Cookie', cookie)
    .send(datos as object)
}

/**
 * Espera a que alguna consulta de la base esté bloqueada esperando un candado,
 * para comprobar qué hace el pago cuando otra transacción tiene la factura.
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

function errorDeMonto(mensaje: string) {
  return {
    error: {
      codigo: 'VALIDACION',
      mensaje: 'Revise los campos marcados.',
      campos: { monto: mensaje },
    },
  }
}

describe('POST /api/facturas/:id/pagos', () => {
  it('responde 401 sin sesión', async () => {
    const factura = await crearFactura()

    const respuesta = await request(crearAppDePrueba())
      .post(`/api/facturas/${factura.id}/pagos`)
      .send({ monto: '1000', metodo: 'efectivo' })

    expect(respuesta.status).toBe(401)
  })

  it('registra el pago hoy a nombre de quien lo registra y reduce el saldo en su monto', async () => {
    const factura = await crearFactura({ total: '11500.00' })

    const respuesta = await pagar(factura.id, { monto: '1,000.5', metodo: 'efectivo' })

    expect(respuesta.status).toBe(201)
    expect(respuesta.body).toMatchObject({
      id: factura.id,
      total: '11500.00',
      saldo: '10499.50',
      pagada: false,
      pagos: [
        {
          id: expect.any(Number),
          fecha: hoyEnTegucigalpa(),
          monto: '1000.50',
          metodo: 'efectivo',
          registradoPor: 'Ana López',
        },
      ],
    })
    expect(await pagosDeLaFactura(factura.id)).toEqual([
      expect.objectContaining({
        facturaId: factura.id,
        fecha: hoyEnTegucigalpa(),
        monto: '1000.50',
        metodo: 'efectivo',
        registradoPor: personalId,
      }),
    ])
  })

  it('admite varios pagos parciales; con el último, el saldo queda en 0 y la factura, pagada', async () => {
    const factura = await crearFactura({ total: '11500.00' })

    const primero = await pagar(factura.id, { monto: '5000', metodo: 'transferencia' })
    const ultimo = await pagar(factura.id, { monto: '6500', metodo: 'efectivo' })

    expect(primero.body).toMatchObject({ saldo: '6500.00', pagada: false })
    expect(ultimo.status).toBe(201)
    expect(ultimo.body).toMatchObject({ saldo: '0.00', pagada: true })
    expect(
      ultimo.body.pagos.map(({ monto, metodo }: { monto: string; metodo: string }) => [
        monto,
        metodo,
      ]),
    ).toEqual([
      ['5000.00', 'transferencia'],
      ['6500.00', 'efectivo'],
    ])
  })

  it('responde 400 junto al monto con un pago mayor que el saldo pendiente, y no lo registra', async () => {
    const factura = await crearFactura({ total: '11500.00' })
    await agregarPago({ facturaId: factura.id, monto: '1000.00' })

    const respuesta = await pagar(factura.id, { monto: '10500.01', metodo: 'efectivo' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual(
      errorDeMonto('El monto no puede ser mayor que el saldo pendiente: L 10,500.00.'),
    )
    expect(await pagosDeLaFactura(factura.id)).toHaveLength(1)
  })

  it('responde 400 junto al monto en una factura ya pagada', async () => {
    const factura = await crearFactura({ total: '11500.00' })
    await agregarPago({ facturaId: factura.id, monto: '11500.00' })

    const respuesta = await pagar(factura.id, { monto: '0.01', metodo: 'efectivo' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual(
      errorDeMonto('El monto no puede ser mayor que el saldo pendiente: L 0.00.'),
    )
  })

  it.each([
    ['de 0', '0'],
    ['negativo', '-100'],
    ['vacío', ''],
  ])('responde 400 junto al monto con un monto %s', async (_caso, monto) => {
    const factura = await crearFactura()

    const respuesta = await pagar(factura.id, { monto, metodo: 'efectivo' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({ monto: expect.any(String) })
    expect(await pagosDeLaFactura(factura.id)).toEqual([])
  })

  it('responde 400 junto al método con un método desconocido', async () => {
    const factura = await crearFactura()

    const respuesta = await pagar(factura.id, { monto: '100', metodo: 'tarjeta' })

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toEqual({ metodo: 'Por favor, elija el método de pago.' })
  })

  it('responde 409 en una factura anulada y no registra el pago', async () => {
    const { id: anuladaPor } = await crearPersonal({ rol: 'admin' })
    const factura = await crearFactura({
      anuladaEn: new Date(),
      anuladaPor,
      motivoAnulacion: 'Error en el cliente',
    })

    const respuesta = await pagar(factura.id, { monto: '100', metodo: 'efectivo' })

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual({
      error: {
        codigo: 'FACTURA_ANULADA',
        mensaje: 'No se pueden registrar pagos en una factura anulada.',
      },
    })
    expect(await pagosDeLaFactura(factura.id)).toEqual([])
  })

  it.each(['999', 'abc', '0', '2147483648'])('responde 404 para el id %j', async (id) => {
    const respuesta = await pagar(id, { monto: '100', metodo: 'efectivo' })

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'La factura no existe.' },
    })
  })

  it('espera al pago que tiene bloqueada la factura y no deja que los dos superen el total', async () => {
    const factura = await crearFactura({ total: '11500.00' })

    const { pendiente } = await baseDePruebas().transaction(async (tx) => {
      // Otro pago en curso: la factura queda bloqueada hasta que termina la transacción.
      await tx.select().from(facturas).where(eq(facturas.id, factura.id)).for('update')
      await agregarPago({ facturaId: factura.id, monto: '7000.00' }, tx)
      // `then` envía la petición; el objeto evita que la transacción espere su respuesta.
      const enviada = pagar(factura.id, { monto: '7000', metodo: 'efectivo' }).then((r) => r)
      await esperarConsultaBloqueada()
      return { pendiente: enviada }
    })
    const respuesta = await pendiente

    expect(respuesta.status).toBe(400)
    expect(respuesta.body).toEqual(
      errorDeMonto('El monto no puede ser mayor que el saldo pendiente: L 4,500.00.'),
    )
    expect(await pagosDeLaFactura(factura.id)).toHaveLength(1)
  })

  it('dos pagos simultáneos que juntos superan el total: uno se registra y el otro responde 400', async () => {
    const factura = await crearFactura({ total: '11500.00' })

    const respuestas = await Promise.all([
      pagar(factura.id, { monto: '7000', metodo: 'efectivo' }),
      pagar(factura.id, { monto: '7000', metodo: 'transferencia' }),
    ])

    expect(respuestas.map(({ status }) => status).toSorted()).toEqual([201, 400])
    expect(await pagosDeLaFactura(factura.id)).toHaveLength(1)
  })
})
