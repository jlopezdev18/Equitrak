import { describe, expect, it } from 'vitest'
import { impuestoSobre, numeroDeFactura, porcentajeDeTasa, tasaIsvSchema } from './index.ts'

describe('impuestoSobre', () => {
  it.each([
    ['15 % de L 10,000.00', '10000.00', '0.1500', '1500.00'],
    ['una tasa escrita con menos decimales', '10000.00', '0.15', '1500.00'],
    ['otra tasa', '10000.00', '0.1800', '1800.00'],
    ['una tasa de 0', '500.00', '0', '0.00'],
    ['una tasa de 1', '500.00', '1', '500.00'],
  ])('calcula %s', (_caso, importe, tasa, impuesto) => {
    expect(impuestoSobre(importe, tasa)).toBe(impuesto)
  })

  it.each([
    ['hacia abajo bajo medio centavo', '1234.56', '185.18'],
    ['hacia arriba desde medio centavo', '0.10', '0.02'],
    ['a 0 lo que no llega a medio centavo', '0.03', '0.00'],
  ])('redondea a 2 decimales %s', (_caso, importe, impuesto) => {
    expect(impuestoSobre(importe, '0.1500')).toBe(impuesto)
  })

  it('no pierde centavos con importes grandes', () => {
    expect(impuestoSobre('99999999.99', '0.1500')).toBe('15000000.00')
  })
})

describe('numeroDeFactura', () => {
  it.each([
    [1, 'EQ-000001'],
    [123, 'EQ-000123'],
    [999999, 'EQ-999999'],
    [1234567, 'EQ-1234567'],
  ])('muestra el número %i como %s', (numero, texto) => {
    expect(numeroDeFactura(numero)).toBe(texto)
  })
})

describe('porcentajeDeTasa', () => {
  it.each([
    ['0.1500', '15'],
    ['0.1550', '15.5'],
    ['0.0725', '7.25'],
    ['1.0000', '100'],
    ['0.0000', '0'],
  ])('muestra la tasa %s como %s %%', (tasa, porcentaje) => {
    expect(porcentajeDeTasa(tasa)).toBe(porcentaje)
  })
})

describe('tasaIsvSchema', () => {
  it.each([
    ['15', '0.1500'],
    [' 18 ', '0.1800'],
    ['15.5', '0.1550'],
    ['7.25', '0.0725'],
    ['0', '0.0000'],
    ['100', '1.0000'],
    [15, '0.1500'],
  ])('convierte el porcentaje %j en la tasa %s', (porcentaje, tasa) => {
    expect(tasaIsvSchema.parse({ porcentaje })).toEqual({ tasa })
  })

  it.each([
    ['vacío', '', 'Por favor, ingrese la tasa de ISV.'],
    ['sin enviar', undefined, 'Por favor, ingrese la tasa de ISV.'],
    [
      'mayor que 100',
      '100.01',
      'Ingrese un porcentaje de 0 a 100, con hasta 2 decimales (ej. 15).',
    ],
    ['negativo', '-1', 'Ingrese un porcentaje de 0 a 100, con hasta 2 decimales (ej. 15).'],
    [
      'con 3 decimales',
      '15.125',
      'Ingrese un porcentaje de 0 a 100, con hasta 2 decimales (ej. 15).',
    ],
    ['con el signo %', '15%', 'Ingrese un porcentaje de 0 a 100, con hasta 2 decimales (ej. 15).'],
  ])('rechaza un porcentaje %s junto al campo', (_caso, porcentaje, mensaje) => {
    const resultado = tasaIsvSchema.safeParse({ porcentaje })

    expect(resultado.error?.issues).toEqual([
      expect.objectContaining({ path: ['porcentaje'], message: mensaje }),
    ])
  })
})
