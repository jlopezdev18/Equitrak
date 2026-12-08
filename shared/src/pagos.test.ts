import { describe, expect, it } from 'vitest'
import { excedeElSaldo, pagoSchema, saldoDeFactura } from './index.ts'

describe('saldoDeFactura', () => {
  it.each([
    ['sin pagos, el total', '11500.00', [], '11500.00'],
    ['con un pago, el total menos el pago', '11500.00', ['1000.00'], '10500.00'],
    ['con varios pagos, el total menos su suma', '23634.23', ['10000.00', '634.23'], '13000.00'],
    ['pagada del todo, 0', '11500.00', ['11000.00', '500.00'], '0.00'],
  ])('da %s', (_caso, total, montos, saldo) => {
    expect(saldoDeFactura(total, montos)).toBe(saldo)
  })

  it('no pierde centavos con importes grandes', () => {
    expect(saldoDeFactura('99999999.99', ['0.01', '0.10'])).toBe('99999999.88')
  })
})

describe('excedeElSaldo', () => {
  it.each([
    ['menor que el saldo', '999.99', '1000.00', false],
    ['igual al saldo', '1000.00', '1000.00', false],
    ['mayor que el saldo por un centavo', '1000.01', '1000.00', true],
    ['cualquiera con saldo 0', '0.01', '0.00', true],
  ])('un monto %s: %s', (_caso, monto, saldo, excede) => {
    expect(excedeElSaldo(monto, saldo)).toBe(excede)
  })
})

const montoInvalido =
  'Ingrese el monto en lempiras, mayor que 0 y con hasta 2 decimales (ej. 1500.00).'

describe('pagoSchema', () => {
  it.each([
    ['1000', '1000.00'],
    [' 1,250.5 ', '1250.50'],
    ['0.01', '0.01'],
    [1500, '1500.00'],
  ])('normaliza el monto %j como %s', (monto, normalizado) => {
    expect(pagoSchema.parse({ monto, metodo: 'efectivo' })).toEqual({
      monto: normalizado,
      metodo: 'efectivo',
    })
  })

  it('acepta una transferencia', () => {
    expect(pagoSchema.parse({ monto: '10', metodo: 'transferencia' }).metodo).toBe('transferencia')
  })

  it.each([
    ['vacío', '', 'Por favor, ingrese el monto del pago.'],
    ['sin enviar', undefined, 'Por favor, ingrese el monto del pago.'],
    ['de 0', '0', montoInvalido],
    ['de 0.00', '0.00', montoInvalido],
    ['negativo', '-100', montoInvalido],
    ['con 3 decimales', '10.125', montoInvalido],
    ['con letras', 'mil', montoInvalido],
  ])('rechaza un monto %s junto al campo', (_caso, monto, mensaje) => {
    const resultado = pagoSchema.safeParse({ monto, metodo: 'efectivo' })

    expect(resultado.error?.issues).toEqual([
      expect.objectContaining({ path: ['monto'], message: mensaje }),
    ])
  })

  it.each([
    ['sin elegir', undefined],
    ['con un método desconocido', 'tarjeta'],
  ])('rechaza el método %s junto al campo', (_caso, metodo) => {
    const resultado = pagoSchema.safeParse({ monto: '100', metodo })

    expect(resultado.error?.issues).toEqual([
      expect.objectContaining({ path: ['metodo'], message: 'Por favor, elija el método de pago.' }),
    ])
  })
})
