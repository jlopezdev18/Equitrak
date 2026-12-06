import { describe, expect, it } from 'vitest'
import { aprobacionSchema, cambioPersonalSchema } from './index.ts'

describe('aprobacionSchema', () => {
  it.each(['aprobar', 'rechazar'] as const)('acepta la decisión %j', (decision) => {
    expect(aprobacionSchema.parse({ decision })).toEqual({ decision })
  })

  it.each([{}, { decision: 'borrar' }, { decision: true }])('rechaza %j', (datos) => {
    const resultado = aprobacionSchema.safeParse(datos)

    expect(resultado.error?.issues.map(({ path, message }) => [path, message])).toEqual([
      [['decision'], 'Indique si aprueba o rechaza la cuenta.'],
    ])
  })
})

describe('cambioPersonalSchema', () => {
  it.each([
    { rol: 'admin' },
    { rol: 'empleado' },
    { activo: false },
    { rol: 'admin', activo: true },
  ])('acepta el cambio %j', (cambio) => {
    expect(cambioPersonalSchema.parse(cambio)).toEqual(cambio)
  })

  it('rechaza un cambio vacío', () => {
    const resultado = cambioPersonalSchema.safeParse({})

    expect(resultado.error?.issues.map(({ path, message }) => [path, message])).toEqual([
      [[], 'Indique el rol o el estado que desea cambiar.'],
    ])
  })

  it.each([
    [{ rol: 'gerente' }, 'rol', 'El rol debe ser admin o empleado.'],
    [{ activo: 'no' }, 'activo', 'Indique si la cuenta queda activa.'],
  ])('rechaza %j con un mensaje en su campo', (cambio, campo, mensaje) => {
    const resultado = cambioPersonalSchema.safeParse(cambio)

    expect(resultado.error?.issues.map(({ path, message }) => [path, message])).toEqual([
      [[campo], mensaje],
    ])
  })

  it('rechaza campos que no se pueden cambiar desde aquí', () => {
    const resultado = cambioPersonalSchema.safeParse({ activo: true, estadoCuenta: 'aprobada' })

    expect(resultado.success).toBe(false)
  })
})
