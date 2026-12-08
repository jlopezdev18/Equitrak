// Días alquilados por equipo (JOS-61): lo que alquileres da al reporte de
// utilización por index.ts.
import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearEquipo, crearLinea } from '../../test/datos-de-prueba.ts'
import { diasAlquiladosPorEquipo } from './index.ts'

/** Hoy en Tegucigalpa en las pruebas que lo fijan. */
const hoy = '2027-04-15'

const marzo = { desde: '2027-03-01', hasta: '2027-03-30' }

/** Línea devuelta del equipo: salió el día `entrega` y volvió el día `devolucion`. */
function lineaDevuelta(equipoId: number, entrega: string, devolucion: string) {
  return crearLinea({
    equipoId,
    estado: 'devuelta',
    fechaInicio: entrega,
    fechaFin: devolucion,
    fechaEntrega: entrega,
    fechaDevolucion: devolucion,
    cargoPorRetraso: '0.00',
    devueltaConDanos: false,
  })
}

/** Línea entregada del equipo que aún no vuelve. */
function lineaEntregada(equipoId: number, entrega: string, fechaFin = entrega) {
  return crearLinea({
    equipoId,
    estado: 'entregada',
    fechaInicio: entrega,
    fechaFin,
    fechaEntrega: entrega,
  })
}

describe('diasAlquiladosPorEquipo', () => {
  it('cuenta los días de la entrega a la devolución, ambos incluidos', async () => {
    const { id } = await crearEquipo()
    await lineaDevuelta(id, '2027-03-01', '2027-03-15')

    expect(await diasAlquiladosPorEquipo(baseDeLaApi(), marzo, hoy)).toEqual(new Map([[id, 15]]))
  })

  it('no cuenta los días de las líneas reservadas ni de las canceladas', async () => {
    const { id } = await crearEquipo()
    await crearLinea({ equipoId: id, fechaInicio: '2027-03-01', fechaFin: '2027-03-10' })
    await crearLinea({
      equipoId: id,
      estado: 'cancelada',
      fechaInicio: '2027-03-11',
      fechaFin: '2027-03-20',
    })

    expect(await diasAlquiladosPorEquipo(baseDeLaApi(), marzo, hoy)).toEqual(new Map())
  })

  it('solo cuenta los días dentro del rango de un alquiler que empieza antes o termina después', async () => {
    const antes = await crearEquipo()
    const despues = await crearEquipo()
    const fuera = await crearEquipo()
    await lineaDevuelta(antes.id, '2027-02-20', '2027-03-05')
    await lineaDevuelta(despues.id, '2027-03-26', '2027-04-02')
    await lineaDevuelta(fuera.id, '2027-02-01', '2027-02-28')

    expect(await diasAlquiladosPorEquipo(baseDeLaApi(), marzo, hoy)).toEqual(
      new Map([
        [antes.id, 5],
        [despues.id, 5],
      ]),
    )
  })

  it('cuenta hasta hoy una línea que sigue fuera, aunque su fecha de fin ya pasó', async () => {
    const { id } = await crearEquipo()
    await lineaEntregada(id, '2027-04-11', '2027-04-12')

    const dias = await diasAlquiladosPorEquipo(
      baseDeLaApi(),
      { desde: '2027-04-01', hasta: hoy },
      hoy,
    )

    expect(dias).toEqual(new Map([[id, 5]]))
  })

  it('cuenta una sola vez el día en que el equipo vuelve y sale en otra línea', async () => {
    const { id } = await crearEquipo()
    await lineaDevuelta(id, '2027-03-01', '2027-03-10')
    await lineaDevuelta(id, '2027-03-10', '2027-03-12')

    expect(await diasAlquiladosPorEquipo(baseDeLaApi(), marzo, hoy)).toEqual(new Map([[id, 12]]))
  })

  it('sin día, cuenta hasta hoy en Tegucigalpa', async () => {
    const { id } = await crearEquipo()
    const hoyReal = hoyEnTegucigalpa()
    await lineaEntregada(id, sumarDias(hoyReal, -2))

    const dias = await diasAlquiladosPorEquipo(baseDeLaApi(), {
      desde: sumarDias(hoyReal, -9),
      hasta: hoyReal,
    })

    expect(dias).toEqual(new Map([[id, 3]]))
  })
})
