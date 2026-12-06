import { describe, expect, it } from 'vitest'
import type { z } from 'zod'
import { clienteSchema, estadoClienteSchema, normalizarTelefono } from './index.ts'

/** Primer mensaje de cada campo, como lo muestra el formulario. */
function mensajes(schema: z.ZodType, datos: unknown): Record<string, string> {
  const resultado = schema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

const clienteValido = {
  nombre: 'Constructora Lempira',
  tipo: 'empresa',
  documento: '0801-1990-12345',
  telefono: '9999-0000',
  direccion: 'Colonia Palmira, Tegucigalpa',
}

const telefonoInvalido =
  'Por favor, ingrese un teléfono válido: 8 dígitos, o el número con su código de país (+1 555 123 4567).'

describe('normalizarTelefono', () => {
  it.each([
    ['9999-0000', '+50499990000'],
    [' 9999 0000 ', '+50499990000'],
    ['99990000', '+50499990000'],
    ['+504 9999-0000', '+50499990000'],
    ['+1 (555) 123-4567', '+15551234567'],
    ['+50499990000', '+50499990000'],
  ])('convierte %j en %j', (valor, esperado) => {
    expect(normalizarTelefono(valor)).toBe(esperado)
  })

  it.each(['', '9999-000', '999900001', '50499990000', '+0123456789', '+5049', 'teléfono'])(
    'rechaza %j',
    (valor) => {
      expect(normalizarTelefono(valor)).toBeNull()
    },
  )
})

describe('clienteSchema', () => {
  it('quita los espacios externos y guarda el teléfono en formato E.164', () => {
    const datos = {
      ...clienteValido,
      nombre: '  Constructora Lempira ',
      documento: ' 0801-1990-12345 ',
      direccion: ' Colonia Palmira, Tegucigalpa ',
    }

    expect(clienteSchema.parse(datos)).toEqual({ ...clienteValido, telefono: '+50499990000' })
  })

  it('exige cada campo con un mensaje propio', () => {
    expect(
      mensajes(clienteSchema, {
        nombre: ' ',
        tipo: '',
        documento: '',
        telefono: '',
        direccion: '',
      }),
    ).toEqual({
      nombre: 'Por favor, ingrese el nombre del cliente.',
      tipo: 'Por favor, indique si el cliente es una persona o una empresa.',
      documento: 'Por favor, ingrese el documento del cliente.',
      telefono: telefonoInvalido,
      direccion: 'Por favor, ingrese la dirección del cliente.',
    })
  })

  it('rechaza un teléfono que no se puede convertir a E.164', () => {
    expect(mensajes(clienteSchema, { ...clienteValido, telefono: '9999-000' })).toEqual({
      telefono: telefonoInvalido,
    })
  })
})

describe('estadoClienteSchema', () => {
  it('acepta el estado activo o inactivo', () => {
    expect(estadoClienteSchema.parse({ activo: false })).toEqual({ activo: false })
  })

  it('exige un valor booleano', () => {
    expect(mensajes(estadoClienteSchema, { activo: 'no' })).toEqual({
      activo: 'Indique si el cliente queda activo o inactivo.',
    })
  })
})
