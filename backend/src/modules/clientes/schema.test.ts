import { describe, expect, it } from 'vitest'
import { crearCliente, errorDeBase } from '../../test/datos-de-prueba.ts'

describe('tabla clientes', () => {
  it('crea el cliente activo', async () => {
    expect(await crearCliente()).toMatchObject({ activo: true, telefono: '+50499990000' })
  })

  it('rechaza un documento repetido', async () => {
    await crearCliente({ documento: '0801-1990-12345' })

    expect(await errorDeBase(crearCliente({ documento: '0801-1990-12345' }))).toEqual({
      codigo: '23505',
      restriccion: 'clientes_documento_unique',
    })
  })

  it.each(['9999-0000', '+504 9999 0000', '50499990000', '+0123456789', '+5049'])(
    'rechaza el teléfono %j, que no está en formato E.164',
    async (telefono) => {
      expect(await errorDeBase(crearCliente({ telefono }))).toEqual({
        codigo: '23514',
        restriccion: 'clientes_telefono_e164',
      })
    },
  )
})
