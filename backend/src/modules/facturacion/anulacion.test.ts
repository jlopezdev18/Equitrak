// Anulación de una factura (JOS-57): solo el admin la anula, con un motivo. La
// factura conserva su número y sus datos, y no se puede volver a anular.
import { eq } from 'drizzle-orm'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { baseDeLaApi, baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearAlquiler,
  crearFactura,
  crearLinea,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { emitirFactura } from './emision.ts'
import { facturas } from './schema.ts'
import { iniciarSesion } from './testing.ts'

const yaAnulada = {
  error: { codigo: 'FACTURA_ANULADA', mensaje: 'La factura ya está anulada.' },
}

function anular(cookie: string, id: number | string, datos: unknown = { motivo: 'Error' }) {
  return request(crearAppDePrueba())
    .post(`/api/facturas/${id}/anulacion`)
    .set('Cookie', cookie)
    .send(datos as object)
}

/** Emite, como la última devolución, la factura de un alquiler nuevo con una línea. */
async function emitirOtraFactura(emitidaPor: number) {
  const alquiler = await crearAlquiler()
  const linea = await crearLinea({ alquilerId: alquiler.id })
  return baseDeLaApi().transaction((tx) =>
    emitirFactura(
      tx,
      alquiler,
      [
        {
          lineaAlquilerId: linea.id,
          descripcion: 'EXC-001 Excavadora CAT 320',
          fechaInicio: '2027-03-01',
          fechaFin: '2027-03-10',
          tarifaDiaria: '1500.00',
          cargoPorRetraso: '0.00',
        },
      ],
      emitidaPor,
    ),
  )
}

async function filaDeLaFactura(id: number) {
  const [fila] = await baseDePruebas().select().from(facturas).where(eq(facturas.id, id))
  return fila
}

describe('POST /api/facturas/:id/anulacion', () => {
  it('responde 401 sin sesión', async () => {
    const factura = await crearFactura()

    const respuesta = await request(crearAppDePrueba())
      .post(`/api/facturas/${factura.id}/anulacion`)
      .send({ motivo: 'Error' })

    expect(respuesta.status).toBe(401)
  })

  it('el admin la anula con su motivo: responde el detalle con la anulación y conserva el número y los importes', async () => {
    const { cookie, personalId } = await iniciarSesion('admin')
    const factura = await crearFactura({ numero: 123 })
    const antes = Date.now()

    const respuesta = await anular(cookie, factura.id, { motivo: '  Cliente equivocado. ' })

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toMatchObject({
      id: factura.id,
      numero: 'EQ-000123',
      total: '11500.00',
      anulada: true,
      motivoAnulacion: 'Cliente equivocado.',
      anulacion: { motivo: 'Cliente equivocado.', anuladaPor: 'Luis Mejía' },
    })
    const fila = await filaDeLaFactura(factura.id)
    expect(fila).toMatchObject({
      numero: 123,
      subtotal: '10000.00',
      isv: '1500.00',
      total: '11500.00',
      anuladaPor: personalId,
      motivoAnulacion: 'Cliente equivocado.',
    })
    expect(fila.anuladaEn?.getTime()).toBeGreaterThanOrEqual(antes - 1000)
    expect(respuesta.body.anulacion.fecha).toBe(fila.anuladaEn?.toISOString())
  })

  it('responde 403 a un empleado, sin anularla', async () => {
    const { cookie } = await iniciarSesion('empleado')
    const factura = await crearFactura()

    const respuesta = await anular(cookie, factura.id)

    expect(respuesta.status).toBe(403)
    expect(respuesta.body.error.codigo).toBe('ACCESO_DENEGADO')
    expect((await filaDeLaFactura(factura.id)).anuladaEn).toBeNull()
  })

  it.each([{}, { motivo: '   ' }, { motivo: 'a'.repeat(501) }])(
    'responde 400 con el error junto al motivo, sin anularla: %j',
    async (datos) => {
      const { cookie } = await iniciarSesion('admin')
      const factura = await crearFactura()

      const respuesta = await anular(cookie, factura.id, datos)

      expect(respuesta.status).toBe(400)
      expect(respuesta.body.error).toMatchObject({
        codigo: 'VALIDACION',
        campos: { motivo: expect.any(String) },
      })
      expect((await filaDeLaFactura(factura.id)).anuladaEn).toBeNull()
    },
  )

  it('responde 409 si ya está anulada, sin cambiar la anulación anterior', async () => {
    const { cookie } = await iniciarSesion('admin')
    const otro = await crearPersonal({ rol: 'admin' })
    const anuladaEn = new Date('2027-03-15T16:30:00Z')
    const factura = await crearFactura({
      anuladaEn,
      anuladaPor: otro.id,
      motivoAnulacion: 'Primera anulación',
    })

    const respuesta = await anular(cookie, factura.id, { motivo: 'Segunda anulación' })

    expect(respuesta.status).toBe(409)
    expect(respuesta.body).toEqual(yaAnulada)
    expect(await filaDeLaFactura(factura.id)).toMatchObject({
      anuladaEn,
      anuladaPor: otro.id,
      motivoAnulacion: 'Primera anulación',
    })
  })

  it.each(['999', 'abc', '0', '2147483648'])('responde 404 para el id %j', async (id) => {
    const { cookie } = await iniciarSesion('admin')

    const respuesta = await anular(cookie, id)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'La factura no existe.' },
    })
  })

  it('dos anulaciones simultáneas de la misma factura: una la anula y la otra responde 409', async () => {
    const { cookie } = await iniciarSesion('admin')
    const factura = await crearFactura()

    const respuestas = await Promise.all([
      anular(cookie, factura.id, { motivo: 'Primera' }),
      anular(cookie, factura.id, { motivo: 'Segunda' }),
    ])

    expect(respuestas.map(({ status }) => status).toSorted()).toEqual([200, 409])
    expect(respuestas.find(({ status }) => status === 409)?.body).toEqual(yaAnulada)
    const ganadora = respuestas.find(({ status }) => status === 200)
    expect((await filaDeLaFactura(factura.id)).motivoAnulacion).toBe(ganadora?.body.motivoAnulacion)
  })

  it('no reutiliza el número de una factura anulada: la siguiente emisión toma el número siguiente', async () => {
    const { cookie, personalId } = await iniciarSesion('admin')
    const primera = await emitirOtraFactura(personalId)

    await anular(cookie, primera.id)
    const segunda = await emitirOtraFactura(personalId)

    expect([primera.numero, segunda.numero]).toEqual(['EQ-000001', 'EQ-000002'])
    expect((await filaDeLaFactura(primera.id)).numero).toBe(1)
  })

  it('la factura anulada sigue en la lista con su número, marcada como anulada', async () => {
    const { cookie } = await iniciarSesion('admin')
    const factura = await crearFactura({ numero: 7 })

    await anular(cookie, factura.id)
    const lista = await request(crearAppDePrueba()).get('/api/facturas').set('Cookie', cookie)

    expect(lista.body.datos).toEqual([
      expect.objectContaining({ id: factura.id, numero: 'EQ-000007', anulada: true }),
    ])
  })
})
