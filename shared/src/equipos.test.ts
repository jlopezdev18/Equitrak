import { describe, expect, it } from 'vitest'
import { equipoSchema, formatearLempiras, normalizarTarifa, type ValoresEquipo } from './index.ts'

/** Primer mensaje de cada campo, como lo muestra el formulario. */
function mensajes(datos: unknown): Record<string, string> {
  const resultado = equipoSchema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

function valores(datos: Partial<ValoresEquipo> = {}): ValoresEquipo {
  return {
    categoriaId: '3',
    codigoInterno: 'EXC-001',
    numeroSerie: 'CAT0320D2001',
    nombre: 'Excavadora CAT 320',
    tarifaDiaria: '4500',
    ...datos,
  }
}

describe('normalizarTarifa', () => {
  it.each([
    ['4500', '4500.00'],
    ['4500.5', '4500.50'],
    [' 1,250.75 ', '1250.75'],
    ['0.01', '0.01'],
    ['007', '7.00'],
    ['9999999999.99', '9999999999.99'],
    ['1,234,567.8', '1234567.80'],
  ])('convierte %j en %j', (valor, tarifa) => {
    expect(normalizarTarifa(valor)).toBe(tarifa)
  })

  it.each([
    '',
    'abc',
    '0',
    '0.00',
    '-10',
    '12.345',
    '1e3',
    '10000000000',
    'L 100',
    '1500,50',
    '1,50.00',
    ',100',
  ])('rechaza %j', (valor) => {
    expect(normalizarTarifa(valor)).toBeNull()
  })
})

describe('formatearLempiras', () => {
  it.each([
    ['4500.00', 'L 4,500.00'],
    ['1250.5', 'L 1,250.50'],
    ['0.75', 'L 0.75'],
    ['999.00', 'L 999.00'],
    ['1000.00', 'L 1,000.00'],
    ['1000000.00', 'L 1,000,000.00'],
    ['9999999999.99', 'L 9,999,999,999.99'],
  ])('muestra %j como %j', (importe, texto) => {
    expect(formatearLempiras(importe)).toBe(texto)
  })
})

describe('equipoSchema', () => {
  it('quita los espacios externos y normaliza la categoría y la tarifa', () => {
    expect(
      equipoSchema.parse(
        valores({
          codigoInterno: ' EXC-001 ',
          nombre: ' Excavadora CAT 320 ',
          tarifaDiaria: '4,500.5',
        }),
      ),
    ).toEqual({
      categoriaId: 3,
      codigoInterno: 'EXC-001',
      numeroSerie: 'CAT0320D2001',
      nombre: 'Excavadora CAT 320',
      tarifaDiaria: '4500.50',
    })
  })

  it('acepta la categoría y la tarifa como números, como las envía la API', () => {
    expect(equipoSchema.parse(valores({ categoriaId: 3, tarifaDiaria: 4500 }))).toMatchObject({
      categoriaId: 3,
      tarifaDiaria: '4500.00',
    })
  })

  it('muestra un mensaje por cada campo vacío', () => {
    expect(
      mensajes({
        categoriaId: '',
        codigoInterno: ' ',
        numeroSerie: '',
        nombre: '',
        tarifaDiaria: '',
      }),
    ).toEqual({
      categoriaId: 'Por favor, elija la categoría del equipo.',
      codigoInterno: 'Por favor, ingrese el código interno.',
      numeroSerie: 'Por favor, ingrese el número de serie.',
      nombre: 'Por favor, ingrese el nombre del equipo.',
      tarifaDiaria: 'Por favor, ingrese la tarifa diaria.',
    })
  })

  it.each(['0', '-5', '12.345', 'mil'])('rechaza la tarifa diaria %j', (tarifaDiaria) => {
    expect(mensajes(valores({ tarifaDiaria }))).toEqual({
      tarifaDiaria:
        'Ingrese la tarifa en lempiras, mayor que 0 y con hasta 2 decimales (ej. 1500.00).',
    })
  })

  it.each(['abc', '0', '-1', '1.5', 2_147_483_648])('rechaza la categoría %j', (categoriaId) => {
    expect(mensajes(valores({ categoriaId }))).toEqual({
      categoriaId: 'Por favor, elija la categoría del equipo.',
    })
  })

  it.each([
    ['codigoInterno', 30, 'El código interno debe tener como máximo 30 caracteres.'],
    ['numeroSerie', 60, 'El número de serie debe tener como máximo 60 caracteres.'],
    ['nombre', 100, 'El nombre debe tener como máximo 100 caracteres.'],
  ] as const)('limita %s a %i caracteres', (campo, maximo, mensaje) => {
    expect(mensajes(valores({ [campo]: ` ${'a'.repeat(maximo)} ` }))).toEqual({})
    expect(mensajes(valores({ [campo]: 'a'.repeat(maximo + 1) }))).toEqual({ [campo]: mensaje })
  })
})
