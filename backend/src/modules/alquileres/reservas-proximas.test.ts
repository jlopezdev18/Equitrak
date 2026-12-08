// Reservas próximas de un equipo (JOS-54, ADR 0008): las que puede afectar una
// orden de mantenimiento. Mantenimiento las pide por index.ts.
import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { describe, expect, it } from 'vitest'
import { baseDeLaApi } from '../../test/base-de-pruebas.ts'
import { crearAlquiler, crearEquipo, crearLinea } from '../../test/datos-de-prueba.ts'
import { reservasProximas } from './index.ts'

/** Hoy en Tegucigalpa en las pruebas que lo fijan. */
const hoy = '2027-03-12'

describe('reservasProximas', () => {
  it('devuelve cada línea reservada que termina hoy o después, con su alquiler y sus fechas', async () => {
    const equipo = await crearEquipo()
    const pinos = await crearAlquiler({ obra: 'Residencial Los Pinos' })
    const puente = await crearAlquiler({ obra: 'Puente Choluteca' })
    await crearLinea({
      alquilerId: puente.id,
      equipoId: equipo.id,
      fechaInicio: '2027-03-20',
      fechaFin: '2027-03-25',
    })
    // Empezó sin entregarse y termina hoy: sigue reservada.
    await crearLinea({
      alquilerId: pinos.id,
      equipoId: equipo.id,
      fechaInicio: '2027-03-10',
      fechaFin: '2027-03-12',
    })

    expect(await reservasProximas(baseDeLaApi(), equipo.id, hoy)).toEqual([
      {
        alquilerId: pinos.id,
        obra: 'Residencial Los Pinos',
        fechaInicio: '2027-03-10',
        fechaFin: '2027-03-12',
      },
      {
        alquilerId: puente.id,
        obra: 'Puente Choluteca',
        fechaInicio: '2027-03-20',
        fechaFin: '2027-03-25',
      },
    ])
  })

  it('no cuenta las líneas que ya terminaron, las de otros equipos ni las que no están reservadas', async () => {
    const equipo = await crearEquipo()
    await crearLinea({ equipoId: equipo.id, fechaInicio: '2027-03-01', fechaFin: '2027-03-11' })
    await crearLinea({ fechaInicio: '2027-03-20', fechaFin: '2027-03-25' })
    await crearLinea({
      equipoId: equipo.id,
      estado: 'cancelada',
      fechaInicio: '2027-03-14',
      fechaFin: '2027-03-15',
    })
    await crearLinea({
      equipoId: equipo.id,
      estado: 'entregada',
      fechaEntrega: '2027-03-16',
      fechaInicio: '2027-03-16',
      fechaFin: '2027-03-17',
    })
    await crearLinea({
      equipoId: equipo.id,
      estado: 'devuelta',
      fechaEntrega: '2027-03-18',
      fechaDevolucion: '2027-03-19',
      cargoPorRetraso: '0.00',
      devueltaConDanos: false,
      fechaInicio: '2027-03-18',
      fechaFin: '2027-03-19',
    })

    expect(await reservasProximas(baseDeLaApi(), equipo.id, hoy)).toEqual([])
  })

  it('sin día, usa hoy en Tegucigalpa', async () => {
    const equipo = await crearEquipo()
    const hoyReal = hoyEnTegucigalpa()
    await crearLinea({
      equipoId: equipo.id,
      fechaInicio: sumarDias(hoyReal, -3),
      fechaFin: sumarDias(hoyReal, -1),
    })
    const proxima = await crearLinea({
      equipoId: equipo.id,
      fechaInicio: sumarDias(hoyReal, 2),
      fechaFin: sumarDias(hoyReal, 4),
    })

    expect(await reservasProximas(baseDeLaApi(), equipo.id)).toMatchObject([
      { alquilerId: proxima.alquilerId, fechaInicio: sumarDias(hoyReal, 2) },
    ])
  })
})
