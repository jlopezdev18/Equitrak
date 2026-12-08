import { describe, expect, it } from 'vitest'
import {
  agrupacionesUtilizacion,
  consultaUtilizacionSchema,
  hoyEnTegucigalpa,
  porcentajeDeUtilizacion,
  sumarDias,
} from './index.ts'

/** Primer mensaje de cada campo de la consulta. */
function mensajes(datos: unknown): Record<string, string> {
  const resultado = consultaUtilizacionSchema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

const hoy = hoyEnTegucigalpa()

describe('agrupacionesUtilizacion', () => {
  it('agrupa por equipo o por categoría', () => {
    expect(agrupacionesUtilizacion).toEqual(['equipo', 'categoria'])
  })
})

describe('consultaUtilizacionSchema', () => {
  it('acepta un rango de días AAAA-MM-DD hasta hoy y la agrupación', () => {
    expect(
      consultaUtilizacionSchema.parse({ desde: '2026-11-01', hasta: hoy, agrupar: 'categoria' }),
    ).toEqual({ desde: '2026-11-01', hasta: hoy, agrupar: 'categoria' })
  })

  it('agrupa por equipo si no se indica', () => {
    expect(consultaUtilizacionSchema.parse({ desde: hoy, hasta: hoy })).toEqual({
      desde: hoy,
      hasta: hoy,
      agrupar: 'equipo',
    })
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
    expect(mensajes({ desde: '2026-11-12', hasta: '2026-11-11' })).toEqual({
      hasta: 'La fecha de fin no puede ser anterior a la de inicio.',
    })
  })

  it('rechaza una fecha de fin posterior a hoy en Tegucigalpa', () => {
    expect(mensajes({ desde: hoy, hasta: sumarDias(hoy, 1) })).toEqual({
      hasta: 'La fecha de fin no puede ser posterior a hoy.',
    })
  })

  it('rechaza una agrupación que no existe', () => {
    expect(mensajes({ desde: hoy, hasta: hoy, agrupar: 'cliente' })).toEqual({
      agrupar: 'Agrupe por equipo o por categoría.',
    })
  })
})

describe('porcentajeDeUtilizacion', () => {
  it('es el porcentaje de días alquilados, con un decimal', () => {
    expect(porcentajeDeUtilizacion(15, 30)).toBe(50)
    expect(porcentajeDeUtilizacion(1, 3)).toBe(33.3)
    expect(porcentajeDeUtilizacion(2, 3)).toBe(66.7)
    expect(porcentajeDeUtilizacion(30, 30)).toBe(100)
  })

  it('es 0 sin días posibles', () => {
    expect(porcentajeDeUtilizacion(0, 0)).toBe(0)
  })
})
