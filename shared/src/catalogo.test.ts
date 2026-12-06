import { describe, expect, it } from 'vitest'
import { categoriaSchema } from './index.ts'

/** Primer mensaje de cada campo, como lo muestra el formulario. */
function mensajes(datos: unknown): Record<string, string> {
  const resultado = categoriaSchema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

describe('categoriaSchema', () => {
  it('acepta el nombre y lo conserva tal como se escribió', () => {
    expect(categoriaSchema.parse({ nombre: ' Excavadoras ' })).toEqual({ nombre: ' Excavadoras ' })
  })

  it.each(['', '   '])('rechaza el nombre %j', (nombre) => {
    expect(mensajes({ nombre })).toEqual({
      nombre: 'Por favor, ingrese el nombre de la categoría.',
    })
  })

  it('rechaza un nombre de más de 60 caracteres sin contar los espacios externos', () => {
    expect(mensajes({ nombre: ` ${'a'.repeat(60)} ` })).toEqual({})
    expect(mensajes({ nombre: 'a'.repeat(61) })).toEqual({
      nombre: 'El nombre debe tener como máximo 60 caracteres.',
    })
  })
})
