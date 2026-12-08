import { describe, expect, it } from 'vitest'
import { anulacionSchema } from './index.ts'

/** Primer mensaje de cada campo, como lo muestra el formulario. */
function mensajes(datos: unknown): Record<string, string> {
  const resultado = anulacionSchema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

describe('anulacionSchema', () => {
  it('guarda el motivo sin los espacios externos', () => {
    expect(anulacionSchema.parse({ motivo: '  Cliente equivocado. ' })).toEqual({
      motivo: 'Cliente equivocado.',
    })
  })

  it.each([{}, { motivo: '' }, { motivo: '   ' }, { motivo: null }, { motivo: 7 }])(
    'exige el motivo: %j',
    (datos) => {
      expect(mensajes(datos)).toEqual({
        motivo: 'Por favor, indique el motivo de la anulación.',
      })
    },
  )

  it('limita el motivo a 500 caracteres', () => {
    expect(anulacionSchema.safeParse({ motivo: 'a'.repeat(500) })).toMatchObject({
      success: true,
    })
    expect(mensajes({ motivo: 'a'.repeat(501) })).toEqual({
      motivo: 'El motivo debe tener como máximo 500 caracteres.',
    })
  })
})
