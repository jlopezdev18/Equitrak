// Ingresos por mes (JOS-62): lo que facturación exporta para el reporte de
// ingresos del admin.
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearFactura, crearPersonal } from '../../test/datos-de-prueba.ts'
import { ingresosPorMes } from './index.ts'
import { agregarPago } from './testing.ts'

/** Mes sin facturas. */
const vacio = { facturas: 0, facturado: '0.00', isv: '0.00', cobrado: '0.00', saldo: '0.00' }

async function anulada(fechaEmision: string) {
  const { id: anuladaPor } = await crearPersonal({ rol: 'admin' })
  return crearFactura({
    fechaEmision,
    anuladaEn: new Date(),
    anuladaPor,
    motivoAnulacion: 'Emitida al cliente equivocado',
  })
}

describe('ingresosPorMes', () => {
  it('suma las facturas no anuladas de cada mes con lo cobrado y el saldo', async () => {
    const primera = await crearFactura({ fechaEmision: '2027-03-01' })
    await crearFactura({
      fechaEmision: '2027-03-31',
      subtotal: '2000.00',
      isv: '300.00',
      total: '2300.00',
    })
    await agregarPago({ facturaId: primera.id, monto: '5000.00' })
    // Un pago de un mes posterior cuenta en el mes de su factura.
    await agregarPago({ facturaId: primera.id, monto: '1500.50', fecha: '2027-04-02' })

    const ingresos = await ingresosPorMes(baseDeLaApi(), { desde: '2027-03', hasta: '2027-03' })

    expect(ingresos).toEqual([
      {
        mes: '2027-03',
        facturas: 2,
        facturado: '13800.00',
        isv: '1800.00',
        cobrado: '6500.50',
        saldo: '7299.50',
      },
    ])
  })

  it('no cuenta una factura anulada ni sus pagos', async () => {
    await crearFactura({ fechaEmision: '2027-03-12' })
    const deBaja = await anulada('2027-03-15')
    await agregarPago({ facturaId: deBaja.id, monto: '1000.00' })

    const [marzo] = await ingresosPorMes(baseDeLaApi(), { desde: '2027-03', hasta: '2027-03' })

    expect(marzo).toEqual({
      mes: '2027-03',
      facturas: 1,
      facturado: '11500.00',
      isv: '1500.00',
      cobrado: '0.00',
      saldo: '11500.00',
    })
  })

  it('da cada mes del rango, con ceros si no hubo facturas, y deja fuera los demás', async () => {
    await crearFactura({ fechaEmision: '2027-01-31' })
    await crearFactura({ fechaEmision: '2027-03-01' })
    await crearFactura({ fechaEmision: '2027-05-01' })
    await anulada('2027-04-10')

    const ingresos = await ingresosPorMes(baseDeLaApi(), { desde: '2027-02', hasta: '2027-04' })

    expect(ingresos).toEqual([
      { mes: '2027-02', ...vacio },
      expect.objectContaining({ mes: '2027-03', facturas: 1, facturado: '11500.00' }),
      { mes: '2027-04', ...vacio },
    ])
  })

  it('agrupa por el año y el mes, no solo por el mes', async () => {
    await crearFactura({ fechaEmision: '2026-12-31' })
    await crearFactura({ fechaEmision: '2027-12-01' })

    const ingresos = await ingresosPorMes(baseDeLaApi(), { desde: '2026-12', hasta: '2027-01' })

    expect(ingresos.map(({ mes, facturas }) => [mes, facturas])).toEqual([
      ['2026-12', 1],
      ['2027-01', 0],
    ])
  })
})
