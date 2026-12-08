// Lista y detalle de facturas (JOS-53), con su saldo y sus pagos (JOS-56): todo
// el personal con sesión las consulta.
import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { baseDePruebas, crearAppDePrueba } from '../../test/base-de-pruebas.ts'
import {
  crearCliente,
  crearFactura,
  crearLinea,
  crearPersonal,
} from '../../test/datos-de-prueba.ts'
import { lineasFactura } from './schema.ts'
import { agregarPago, iniciarSesion } from './testing.ts'

let cookie: string

beforeEach(async () => {
  ;({ cookie } = await iniciarSesion())
})

function api() {
  const app = crearAppDePrueba()
  return { get: (url: string) => request(app).get(url).set('Cookie', cookie) }
}

describe('/api/facturas sin sesión', () => {
  it.each(['/api/facturas', '/api/facturas/1'])('GET %s responde 401', async (url) => {
    expect((await request(crearAppDePrueba()).get(url)).status).toBe(401)
  })
})

describe('GET /api/facturas', () => {
  it('lista las facturas de la más reciente a la más antigua, con su cliente y su total', async () => {
    const primera = await crearFactura({ numero: 1, fechaEmision: '2027-03-10' })
    const segunda = await crearFactura({ numero: 2, fechaEmision: '2027-03-12' })

    const respuesta = await api().get('/api/facturas')

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      datos: [
        {
          id: segunda.id,
          numero: 'EQ-000002',
          alquilerId: segunda.alquilerId,
          clienteId: segunda.clienteId,
          cliente: 'Constructora Lempira',
          fechaEmision: '2027-03-12',
          total: '11500.00',
          anulada: false,
          saldo: '11500.00',
          pagada: false,
        },
        expect.objectContaining({ id: primera.id, numero: 'EQ-000001' }),
      ],
      pagina: 1,
      limite: 20,
      total: 2,
    })
  })

  it('pagina con ?pagina=&limite=', async () => {
    for (const numero of [1, 2, 3]) await crearFactura({ numero })

    const respuesta = await api().get('/api/facturas?pagina=2&limite=2')

    expect(respuesta.body).toMatchObject({ pagina: 2, limite: 2, total: 3 })
    expect(respuesta.body.datos.map(({ numero }: { numero: string }) => numero)).toEqual([
      'EQ-000001',
    ])
  })

  it('marca las facturas anuladas', async () => {
    const { id: anuladaPor } = await crearPersonal({ rol: 'admin' })
    await crearFactura({ anuladaEn: new Date(), anuladaPor, motivoAnulacion: 'Error' })

    const respuesta = await api().get('/api/facturas')

    expect(respuesta.body.datos[0].anulada).toBe(true)
  })

  it('responde 400 con un límite mayor que 100', async () => {
    const respuesta = await api().get('/api/facturas?limite=101')

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.codigo).toBe('VALIDACION')
  })
})

describe('GET /api/facturas: saldo y filtro por pago (JOS-56)', () => {
  /** Una factura con saldo pendiente, una pagada en dos pagos y una anulada pagada en parte. */
  async function facturasConPagos() {
    const pendiente = await crearFactura({ numero: 1 })
    await agregarPago({ facturaId: pendiente.id, monto: '1500.00' })
    const pagada = await crearFactura({ numero: 2 })
    await agregarPago({ facturaId: pagada.id, monto: '11000.00' })
    await agregarPago({ facturaId: pagada.id, monto: '500.00' })
    const { id: anuladaPor } = await crearPersonal({ rol: 'admin' })
    const anulada = await crearFactura({
      numero: 3,
      anuladaEn: new Date(),
      anuladaPor,
      motivoAnulacion: 'Error',
    })
    await agregarPago({ facturaId: anulada.id, monto: '100.00' })
  }

  function resumenes(datos: { numero: string; saldo: string; pagada: boolean }[]) {
    return datos.map(({ numero, saldo, pagada }) => ({ numero, saldo, pagada }))
  }

  it('da el saldo de cada factura: el total menos sus pagos; con saldo 0, pagada', async () => {
    await facturasConPagos()

    const respuesta = await api().get('/api/facturas')

    expect(resumenes(respuesta.body.datos)).toEqual([
      { numero: 'EQ-000003', saldo: '11400.00', pagada: false },
      { numero: 'EQ-000002', saldo: '0.00', pagada: true },
      { numero: 'EQ-000001', saldo: '10000.00', pagada: false },
    ])
  })

  it('con ?pago=pagada, solo las vigentes con saldo 0', async () => {
    await facturasConPagos()

    const respuesta = await api().get('/api/facturas?pago=pagada')

    expect(resumenes(respuesta.body.datos)).toEqual([
      { numero: 'EQ-000002', saldo: '0.00', pagada: true },
    ])
    expect(respuesta.body.total).toBe(1)
  })

  it('con ?pago=pendiente, solo las vigentes con saldo pendiente', async () => {
    await facturasConPagos()

    const respuesta = await api().get('/api/facturas?pago=pendiente')

    expect(resumenes(respuesta.body.datos)).toEqual([
      { numero: 'EQ-000001', saldo: '10000.00', pagada: false },
    ])
    expect(respuesta.body.total).toBe(1)
  })

  it('responde 400 con un filtro de pago desconocido', async () => {
    const respuesta = await api().get('/api/facturas?pago=anulada')

    expect(respuesta.status).toBe(400)
    expect(respuesta.body.error.campos).toHaveProperty('pago')
  })
})

