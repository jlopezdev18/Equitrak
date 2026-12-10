// Equipos en mantenimiento y coste por mes (JOS-62): lo que mantenimiento
// exporta para el reporte de mantenimiento del admin.
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearOrden, crearPersonal } from '../../test/datos-de-prueba.ts'
import { costePorMes, equiposEnMantenimiento } from './index.ts'

/** Orden cerrada ese día con ese coste. */
async function cerrada(fechaCierre: string, costo: string) {
  const { id: cerradaPor } = await crearPersonal()
  return crearOrden({ fechaApertura: '2027-01-02', fechaCierre, costo, cerradaPor })
}

describe('equiposEnMantenimiento', () => {
  it('da cada orden abierta con sus días desde la apertura, de la más antigua a la más reciente', async () => {
    const reciente = await crearOrden({ tipo: 'preventiva', fechaApertura: '2027-03-11' })
    const antigua = await crearOrden({ tipo: 'correctiva', fechaApertura: '2027-03-02' })

    const enTaller = await equiposEnMantenimiento(baseDeLaApi(), '2027-03-12')

    expect(enTaller).toEqual([
      {
        ordenId: antigua.id,
        equipoId: antigua.equipoId,
        tipo: 'correctiva',
        fechaApertura: '2027-03-02',
        diasEnMantenimiento: 10,
      },
      {
        ordenId: reciente.id,
        equipoId: reciente.equipoId,
        tipo: 'preventiva',
        fechaApertura: '2027-03-11',
        diasEnMantenimiento: 1,
      },
    ])
  })

  it('no da las órdenes cerradas, y una abierta hoy lleva 0 días', async () => {
    await cerrada('2027-03-05', '800.00')
    const deHoy = await crearOrden({ fechaApertura: '2027-03-12' })

    expect(await equiposEnMantenimiento(baseDeLaApi(), '2027-03-12')).toEqual([
      expect.objectContaining({ ordenId: deHoy.id, diasEnMantenimiento: 0 }),
    ])
  })
})

describe('costePorMes', () => {
  it('suma el coste de las órdenes cerradas en cada mes del rango, con ceros si no hubo', async () => {
    await cerrada('2027-02-01', '1200.50')
    await cerrada('2027-02-28', '799.50')
    await cerrada('2027-01-31', '5000.00')
    await cerrada('2027-04-01', '5000.00')
    // Una orden abierta con un coste anotado aún no cuenta: el coste final se fija al cerrarla.
    await crearOrden({ fechaApertura: '2027-02-10', costo: '300.00' })

    const costes = await costePorMes(baseDeLaApi(), { desde: '2027-02', hasta: '2027-03' })

    expect(costes).toEqual([
      { mes: '2027-02', ordenes: 2, coste: '2000.00' },
      { mes: '2027-03', ordenes: 0, coste: '0.00' },
    ])
  })
})
