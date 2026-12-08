// Emisión de la factura (JOS-53, ADR 0013): alquileres la pide dentro de la
// transacción que registra la devolución de la última línea.
import { hoyEnTegucigalpa } from '@equitrak/shared'
import { sql } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { baseDeLaApi, baseDePruebas } from '../../test/base-de-pruebas.ts'
import {
  crearAlquiler,
  crearLinea,
  crearPersonal,
  crearTasaIsv,
} from '../../test/datos-de-prueba.ts'
import { emitirFactura, type LineaDevuelta } from './emision.ts'
import { facturasGuardadas, lineasDeLaFactura } from './testing.ts'

/** Alquiler con dos líneas del 1 al 10 de marzo: una a L 1,500.00 con L 3,000.00 de cargo y otra a L 850.50 por 3 días. */
async function alquilerDevuelto() {
  const alquiler = await crearAlquiler()
  const primera = await crearLinea({ alquilerId: alquiler.id })
  const segunda = await crearLinea({
    alquilerId: alquiler.id,
    fechaInicio: '2027-03-05',
    fechaFin: '2027-03-07',
    tarifaDiaria: '850.50',
  })
  const lineas: LineaDevuelta[] = [
    {
      lineaAlquilerId: primera.id,
      descripcion: 'EXC-001 Excavadora CAT 320',
      fechaInicio: '2027-03-01',
      fechaFin: '2027-03-10',
      tarifaDiaria: '1500.00',
      cargoPorRetraso: '3000.00',
    },
    {
      lineaAlquilerId: segunda.id,
      descripcion: 'COM-001 Rodo compactador',
      fechaInicio: '2027-03-05',
      fechaFin: '2027-03-07',
      tarifaDiaria: '850.50',
      cargoPorRetraso: '0.00',
    },
  ]
  return { alquiler, lineas }
}

/** Emite con el rol de la API, en una transacción como la de la devolución. */
function emitir(
  alquiler: { id: number; clienteId: number },
  lineas: LineaDevuelta[],
  emitidaPor: number,
) {
  return baseDeLaApi().transaction((tx) => emitirFactura(tx, alquiler, lineas, emitidaPor))
}

describe('emitirFactura', () => {
  it('guarda la factura con su número, sus importes y la tasa vigente, y la devuelve', async () => {
    const { alquiler, lineas } = await alquilerDevuelto()
    const { id: emitidaPor } = await crearPersonal()

    const factura = await emitir(alquiler, lineas, emitidaPor)

    const [guardada] = await facturasGuardadas()
    expect(factura).toEqual({ id: guardada.id, numero: 'EQ-000001', total: '23634.23' })
    expect(guardada).toMatchObject({
      numero: 1,
      alquilerId: alquiler.id,
      clienteId: alquiler.clienteId,
      fechaEmision: hoyEnTegucigalpa(),
      subtotal: '20551.50',
      tasaIsv: '0.1500',
      isv: '3082.73',
      total: '23634.23',
      emitidaPor,
      anuladaEn: null,
    })
  })

  it('copia cada línea con sus días, su tarifa diaria, su cargo por retraso y su importe', async () => {
    const { alquiler, lineas } = await alquilerDevuelto()
    const { id: emitidaPor } = await crearPersonal()

    const { id } = await emitir(alquiler, lineas, emitidaPor)

    expect(await lineasDeLaFactura(id)).toEqual([
      expect.objectContaining({
        lineaAlquilerId: lineas[0].lineaAlquilerId,
        descripcion: 'EXC-001 Excavadora CAT 320',
        dias: 10,
        tarifaDiaria: '1500.00',
        cargoPorRetraso: '3000.00',
        importe: '18000.00',
      }),
      expect.objectContaining({
        lineaAlquilerId: lineas[1].lineaAlquilerId,
        descripcion: 'COM-001 Rodo compactador',
        dias: 3,
        tarifaDiaria: '850.50',
        cargoPorRetraso: '0.00',
        importe: '2551.50',
      }),
    ])
  })

  it('aplica la última tasa que fijó el admin', async () => {
    await crearTasaIsv({ tasa: '0.1800' })
    const { alquiler, lineas } = await alquilerDevuelto()
    const { id: emitidaPor } = await crearPersonal()

    await emitir(alquiler, lineas, emitidaPor)

    expect(await facturasGuardadas()).toEqual([
      expect.objectContaining({ tasaIsv: '0.1800', isv: '3699.27', total: '24250.77' }),
    ])
  })

  it('cambiar la tasa después no modifica la factura emitida', async () => {
    const { alquiler, lineas } = await alquilerDevuelto()
    const { id: emitidaPor } = await crearPersonal()
    await emitir(alquiler, lineas, emitidaPor)

    await crearTasaIsv({ tasa: '0.1800' })

    expect(await facturasGuardadas()).toEqual([
      expect.objectContaining({ tasaIsv: '0.1500', isv: '3082.73', total: '23634.23' }),
    ])
  })

  it('numera las facturas de forma consecutiva', async () => {
    const { id: emitidaPor } = await crearPersonal()
    const primero = await alquilerDevuelto()
    const segundo = await alquilerDevuelto()

    const numeros = [
      (await emitir(primero.alquiler, primero.lineas, emitidaPor)).numero,
      (await emitir(segundo.alquiler, segundo.lineas, emitidaPor)).numero,
    ]

    expect(numeros).toEqual(['EQ-000001', 'EQ-000002'])
  })

  it('si la transacción falla, no queda la factura ni se gasta su número', async () => {
    const { id: emitidaPor } = await crearPersonal()
    const primero = await alquilerDevuelto()
    const segundo = await alquilerDevuelto()

    await expect(
      baseDeLaApi().transaction(async (tx) => {
        await emitirFactura(tx, primero.alquiler, primero.lineas, emitidaPor)
        throw new Error('falla la devolución')
      }),
    ).rejects.toThrow('falla la devolución')
    const factura = await emitir(segundo.alquiler, segundo.lineas, emitidaPor)

    expect(factura.numero).toBe('EQ-000001')
    expect(await facturasGuardadas()).toHaveLength(1)
    const { rows } = await baseDePruebas().execute(
      sql`select count(*)::int as n from lineas_factura`,
    )
    expect(rows).toEqual([{ n: 2 }])
  })
})
