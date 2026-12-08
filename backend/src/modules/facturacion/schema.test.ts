import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { baseDePruebas } from '../../test/base-de-pruebas.ts'
import {
  crearFactura,
  crearLinea,
  crearPersonal,
  crearTasaIsv,
  errorDeBase,
} from '../../test/datos-de-prueba.ts'
import { lineasFactura, numeracionFacturas, pagos } from './schema.ts'

type Conexion = Pick<ReturnType<typeof baseDePruebas>, 'execute'>

/** El incremento que hará facturación al emitir (JOS-53), dentro de su transacción. */
async function siguienteNumero(conexion: Conexion): Promise<number> {
  const { rows } = await conexion.execute<{ ultimo_numero: number }>(sql`
    insert into numeracion_facturas (id, ultimo_numero) values (1, 1)
    on conflict (id) do update set ultimo_numero = numeracion_facturas.ultimo_numero + 1
    returning ultimo_numero`)
  return rows[0].ultimo_numero
}

describe('tabla facturas', () => {
  it('crea la factura sin anular', async () => {
    expect(await crearFactura()).toMatchObject({
      tasaIsv: '0.1500',
      total: '11500.00',
      anuladaEn: null,
    })
  })

  it('rechaza un número repetido', async () => {
    await crearFactura({ numero: 7 })

    expect(await errorDeBase(crearFactura({ numero: 7 }))).toEqual({
      codigo: '23505',
      restriccion: 'facturas_numero_unique',
    })
  })

  it('rechaza una segunda factura para el mismo alquiler', async () => {
    const { alquilerId, clienteId, emitidaPor } = await crearFactura()

    expect(await errorDeBase(crearFactura({ alquilerId, clienteId, emitidaPor }))).toEqual({
      codigo: '23505',
      restriccion: 'facturas_alquiler_id_unique',
    })
  })

  it.each([
    ['un total que no cuadra', { total: '11500.01' }, 'facturas_total_cuadra'],
    ['una tasa de ISV mayor que 1', { tasaIsv: '1.5000' }, 'facturas_tasa_isv_valida'],
    [
      'un subtotal negativo',
      { subtotal: '-1.00', total: '1499.00' },
      'facturas_importes_no_negativos',
    ],
    ['el número 0', { numero: 0 }, 'facturas_numero_positivo'],
    ['una anulación sin motivo', { anuladaEn: new Date() }, 'facturas_anulacion_completa'],
  ] as const)('rechaza %s', async (_caso, datos, restriccion) => {
    expect(await errorDeBase(crearFactura(datos))).toEqual({ codigo: '23514', restriccion })
  })

  it('guarda la anulación con su fecha, su autor y su motivo', async () => {
    const { id: anuladaPor } = await crearPersonal({ rol: 'admin' })

    const factura = await crearFactura({
      anuladaEn: new Date(),
      anuladaPor,
      motivoAnulacion: 'Error en el cliente',
    })

    expect(factura.motivoAnulacion).toBe('Error en el cliente')
  })
})

describe('tabla numeracion_facturas', () => {
  it('da números consecutivos aunque una emisión se deshaga', async () => {
    const db = baseDePruebas()
    const primero = await siguienteNumero(db)
    await expect(
      db.transaction(async (tx) => {
        await siguienteNumero(tx)
        throw new Error('falla la emisión')
      }),
    ).rejects.toThrow('falla la emisión')

    expect([primero, await siguienteNumero(db)]).toEqual([1, 2])
  })

  it('no repite ni salta números con emisiones simultáneas', async () => {
    const db = baseDePruebas()

    const numeros = await Promise.all(
      Array.from({ length: 5 }, () => db.transaction((tx) => siguienteNumero(tx))),
    )

    expect(numeros.toSorted((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
  })

  it('admite una sola fila', async () => {
    const escritura = baseDePruebas().insert(numeracionFacturas).values({ id: 2, ultimoNumero: 1 })

    expect(await errorDeBase(escritura)).toEqual({
      codigo: '23514',
      restriccion: 'numeracion_facturas_fila_unica',
    })
  })
})

describe('tabla lineas_factura', () => {
  async function crearLineaFactura(datos: Partial<typeof lineasFactura.$inferInsert> = {}) {
    const [{ id: facturaId }, { id: lineaAlquilerId }] = await Promise.all([
      crearFactura(),
      crearLinea(),
    ])
    const [fila] = await baseDePruebas()
      .insert(lineasFactura)
      .values({
        facturaId,
        lineaAlquilerId,
        descripcion: 'EXC-1 Excavadora CAT 320',
        dias: 10,
        tarifaDiaria: '1500.00',
        cargoPorRetraso: '3000.00',
        importe: '18000.00',
        ...datos,
      })
      .returning()
    return fila
  }

  it('guarda la línea con un importe igual a días × tarifa + cargo', async () => {
    expect(await crearLineaFactura()).toMatchObject({ importe: '18000.00' })
  })

  it('factura una línea de alquiler una sola vez', async () => {
    const { lineaAlquilerId } = await crearLineaFactura()

    expect(await errorDeBase(crearLineaFactura({ lineaAlquilerId }))).toEqual({
      codigo: '23505',
      restriccion: 'lineas_factura_linea_alquiler_id_unique',
    })
  })

  it.each([
    ['un importe que no cuadra', { importe: '18000.01' }, 'lineas_factura_importe_cuadra'],
    ['0 días', { dias: 0, importe: '3000.00' }, 'lineas_factura_dias_positivos'],
  ] as const)('rechaza %s', async (_caso, datos, restriccion) => {
    expect(await errorDeBase(crearLineaFactura(datos))).toEqual({ codigo: '23514', restriccion })
  })
})

describe('tabla pagos', () => {
  it.each([
    ['0', '0.00'],
    ['negativo', '-100.00'],
  ])('rechaza un monto %s', async (_caso, monto) => {
    const { id: facturaId, emitidaPor: registradoPor } = await crearFactura()
    const escritura = baseDePruebas()
      .insert(pagos)
      .values({ facturaId, fecha: '2027-03-12', monto, metodo: 'efectivo', registradoPor })

    expect(await errorDeBase(escritura)).toEqual({
      codigo: '23514',
      restriccion: 'pagos_monto_positivo',
    })
  })

  it('guarda varios pagos parciales de una factura', async () => {
    const { id: facturaId, emitidaPor: registradoPor } = await crearFactura()

    const filas = await baseDePruebas()
      .insert(pagos)
      .values([
        { facturaId, fecha: '2027-03-12', monto: '5000.00', metodo: 'efectivo', registradoPor },
        {
          facturaId,
          fecha: '2027-03-20',
          monto: '6500.00',
          metodo: 'transferencia',
          registradoPor,
        },
      ])
      .returning()

    expect(filas).toHaveLength(2)
  })
})

describe('tabla tasas_isv', () => {
  it('guarda la tasa con 4 decimales y quién la fijó', async () => {
    const { id: registradaPor } = await crearPersonal({ rol: 'admin' })

    expect(await crearTasaIsv({ tasa: '0.15', registradaPor })).toMatchObject({
      tasa: '0.1500',
      registradaPor,
    })
  })

  it.each([
    ['mayor que 1', '1.0001'],
    ['negativa', '-0.0100'],
  ])('rechaza una tasa %s', async (_caso, tasa) => {
    expect(await errorDeBase(crearTasaIsv({ tasa }))).toEqual({
      codigo: '23514',
      restriccion: 'tasas_isv_tasa_valida',
    })
  })
})
