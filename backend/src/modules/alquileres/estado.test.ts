import { describe, expect, it } from 'vitest'
import { cargoPorRetraso, diasDeAtraso, estadoDelAlquiler, estaVencido } from './estado.ts'

describe('estadoDelAlquiler (ADR 0013)', () => {
  it.each([
    ['reservado', 'todas sus líneas están reservadas', ['reservada', 'reservada']],
    ['entregado', 'se entregó la primera línea', ['entregada', 'reservada']],
    ['entregado', 'una línea volvió y otra sigue en la obra', ['devuelta', 'entregada']],
    ['entregado', 'una línea volvió y otra aún no sale', ['devuelta', 'reservada']],
    ['devuelto', 'volvieron todas sus líneas', ['devuelta', 'devuelta']],
  ] as const)('es %s cuando %s', (estado, _caso, lineas) => {
    expect(estadoDelAlquiler({ canceladoEn: null, lineas })).toBe(estado)
  })

  it('es cancelado si se canceló, sean cuales sean sus líneas', () => {
    expect(estadoDelAlquiler({ canceladoEn: new Date(), lineas: ['cancelada', 'cancelada'] })).toBe(
      'cancelado',
    )
  })
})

/** Hoy en Tegucigalpa en las pruebas de vencimiento. */
const hoy = '2027-03-12'

describe('diasDeAtraso', () => {
  it.each([
    [1, 'entregada cuya fecha de fin fue ayer', 'entregada', '2027-03-11'],
    [12, 'entregada que terminó hace 12 días, en el mes anterior', 'entregada', '2027-02-28'],
    [0, 'entregada que termina hoy', 'entregada', '2027-03-12'],
    [0, 'entregada que termina después', 'entregada', '2027-03-20'],
    [0, 'reservada cuya fecha de fin ya pasó', 'reservada', '2027-03-01'],
    [0, 'devuelta', 'devuelta', '2027-03-01'],
    [0, 'cancelada', 'cancelada', '2027-03-01'],
  ] as const)('son %i para una línea %s', (dias, _caso, estado, fechaFin) => {
    expect(diasDeAtraso({ estado, fechaFin }, hoy)).toBe(dias)
  })
})

describe('cargoPorRetraso (CONTEXT.md, Cargo por retraso)', () => {
  const linea = { estado: 'entregada', fechaFin: '2027-03-12', tarifaDiaria: '1500.00' } as const

  it.each([
    ['0.00', 'se devuelve antes de su fecha de fin', '2027-03-10'],
    ['0.00', 'se devuelve el mismo día de su fecha de fin', '2027-03-12'],
    ['1500.00', 'se devuelve un día después', '2027-03-13'],
    ['4500.00', 'se devuelve 3 días tarde', '2027-03-15'],
  ] as const)('es L %s si la línea %s', (cargo, _caso, fechaDevolucion) => {
    expect(cargoPorRetraso(linea, fechaDevolucion)).toBe(cargo)
  })

  it('cuenta los días de atraso a través del cambio de mes', () => {
    const deFebrero = { ...linea, fechaFin: '2027-02-27', tarifaDiaria: '850.25' }

    // Del 27 de febrero al 2 de marzo de 2027 hay 3 días de atraso.
    expect(cargoPorRetraso(deFebrero, '2027-03-02')).toBe('2550.75')
  })
})

describe('estaVencido (CONTEXT.md, Alquiler vencido)', () => {
  it('está vencido si una línea entregada pasó su fecha de fin sin devolverse', () => {
    const lineas = [
      { estado: 'devuelta', fechaFin: '2027-03-01' },
      { estado: 'entregada', fechaFin: '2027-03-11' },
    ] as const

    expect(estaVencido(lineas, hoy)).toBe(true)
  })

  it.each([
    [
      'sus líneas entregadas terminan hoy o después',
      [
        { estado: 'entregada', fechaFin: '2027-03-12' },
        { estado: 'entregada', fechaFin: '2027-03-15' },
      ],
    ],
    [
      'la línea que pasó su fecha de fin ya volvió',
      [{ estado: 'devuelta', fechaFin: '2027-03-01' }],
    ],
    [
      'la línea que pasó su fecha de fin nunca se entregó',
      [{ estado: 'reservada', fechaFin: '2027-03-01' }],
    ],
    ['se canceló', [{ estado: 'cancelada', fechaFin: '2027-03-01' }]],
  ] as const)('no está vencido si %s', (_caso, lineas) => {
    expect(estaVencido(lineas, hoy)).toBe(false)
  })
})
