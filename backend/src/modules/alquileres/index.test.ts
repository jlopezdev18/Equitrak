// Interfaz que usarán notificaciones y reportes (docs/alquileres.md).
import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearAlquiler, crearLinea } from '../../test/datos-de-prueba.ts'
import { lineasQueVencenManana, lineasVencidas } from './index.ts'

/** Hoy en Tegucigalpa en las pruebas que lo fijan. */
const hoy = '2027-03-12'

/** Línea entregada de su propio alquiler, del día `fechaInicio` al `fechaFin`. */
async function lineaEntregada(fechaFin: string, fechaInicio = '2027-02-01') {
  const alquiler = await crearAlquiler()
  const linea = await crearLinea({
    alquilerId: alquiler.id,
    estado: 'entregada',
    fechaEntrega: fechaInicio,
    fechaInicio,
    fechaFin,
  })
  return {
    id: linea.id,
    alquilerId: alquiler.id,
    clienteId: alquiler.clienteId,
    equipoId: linea.equipoId,
    obra: alquiler.obra,
    fechaFin,
  }
}

/** Líneas que no cuentan: reservada y devuelta, ambas con la fecha de fin en `fechaFin`. */
async function lineasSinEntregar(fechaFin: string) {
  await crearLinea({ fechaInicio: '2027-02-01', fechaFin })
  await crearLinea({
    estado: 'devuelta',
    fechaInicio: '2027-02-01',
    fechaFin,
    fechaEntrega: '2027-02-01',
    fechaDevolucion: fechaFin,
    cargoPorRetraso: '0.00',
    devueltaConDanos: false,
  })
}

describe('lineasVencidas', () => {
  it('devuelve las líneas entregadas cuya fecha de fin ya pasó, con sus días de atraso', async () => {
    const vencidaAyer = await lineaEntregada('2027-03-11')
    const vencidaHaceDoce = await lineaEntregada('2027-02-28')
    await lineaEntregada('2027-03-12')
    await lineaEntregada('2027-03-20')
    await lineasSinEntregar('2027-03-05')

    expect(await lineasVencidas(baseDeLaApi(), hoy)).toEqual([
      { ...vencidaHaceDoce, diasDeAtraso: 12 },
      { ...vencidaAyer, diasDeAtraso: 1 },
    ])
  })

  it('sin día, usa hoy en Tegucigalpa', async () => {
    const hoyReal = hoyEnTegucigalpa()
    const inicio = sumarDias(hoyReal, -5)
    const vencida = await lineaEntregada(sumarDias(hoyReal, -1), inicio)
    await lineaEntregada(hoyReal, inicio)

    expect(await lineasVencidas(baseDeLaApi())).toEqual([{ ...vencida, diasDeAtraso: 1 }])
  })
})

describe('lineasQueVencenManana', () => {
  it('devuelve las líneas entregadas cuya fecha de fin es mañana', async () => {
    const manana = await lineaEntregada('2027-03-13')
    await lineaEntregada('2027-03-12')
    await lineaEntregada('2027-03-14')
    await lineaEntregada('2027-03-11')
    await lineasSinEntregar('2027-03-13')

    expect(await lineasQueVencenManana(baseDeLaApi(), hoy)).toEqual([manana])
  })

  it('sin día, usa hoy en Tegucigalpa', async () => {
    const hoyReal = hoyEnTegucigalpa()
    const manana = await lineaEntregada(sumarDias(hoyReal, 1), sumarDias(hoyReal, -5))

    expect(await lineasQueVencenManana(baseDeLaApi())).toEqual([manana])
  })
})
