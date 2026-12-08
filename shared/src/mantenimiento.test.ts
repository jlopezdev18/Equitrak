import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { aperturaOrdenSchema, cierreOrdenSchema } from './index.ts'

/** Primer mensaje de cada campo, como lo muestra el formulario. */
function mensajes(schema: z.ZodType, datos: unknown): Record<string, string> {
  const resultado = schema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

describe('aperturaOrdenSchema', () => {
  it('guarda el equipo como número y la descripción sin los espacios externos', () => {
    expect(
      aperturaOrdenSchema.parse({
        equipoId: '5',
        tipo: 'correctiva',
        descripcion: '  Cambio de mangueras hidráulicas. ',
      }),
    ).toEqual({ equipoId: 5, tipo: 'correctiva', descripcion: 'Cambio de mangueras hidráulicas.' })
  })

  it('acepta el id del equipo como número, como lo envía la API', () => {
    expect(
      aperturaOrdenSchema.parse({
        equipoId: 5,
        tipo: 'preventiva',
        descripcion: 'Cambio de aceite',
      }),
    ).toMatchObject({ equipoId: 5, tipo: 'preventiva' })
  })

  it('exige el equipo, el tipo y la descripción', () => {
    expect(mensajes(aperturaOrdenSchema, { equipoId: '', tipo: '', descripcion: '   ' })).toEqual({
      equipoId: 'Por favor, elija el equipo.',
      tipo: 'Por favor, elija el tipo de mantenimiento.',
      descripcion: 'Por favor, describa el trabajo.',
    })
    expect(mensajes(aperturaOrdenSchema, {})).toEqual({
      equipoId: 'Por favor, elija el equipo.',
      tipo: 'Por favor, elija el tipo de mantenimiento.',
      descripcion: 'Por favor, describa el trabajo.',
    })
  })

  it.each(['0', '-1', '1.5', 'abc', 2_147_483_648])('rechaza el equipo %j', (equipoId) => {
    expect(
      mensajes(aperturaOrdenSchema, { equipoId, tipo: 'correctiva', descripcion: 'Motor' }),
    ).toEqual({ equipoId: 'Por favor, elija el equipo.' })
  })

  it('rechaza un tipo que no existe', () => {
    expect(
      mensajes(aperturaOrdenSchema, { equipoId: 5, tipo: 'programada', descripcion: 'Motor' }),
    ).toEqual({ tipo: 'Por favor, elija el tipo de mantenimiento.' })
  })

  it('limita la descripción a 500 caracteres', () => {
    const datos = { equipoId: 5, tipo: 'correctiva' }
    expect(aperturaOrdenSchema.safeParse({ ...datos, descripcion: 'a'.repeat(500) }).success).toBe(
      true,
    )
    expect(mensajes(aperturaOrdenSchema, { ...datos, descripcion: 'a'.repeat(501) })).toEqual({
      descripcion: 'La descripción debe tener como máximo 500 caracteres.',
    })
  })
})

describe('cierreOrdenSchema', () => {
  it.each([
    ['2500', '2500.00'],
    ['1,250.5', '1250.50'],
    [' 0 ', '0.00'],
    ['0.00', '0.00'],
    [1800.5, '1800.50'],
    [0, '0.00'],
  ])('guarda el coste %j como %j', (costo, esperado) => {
    expect(cierreOrdenSchema.parse({ costo })).toEqual({ costo: esperado })
  })

  it.each([{}, { costo: '' }, { costo: '   ' }, { costo: null }])(
    'exige el coste final: %j',
    (datos) => {
      expect(mensajes(cierreOrdenSchema, datos)).toEqual({
        costo: 'Por favor, ingrese el coste final.',
      })
    },
  )

  it.each(['-1', '12.345', 'abc', '1500,50', '12345678901'])('rechaza el coste %j', (costo) => {
    expect(mensajes(cierreOrdenSchema, { costo })).toEqual({
      costo:
        'Ingrese el coste en lempiras, de 0 en adelante y con hasta 2 decimales (ej. 2500.00).',
    })
  })
})