describe('GET /api/facturas/:id', () => {
  it('muestra la factura con su cliente, sus importes, la tasa con que se emitió y cada línea', async () => {
    const cliente = await crearCliente({
      nombre: 'Constructora Lempira',
      documento: '08011999123456',
      direccion: 'Col. Palmira, Tegucigalpa',
    })
    const { id: emitidaPor } = await crearPersonal({ nombreCompleto: 'Ana López' })
    const factura = await crearFactura({
      numero: 123,
      clienteId: cliente.id,
      emitidaPor,
      fechaEmision: '2027-03-12',
      subtotal: '18000.00',
      tasaIsv: '0.1500',
      isv: '2700.00',
      total: '20700.00',
    })
    const linea = await crearLinea({ alquilerId: factura.alquilerId })
    await baseDePruebas().insert(lineasFactura).values({
      facturaId: factura.id,
      lineaAlquilerId: linea.id,
      descripcion: 'EXC-001 Excavadora CAT 320',
      dias: 10,
      tarifaDiaria: '1500.00',
      cargoPorRetraso: '3000.00',
      importe: '18000.00',
    })

    const respuesta = await api().get(`/api/facturas/${factura.id}`)

    expect(respuesta.status).toBe(200)
    expect(respuesta.body).toEqual({
      id: factura.id,
      numero: 'EQ-000123',
      alquilerId: factura.alquilerId,
      clienteId: cliente.id,
      cliente: 'Constructora Lempira',
      documentoCliente: '08011999123456',
      direccionCliente: 'Col. Palmira, Tegucigalpa',
      fechaEmision: '2027-03-12',
      subtotal: '18000.00',
      tasaIsv: '0.1500',
      isv: '2700.00',
      total: '20700.00',
      emitidaPor: 'Ana López',
      anulada: false,
      motivoAnulacion: null,
      anulacion: null,
      lineas: [
        {
          id: expect.any(Number),
          descripcion: 'EXC-001 Excavadora CAT 320',
          dias: 10,
          tarifaDiaria: '1500.00',
          cargoPorRetraso: '3000.00',
          importe: '18000.00',
        },
      ],
      saldo: '20700.00',
      pagada: false,
      pagos: [],
    })
  })

  it('muestra sus pagos con quién registró cada uno, y el saldo que queda (JOS-56)', async () => {
    const factura = await crearFactura({ total: '11500.00' })
    const { id: ana } = await crearPersonal({ nombreCompleto: 'Ana López' })
    const { id: luis } = await crearPersonal({ nombreCompleto: 'Luis Mejía' })
    await agregarPago({
      facturaId: factura.id,
      fecha: '2027-03-15',
      monto: '5000.00',
      metodo: 'transferencia',
      registradoPor: ana,
    })
    await agregarPago({
      facturaId: factura.id,
      fecha: '2027-03-20',
      monto: '1500.50',
      registradoPor: luis,
    })

    const respuesta = await api().get(`/api/facturas/${factura.id}`)

    expect(respuesta.body).toMatchObject({
      total: '11500.00',
      saldo: '4999.50',
      pagada: false,
      pagos: [
        {
          id: expect.any(Number),
          fecha: '2027-03-15',
          monto: '5000.00',
          metodo: 'transferencia',
          registradoPor: 'Ana López',
        },
        {
          id: expect.any(Number),
          fecha: '2027-03-20',
          monto: '1500.50',
          metodo: 'efectivo',
          registradoPor: 'Luis Mejía',
        },
      ],
    })
  })

  it('muestra la anulación con su fecha, su motivo y el admin que la anuló', async () => {
    const { id: anuladaPor } = await crearPersonal({ rol: 'admin', nombreCompleto: 'Luis Mejía' })
    const anuladaEn = new Date('2027-03-15T16:30:00Z')
    const factura = await crearFactura({
      anuladaEn,
      anuladaPor,
      motivoAnulacion: 'Cliente equivocado',
    })

    const respuesta = await api().get(`/api/facturas/${factura.id}`)

    expect(respuesta.body).toMatchObject({
      anulada: true,
      motivoAnulacion: 'Cliente equivocado',
      anulacion: {
        fecha: '2027-03-15T16:30:00.000Z',
        motivo: 'Cliente equivocado',
        anuladaPor: 'Luis Mejía',
      },
    })
  })

  it.each(['999', 'abc', '0', '2147483648'])('responde 404 para el id %j', async (id) => {
    const respuesta = await api().get(`/api/facturas/${id}`)

    expect(respuesta.status).toBe(404)
    expect(respuesta.body).toEqual({
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'La factura no existe.' },
    })
  })
})
