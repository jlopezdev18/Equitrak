import { afterEach, describe, expect, it, vi } from 'vitest'
import { diasAbierta, pasaDelUmbral, textoDiasAbierta, UMBRAL_DE_DIAS_ABIERTA } from './formato.ts'

afterEach(() => {
  vi.useRealTimers()
})

describe('Días que lleva abierta una orden', () => {
  it('MAN-26: los cuenta desde fechaApertura hasta hoy en Tegucigalpa', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 13 de diciembre a las 20:00 en Tegucigalpa: en UTC ya es el 14.
    vi.setSystemTime(new Date('2026-12-14T02:00:00Z'))

    expect(diasAbierta({ fechaApertura: '2026-12-07', fechaCierre: null })).toBe(6)
    expect(diasAbierta({ fechaApertura: '2026-12-13', fechaCierre: null })).toBe(0)
    expect(diasAbierta({ fechaApertura: '2026-11-30', fechaCierre: null })).toBe(13)
  })

  it('MAN-26: en una orden cerrada, los cuenta hasta su cierre', () => {
    expect(
      diasAbierta({ fechaApertura: '2026-12-01', fechaCierre: '2026-12-03' }, '2026-12-13'),
    ).toBe(2)
  })

  it('MAN-27: pasa del umbral con más de 7 días', () => {
    expect(UMBRAL_DE_DIAS_ABIERTA).toBe(7)
    expect(pasaDelUmbral(7)).toBe(false)
    expect(pasaDelUmbral(8)).toBe(true)
  })

  it.each([
    [0, 'abierta', 'Abierta hoy'],
    [1, 'abierta', 'Abierta ayer'],
    [6, 'abierta', 'Abierta hace 6 días'],
    [0, 'cerrada', 'Cerrada el mismo día'],
    [1, 'cerrada', 'Estuvo abierta 1 día'],
    [2, 'cerrada', 'Estuvo abierta 2 días'],
  ] as const)('MAN-26: %i días en una orden %s se leen «%s»', (dias, estado, texto) => {
    expect(textoDiasAbierta(dias, estado)).toBe(texto)
  })
})
