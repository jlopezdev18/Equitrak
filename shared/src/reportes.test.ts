import { describe, expect, it } from 'vitest'
import {
  agrupacionesUtilizacion,
  consultaPorMesesSchema,
  consultaUtilizacionSchema,
  diasDesde,
  hoyEnTegucigalpa,
  mesesDelRango,
  mesSiguiente,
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

/** Primer mensaje de cada campo de la consulta por meses. */
function mensajesPorMeses(datos: unknown): Record<string, string> {
  const resultado = consultaPorMesesSchema.safeParse(datos)
  const porCampo: Record<string, string> = {}
  for (const issue of resultado.error?.issues ?? []) {
    porCampo[issue.path.join('.')] ??= issue.message
  }
  return porCampo
}

const mesActual = hoy.slice(0, 7)

describe('consultaPorMesesSchema', () => {
  it('acepta un rango de meses AAAA-MM hasta el mes actual', () => {
    expect(consultaPorMesesSchema.parse({ desde: '2026-01', hasta: mesActual })).toEqual({
      desde: '2026-01',
      hasta: mesActual,
    })
  })

  it.each([
    ['sin meses', {}],
    ['con meses vacíos', { desde: '', hasta: '' }],
    ['con meses que no existen', { desde: '2026-00', hasta: '2026-13' }],
    ['con días', { desde: '2026-01-01', hasta: '2026-1' }],
  ])('pide los dos meses %s', (_caso, datos) => {
    expect(mensajesPorMeses(datos)).toEqual({
      desde: 'Indique el mes de inicio como AAAA-MM.',
      hasta: 'Indique el mes de fin como AAAA-MM.',
    })
  })

  it('rechaza un mes de fin anterior al de inicio', () => {
    expect(mensajesPorMeses({ desde: '2026-11', hasta: '2026-10' })).toEqual({
      hasta: 'El mes de fin no puede ser anterior al de inicio.',
    })
  })

  it('rechaza un mes de fin posterior al actual en Tegucigalpa', () => {
    expect(mensajesPorMeses({ desde: mesActual, hasta: mesSiguiente(mesActual) })).toEqual({
      hasta: 'El mes de fin no puede ser posterior al actual.',
    })
  })
})

describe('mesesDelRango', () => {
  it('lista cada mes del rango, ambos incluidos, aunque cambie el año', () => {
    expect(mesesDelRango('2026-11', '2027-02')).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ])
    expect(mesesDelRango('2026-05', '2026-05')).toEqual(['2026-05'])
  })
})

describe('mesSiguiente', () => {
  it('pasa al mes siguiente, también de diciembre a enero', () => {
    expect(mesSiguiente('2026-11')).toBe('2026-12')
    expect(mesSiguiente('2026-12')).toBe('2027-01')
  })
})

describe('diasDesde', () => {
  it('cuenta los días completos desde una fecha hasta hoy: desde ayer, 1', () => {
    expect(diasDesde('2026-12-07', '2026-12-08')).toBe(1)
    expect(diasDesde('2026-12-08', '2026-12-08')).toBe(0)
    expect(diasDesde('2026-11-28', '2026-12-08')).toBe(10)
  })
})
