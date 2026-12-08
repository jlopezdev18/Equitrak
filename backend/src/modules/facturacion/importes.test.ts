import { describe, expect, it } from 'vitest'
import { importesDeFactura, type LineaAFacturar } from './importes.ts'

/** Línea de 10 días a L 1,500.00 sin cargo por retraso, salvo que se indique otra cosa. */
function linea(datos: Partial<LineaAFacturar> = {}): LineaAFacturar {
  return {
    fechaInicio: '2027-03-01',
    fechaFin: '2027-03-10',
    tarifaDiaria: '1500.00',
    cargoPorRetraso: '0.00',
    ...datos,
  }
}

describe('importesDeFactura', () => {
  it('cobra cada línea por sus días, ambas fechas incluidas, más su cargo por retraso', () => {
    const { lineas } = importesDeFactura([linea({ cargoPorRetraso: '3000.00' })], '0.1500')

    expect(lineas).toEqual([expect.objectContaining({ dias: 10, importe: '18000.00' })])
  })

  it('cobra 1 día a una línea que empieza y termina el mismo día', () => {
    const { lineas } = importesDeFactura(
      [linea({ fechaInicio: '2027-03-01', fechaFin: '2027-03-01' })],
      '0.1500',
    )

    expect(lineas).toEqual([expect.objectContaining({ dias: 1, importe: '1500.00' })])
  })

  it('conserva los demás datos de cada línea', () => {
    const { lineas } = importesDeFactura([{ ...linea(), lineaAlquilerId: 7 }], '0.1500')

    expect(lineas[0].lineaAlquilerId).toBe(7)
  })

  it('suma las líneas en el subtotal y aplica el ISV sobre el subtotal', () => {
    const importes = importesDeFactura(
      [
        linea({ cargoPorRetraso: '3000.00' }),
        linea({ fechaInicio: '2027-03-05', fechaFin: '2027-03-07', tarifaDiaria: '850.50' }),
      ],
      '0.1500',
    )

    expect(importes).toMatchObject({ subtotal: '20551.50', isv: '3082.73', total: '23634.23' })
  })

  it('usa la tasa que recibe', () => {
    expect(importesDeFactura([linea()], '0.1800')).toMatchObject({
      subtotal: '15000.00',
      isv: '2700.00',
      total: '17700.00',
    })
  })

  it.each([
    ['0.10', '0.02', '0.12'],
    ['0.03', '0.00', '0.03'],
    ['33.33', '5.00', '38.33'],
  ])(
    'redondea el ISV de un subtotal de L %s a 2 decimales y el total cuadra',
    (subtotal, isv, total) => {
      const importes = importesDeFactura(
        [linea({ fechaInicio: '2027-03-01', fechaFin: '2027-03-01', tarifaDiaria: subtotal })],
        '0.1500',
      )

      expect(importes).toMatchObject({ subtotal, isv, total })
    },
  )
})
