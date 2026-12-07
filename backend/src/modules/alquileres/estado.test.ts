import { describe, expect, it } from 'vitest'
import { estadoDelAlquiler } from './estado.ts'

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
