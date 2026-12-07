import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { bajaSchema, reactivacionSchema, ubicacionSchema } from './index.ts'

/** Primer mensaje de cada campo, como lo muestra el formulario. */
function mensajes(datos: unknown, schema: z.ZodType = ubicacionSchema): Record<string, string> {
  const resultado = schema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

describe('ubicacionSchema', () => {
  it('guarda la ubicación y la nota sin los espacios externos', () => {
    expect(
      ubicacionSchema.parse({ ubicacion: '  Residencial Los Pinos ', nota: ' Llegó en grúa. ' }),
    ).toEqual({ ubicacion: 'Residencial Los Pinos', nota: 'Llegó en grúa.' })
  })

  it.each([undefined, null, '', '   '])('deja la nota en null si es %j', (nota) => {
    expect(ubicacionSchema.parse({ ubicacion: 'Bodega', nota })).toEqual({
      ubicacion: 'Bodega',
      nota: null,
    })
  })

  it.each([{}, { ubicacion: '' }, { ubicacion: '   ' }, { ubicacion: 7 }])(
    'exige la ubicación: %j',
    (datos) => {
      expect(mensajes(datos)).toEqual({
        ubicacion: 'Por favor, ingrese la ubicación del equipo.',
      })
    },
  )

  it('limita la ubicación a 200 caracteres y la nota a 500', () => {
    expect(
      ubicacionSchema.safeParse({ ubicacion: 'a'.repeat(200), nota: 'b'.repeat(500) }),
    ).toMatchObject({ success: true })
    expect(mensajes({ ubicacion: 'a'.repeat(201), nota: 'b'.repeat(501) })).toEqual({
      ubicacion: 'La ubicación debe tener como máximo 200 caracteres.',
      nota: 'La nota debe tener como máximo 500 caracteres.',
    })
  })
})

describe('bajaSchema', () => {
  it('guarda el motivo sin los espacios externos', () => {
    expect(bajaSchema.parse({ motivo: '  Motor fundido. ' })).toEqual({ motivo: 'Motor fundido.' })
  })

  it.each([{}, { motivo: '' }, { motivo: '   ' }, { motivo: null }])(
    'exige el motivo: %j',
    (datos) => {
      expect(mensajes(datos, bajaSchema)).toEqual({
        motivo: 'Por favor, indique el motivo de la baja.',
      })
    },
  )

  it('limita el motivo a 500 caracteres', () => {
    expect(bajaSchema.safeParse({ motivo: 'a'.repeat(500) })).toMatchObject({ success: true })
    expect(mensajes({ motivo: 'a'.repeat(501) }, bajaSchema)).toEqual({
      motivo: 'El motivo debe tener como máximo 500 caracteres.',
    })
  })
})

describe('reactivacionSchema', () => {
  it('guarda la nota sin los espacios externos', () => {
    expect(reactivacionSchema.parse({ nota: ' Motor reparado. ' })).toEqual({
      nota: 'Motor reparado.',
    })
  })

  it.each([undefined, null, '', '   '])('deja la nota en null si es %j', (nota) => {
    expect(reactivacionSchema.parse({ nota })).toEqual({ nota: null })
  })

  it('limita la nota a 500 caracteres', () => {
    expect(mensajes({ nota: 'b'.repeat(501) }, reactivacionSchema)).toEqual({
      nota: 'La nota debe tener como máximo 500 caracteres.',
    })
  })
})
