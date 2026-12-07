import { describe, expect, it } from 'vitest'
import { ubicacionSchema } from './index.ts'

/** Primer mensaje de cada campo, como lo muestra el formulario. */
function mensajes(datos: unknown): Record<string, string> {
  const resultado = ubicacionSchema.safeParse(datos)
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
