// Entregas y devoluciones previstas (docs/dashboard.md): lo que exporta index.ts
// para el trabajo del día del dashboard.
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearAlquiler, crearLinea } from '../../test/datos-de-prueba.ts'
import { devolucionesPrevistas, entregasPrevistas } from './index.ts'

/** Hoy y mañana en Tegucigalpa en estas pruebas. */
const hoy = '2027-03-12'
const manana = '2027-03-13'

type DatosLinea = NonNullable<Parameters<typeof crearLinea>[0]>

/** Línea de su propio alquiler, como la devuelven las consultas. */
async function linea(datos: DatosLinea) {
  const alquiler = await crearAlquiler({ obra: `Obra ${datos.fechaInicio}-${datos.fechaFin}` })
  const fila = await crearLinea({ ...datos, alquilerId: alquiler.id })
  return {
    id: fila.id,
    alquilerId: alquiler.id,
    clienteId: alquiler.clienteId,
    equipoId: fila.equipoId,
    obra: alquiler.obra,
    fechaInicio: fila.fechaInicio,
    fechaFin: fila.fechaFin,
  }
}

const entregada = (fechaInicio: string, fechaFin: string) =>
  ({ estado: 'entregada', fechaInicio, fechaFin, fechaEntrega: fechaInicio }) as const

const devuelta = (fechaInicio: string, fechaFin: string) =>
  ({
    estado: 'devuelta',
    fechaInicio,
    fechaFin,
    fechaEntrega: fechaInicio,
    fechaDevolucion: fechaFin,
    cargoPorRetraso: '0.00',
    devueltaConDanos: false,
  }) as const

describe('entregasPrevistas', () => {
  it('devuelve las líneas reservadas que empiezan en el rango, de la que empieza antes a la que empieza después', async () => {
    const deManana = await linea({ fechaInicio: manana, fechaFin: '2027-03-20' })
    const deHoy = await linea({ fechaInicio: hoy, fechaFin: '2027-03-15' })
    // Empezó ayer sin entregarse, empieza pasado mañana, ya se entregó o se canceló.
    await linea({ fechaInicio: '2027-03-11', fechaFin: '2027-03-15' })
    await linea({ fechaInicio: '2027-03-14', fechaFin: '2027-03-15' })
    await linea(entregada(hoy, '2027-03-15'))
    await linea({ estado: 'cancelada', fechaInicio: hoy, fechaFin: '2027-03-15' })

    expect(await entregasPrevistas(baseDeLaApi(), hoy, manana)).toEqual([deHoy, deManana])
  })

  it('sin líneas en el rango, devuelve una lista vacía', async () => {
    expect(await entregasPrevistas(baseDeLaApi(), hoy, manana)).toEqual([])
  })
})

describe('devolucionesPrevistas', () => {
  it('devuelve las líneas entregadas que terminan en el rango, de la que termina antes a la que termina después', async () => {
    const deManana = await linea(entregada('2027-03-01', manana))
    const deHoy = await linea(entregada('2027-03-05', hoy))
    // Vencida ayer, termina pasado mañana, sin entregar o ya devuelta.
    await linea(entregada('2027-03-01', '2027-03-11'))
    await linea(entregada('2027-03-01', '2027-03-14'))
    await linea({ fechaInicio: '2027-03-10', fechaFin: hoy })
    await linea(devuelta('2027-03-01', hoy))

    expect(await devolucionesPrevistas(baseDeLaApi(), hoy, manana)).toEqual([deHoy, deManana])
  })

  it('sin líneas en el rango, devuelve una lista vacía', async () => {
    expect(await devolucionesPrevistas(baseDeLaApi(), hoy, manana)).toEqual([])
  })
})
