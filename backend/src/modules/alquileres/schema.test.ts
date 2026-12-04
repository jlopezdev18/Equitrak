import { describe, expect, it } from 'vitest'
import {
  crearAlquiler,
  crearEquipo,
  crearLinea,
  crearPersonal,
  errorDeBase,
} from '../../test/datos-de-prueba.ts'

/** Línea devuelta dos días tarde, en buen estado. */
const devuelta = {
  estado: 'devuelta',
  fechaEntrega: '2027-03-01',
  fechaDevolucion: '2027-03-12',
  cargoPorRetraso: '3000.00',
  devueltaConDanos: false,
} as const

describe('tabla alquileres', () => {
  it('crea el alquiler sin cancelar', async () => {
    expect(await crearAlquiler()).toMatchObject({ canceladoEn: null, canceladoPor: null })
  })

  it('guarda la cancelación con su fecha y su autor', async () => {
    const { id: canceladoPor } = await crearPersonal()

    const alquiler = await crearAlquiler({ canceladoEn: new Date(), canceladoPor })

    expect(alquiler.canceladoPor).toBe(canceladoPor)
  })

  it('rechaza una cancelación sin autor', async () => {
    expect(await errorDeBase(crearAlquiler({ canceladoEn: new Date() }))).toEqual({
      codigo: '23514',
      restriccion: 'alquileres_cancelacion_completa',
    })
  })
})

describe('tabla lineas_alquiler', () => {
  it('crea la línea reservada, sin entrega ni devolución', async () => {
    expect(await crearLinea()).toMatchObject({
      estado: 'reservada',
      fechaEntrega: null,
      fechaDevolucion: null,
      cargoPorRetraso: null,
      devueltaConDanos: null,
    })
  })

  it('acepta una línea de un solo día', async () => {
    const linea = await crearLinea({ fechaInicio: '2027-03-05', fechaFin: '2027-03-05' })

    expect(linea.fechaFin).toBe('2027-03-05')
  })

  it('rechaza una fecha de fin anterior a la de inicio', async () => {
    const escritura = crearLinea({ fechaInicio: '2027-03-10', fechaFin: '2027-03-09' })

    expect(await errorDeBase(escritura)).toEqual({
      codigo: '23514',
      restriccion: 'lineas_alquiler_fechas_ordenadas',
    })
  })

  it('rechaza una tarifa diaria de 0', async () => {
    expect(await errorDeBase(crearLinea({ tarifaDiaria: '0' }))).toEqual({
      codigo: '23514',
      restriccion: 'lineas_alquiler_tarifa_positiva',
    })
  })

  it.each([
    ['entregada sin fecha de entrega', { estado: 'entregada' }],
    ['reservada con fecha de entrega', { fechaEntrega: '2027-03-01' }],
  ] as const)('rechaza una línea %s', async (_caso, datos) => {
    expect(await errorDeBase(crearLinea(datos))).toEqual({
      codigo: '23514',
      restriccion: 'lineas_alquiler_entrega_coherente',
    })
  })

  it('guarda la devolución con su fecha, su cargo y su condición', async () => {
    expect(await crearLinea(devuelta)).toMatchObject({ cargoPorRetraso: '3000.00' })
  })

  it.each([
    ['devuelta sin cargo', { ...devuelta, cargoPorRetraso: null }],
    ['devuelta sin condición', { ...devuelta, devueltaConDanos: null }],
    [
      'entregada con cargo',
      { estado: 'entregada', fechaEntrega: '2027-03-01', cargoPorRetraso: '0.00' },
    ],
  ] as const)('rechaza una línea %s', async (_caso, datos) => {
    expect(await errorDeBase(crearLinea(datos))).toEqual({
      codigo: '23514',
      restriccion: 'lineas_alquiler_devolucion_coherente',
    })
  })

  it('rechaza una devolución anterior a la entrega', async () => {
    const escritura = crearLinea({ ...devuelta, fechaDevolucion: '2027-02-28' })

    expect(await errorDeBase(escritura)).toEqual({
      codigo: '23514',
      restriccion: 'lineas_alquiler_devolucion_posterior',
    })
  })

  it('rechaza un cargo por retraso negativo', async () => {
    expect(await errorDeBase(crearLinea({ ...devuelta, cargoPorRetraso: '-1.00' }))).toEqual({
      codigo: '23514',
      restriccion: 'lineas_alquiler_cargo_no_negativo',
    })
  })
})

describe('restricción contra solapes (ADR 0004)', () => {
  it.each([
    ['las mismas fechas', '2027-03-01', '2027-03-10'],
    ['un día en común al final', '2027-03-10', '2027-03-15'],
    ['un día en común al inicio', '2027-02-20', '2027-03-01'],
    ['fechas contenidas', '2027-03-04', '2027-03-06'],
  ])('rechaza otra línea activa del mismo equipo con %s', async (_caso, fechaInicio, fechaFin) => {
    const { equipoId } = await crearLinea()

    expect(await errorDeBase(crearLinea({ equipoId, fechaInicio, fechaFin }))).toEqual({
      codigo: '23P01',
      restriccion: 'lineas_alquiler_sin_solapes',
    })
  })

  it('rechaza el solape también contra una línea entregada', async () => {
    const { equipoId } = await crearLinea({ estado: 'entregada', fechaEntrega: '2027-03-01' })

    expect(await errorDeBase(crearLinea({ equipoId }))).toMatchObject({ codigo: '23P01' })
  })

  it('acepta una línea del mismo equipo que empieza al día siguiente', async () => {
    const { equipoId } = await crearLinea()

    const siguiente = await crearLinea({
      equipoId,
      fechaInicio: '2027-03-11',
      fechaFin: '2027-03-12',
    })

    expect(siguiente.equipoId).toBe(equipoId)
  })

  it('acepta las mismas fechas para otro equipo', async () => {
    await crearLinea()

    expect(await crearLinea()).toMatchObject({ estado: 'reservada' })
  })

  it.each([
    ['cancelada', { estado: 'cancelada' }],
    ['devuelta', devuelta],
  ] as const)('una línea %s no bloquea sus fechas', async (_caso, datos) => {
    const { equipoId } = await crearLinea(datos)

    expect(await crearLinea({ equipoId })).toMatchObject({ estado: 'reservada' })
  })

  it('dos reservas simultáneas del mismo equipo y fechas crean una sola línea', async () => {
    const { id: equipoId } = await crearEquipo()
    const [alquilerA, alquilerB] = await Promise.all([crearAlquiler(), crearAlquiler()])

    const resultados = await Promise.allSettled([
      crearLinea({ equipoId, alquilerId: alquilerA.id }),
      crearLinea({ equipoId, alquilerId: alquilerB.id }),
    ])

    expect(resultados.map(({ status }) => status).toSorted()).toEqual(['fulfilled', 'rejected'])
  })
})
