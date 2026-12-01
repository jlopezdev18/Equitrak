import { describe, expect, it } from 'vitest'
import { errorApiSchema } from './index.ts'

describe('errorApiSchema', () => {
  it('acepta un error de validación con los mensajes de cada campo', () => {
    const respuesta = {
      error: {
        codigo: 'VALIDACION',
        mensaje: 'Revise los campos marcados.',
        campos: { telefono: 'Debe tener al menos 7 caracteres.' },
      },
    }

    expect(errorApiSchema.parse(respuesta)).toEqual(respuesta)
  })

  it('acepta un error sin campos', () => {
    const respuesta = {
      error: { codigo: 'INTERNO', mensaje: 'Ocurrió un error inesperado.' },
    }

    expect(errorApiSchema.parse(respuesta)).toEqual(respuesta)
  })

  it('rechaza un error sin mensaje', () => {
    const resultado = errorApiSchema.safeParse({ error: { codigo: 'VALIDACION' } })

    expect(resultado.success).toBe(false)
  })
})
