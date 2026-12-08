import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  devolucionSchema,
  diasDeAlquiler,
  hoyEnTegucigalpa,
  importeDeLinea,
  reservaSchema,
  sumarDias,
  sumarImportes,
  type ValoresReserva,
} from './index.ts'

/** Primer mensaje de cada campo, con la ruta que usa el formulario: `lineas.0.fechaFin`. */
function mensajes(datos: unknown): Record<string, string> {
  const resultado = reservaSchema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

function valores(datos: Partial<ValoresReserva> = {}): ValoresReserva {
  return {
    clienteId: '7',
    obra: 'Residencial Los Pinos',
    lineas: [{ equipoId: '5', fechaInicio: '2026-12-10', fechaFin: '2026-12-12' }],
    ...datos,
  }
}

describe('hoyEnTegucigalpa', () => {
  it.each([
    // Tegucigalpa va 6 horas por detrás de UTC todo el año.
    ['2026-12-08T05:59:00Z', '2026-12-07'],
    ['2026-12-08T06:00:00Z', '2026-12-08'],
    ['2026-12-31T23:00:00Z', '2026-12-31'],
  ])('a las %s es %s', (instante, dia) => {
    expect(hoyEnTegucigalpa(new Date(instante))).toBe(dia)
  })
})

describe('sumarDias', () => {
  it.each([
    ['2026-12-30', 3, '2027-01-02'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-12-10', -10, '2026-11-30'],
  ])('%s + %i días es %s', (fecha, dias, resultado) => {
    expect(sumarDias(fecha, dias)).toBe(resultado)
  })
})

describe('diasDeAlquiler', () => {
  it.each([
    ['2026-12-10', '2026-12-10', 1],
    ['2026-12-10', '2026-12-12', 3],
    ['2026-12-30', '2027-01-02', 4],
  ])('del %s al %s, ambos incluidos, son %i días', (inicio, fin, dias) => {
    expect(diasDeAlquiler(inicio, fin)).toBe(dias)
  })
})

describe('importeDeLinea y sumarImportes', () => {
  it('multiplica la tarifa diaria por los días sin perder centavos', () => {
    expect(importeDeLinea('4500.50', 3)).toBe('13501.50')
    expect(importeDeLinea('0.10', 3)).toBe('0.30')
    expect(importeDeLinea('9999999999.99', 10)).toBe('99999999999.90')
  })

  it('suma los importes con 2 decimales', () => {
    expect(sumarImportes(['13501.50', '0.30', '1800.20'])).toBe('15302.00')
    expect(sumarImportes([])).toBe('0.00')
  })
})

describe('reservaSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 7 de diciembre de 2026 a mediodía en Tegucigalpa.
    vi.setSystemTime(new Date('2026-12-07T18:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('convierte los ids del formulario en números y quita los espacios de la obra', () => {
    expect(reservaSchema.parse(valores({ obra: '  Residencial Los Pinos ' }))).toEqual({
      clienteId: 7,
      obra: 'Residencial Los Pinos',
      lineas: [{ equipoId: 5, fechaInicio: '2026-12-10', fechaFin: '2026-12-12' }],
    })
  })

  it('acepta ids numéricos, como los envía la API', () => {
    const datos = { ...valores(), clienteId: 7, lineas: [{ ...valores().lineas[0], equipoId: 5 }] }

    expect(reservaSchema.parse(datos)).toMatchObject({ clienteId: 7, lineas: [{ equipoId: 5 }] })
  })

  it('acepta una línea de un solo día que empieza hoy', () => {
    const lineas = [{ equipoId: '5', fechaInicio: '2026-12-07', fechaFin: '2026-12-07' }]

    expect(mensajes(valores({ lineas }))).toEqual({})
  })

  it('muestra el error de cada campo vacío', () => {
    const lineas = [{ equipoId: '', fechaInicio: '', fechaFin: '' }]

    expect(mensajes({ clienteId: '', obra: ' ', lineas })).toEqual({
      clienteId: 'Por favor, elija el cliente.',
      obra: 'Por favor, ingrese la obra.',
      'lineas.0.equipoId': 'Por favor, elija el equipo.',
      'lineas.0.fechaInicio': 'Por favor, elija la fecha de inicio.',
      'lineas.0.fechaFin': 'Por favor, elija la fecha de fin.',
    })
  })

  it('rechaza una fecha de fin anterior a la de inicio, junto a su línea', () => {
    const lineas = [
      { equipoId: '5', fechaInicio: '2026-12-10', fechaFin: '2026-12-12' },
      { equipoId: '6', fechaInicio: '2026-12-10', fechaFin: '2026-12-09' },
    ]

    expect(mensajes(valores({ lineas }))).toEqual({
      'lineas.1.fechaFin': 'La fecha de fin no puede ser anterior a la de inicio.',
    })
  })

  it('rechaza una fecha de inicio anterior a hoy en Tegucigalpa', () => {
    const lineas = [{ equipoId: '5', fechaInicio: '2026-12-06', fechaFin: '2026-12-08' }]

    expect(mensajes(valores({ lineas }))).toEqual({
      'lineas.0.fechaInicio': 'La fecha de inicio no puede ser anterior a hoy.',
    })
  })

  it.each(['2026-02-30', '10/12/2026', '2026-12-10T00:00:00Z'])(
    'rechaza la fecha %j, que no es un día del calendario',
    (fecha) => {
      const lineas = [{ equipoId: '5', fechaInicio: fecha, fechaFin: '2026-12-12' }]

      expect(mensajes(valores({ lineas }))).toEqual({
        'lineas.0.fechaInicio': 'Por favor, elija la fecha de inicio.',
      })
    },
  )

  it('exige al menos una línea y como máximo 20', () => {
    const linea = valores().lineas[0]

    expect(mensajes(valores({ lineas: [] }))).toEqual({ lineas: 'Agregue al menos un equipo.' })
    expect(mensajes(valores({ lineas: Array.from({ length: 21 }, () => linea) }))).toEqual({
      lineas: 'Una reserva admite como máximo 20 equipos.',
    })
  })

  it('limita la obra a 200 caracteres', () => {
    expect(mensajes(valores({ obra: 'a'.repeat(201) }))).toEqual({
      obra: 'La obra debe tener como máximo 200 caracteres.',
    })
  })

  it.each(['0', '-1', '2147483648', 'abc'])('rechaza el id de equipo %j', (equipoId) => {
    const lineas = [{ ...valores().lineas[0], equipoId }]

    expect(mensajes(valores({ lineas }))).toEqual({
      'lineas.0.equipoId': 'Por favor, elija el equipo.',
    })
  })
})

describe('devolucionSchema', () => {
  it('acepta la condición del equipo y guarda la nota sin los espacios externos', () => {
    expect(devolucionSchema.parse({ condicion: 'con_danos', nota: ' Llanta ponchada. ' })).toEqual({
      condicion: 'con_danos',
      nota: 'Llanta ponchada.',
    })
  })

  it.each([undefined, null, '', '   '])('deja la nota en null si es %j', (nota) => {
    expect(devolucionSchema.parse({ condicion: 'buen_estado', nota })).toEqual({
      condicion: 'buen_estado',
      nota: null,
    })
  })

  it.each([undefined, '', 'regular'])('pide la condición si es %j', (condicion) => {
    const resultado = devolucionSchema.safeParse({ condicion })

    expect(resultado.error?.issues).toEqual([
      expect.objectContaining({
        path: ['condicion'],
        message: 'Por favor, indique la condición del equipo.',
      }),
    ])
  })

  it('limita la nota a 500 caracteres', () => {
    expect(
      devolucionSchema.safeParse({ condicion: 'buen_estado', nota: 'a'.repeat(500) }).success,
    ).toBe(true)
    const resultado = devolucionSchema.safeParse({
      condicion: 'buen_estado',
      nota: 'a'.repeat(501),
    })

    expect(resultado.error?.issues[0]).toMatchObject({
      path: ['nota'],
      message: 'La nota debe tener como máximo 500 caracteres.',
    })
  })
})
