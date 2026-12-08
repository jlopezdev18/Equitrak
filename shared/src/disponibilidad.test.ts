import { describe, expect, it } from 'vitest'
import { estadosMostrados, rangoDeFechasSchema } from './index.ts'

/** Primer mensaje de cada campo de la consulta. */
function mensajes(datos: unknown): Record<string, string> {
  const resultado = rangoDeFechasSchema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

describe('estadosMostrados', () => {
  it('añade «reservado» a los estados físicos, en el orden en que se muestran', () => {
    expect(estadosMostrados).toEqual([
      'disponible',
      'reservado',
      'alquilado',
      'en_mantenimiento',
      'fuera_de_servicio',
    ])
  })
})

describe('rangoDeFechasSchema', () => {
  it('acepta un rango de días AAAA-MM-DD, también de un solo día', () => {
    expect(rangoDeFechasSchema.parse({ desde: '2026-12-10', hasta: '2026-12-12' })).toEqual({
      desde: '2026-12-10',
      hasta: '2026-12-12',
    })
    expect(
      rangoDeFechasSchema.safeParse({ desde: '2026-12-10', hasta: '2026-12-10' }).success,
    ).toBe(true)
  })

  it.each([
    ['sin fechas', {}],
    ['con fechas vacías', { desde: '', hasta: '' }],
    ['con días que no existen', { desde: '2026-02-30', hasta: '2026-13-01' }],
    ['con otro formato', { desde: '10/12/2026', hasta: '2026-12-1' }],
  ])('pide las dos fechas %s', (_caso, datos) => {
    expect(mensajes(datos)).toEqual({
      desde: 'Indique la fecha de inicio como AAAA-MM-DD.',
      hasta: 'Indique la fecha de fin como AAAA-MM-DD.',
    })
  })

  it('rechaza una fecha de fin anterior a la de inicio', () => {
    expect(mensajes({ desde: '2026-12-12', hasta: '2026-12-11' })).toEqual({
      hasta: 'La fecha de fin no puede ser anterior a la de inicio.',
    })
  })
})
