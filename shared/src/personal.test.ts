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
  it.each([{ activo: false }, { activo: true }])('acepta el cambio %j', (cambio) => {
    expect(cambioPersonalSchema.parse(cambio)).toEqual(cambio)
  })

  it.each([{}, { activo: 'no' }])('exige indicar si la cuenta queda activa: %j', (cambio) => {
    const resultado = cambioPersonalSchema.safeParse(cambio)

    expect(resultado.error?.issues.map(({ path, message }) => [path, message])).toEqual([
      [['activo'], 'Indique si la cuenta queda activa.'],
    ])
  })

  // JOS-73: admins y empleados son cuentas distintas; el rol no se cambia.
  it.each([
    { rol: 'admin', activo: true },
    { activo: true, estadoCuenta: 'aprobada' },
  ])('rechaza cambiar otros datos de la cuenta: %j', (cambio) => {
    const resultado = cambioPersonalSchema.safeParse(cambio)

    expect(resultado.error?.issues.map(({ path, message }) => [path, message])).toEqual([
      [[], 'Solo se puede activar o desactivar la cuenta.'],
    ])
  })
})
