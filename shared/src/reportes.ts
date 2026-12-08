import { z } from 'zod'
import { hoyEnTegucigalpa } from './alquileres.ts'

// Reportes del admin (docs/reportes.md). Se calculan al consultarlos, sin tablas
// de resumen (ADR 0012).

/** Cómo se agrupa el reporte de utilización, en el orden en que se ofrece. */
export const agrupacionesUtilizacion = ['equipo', 'categoria'] as const

export type AgrupacionUtilizacion = (typeof agrupacionesUtilizacion)[number]

const mensajes = {
  desde: 'Indique la fecha de inicio como AAAA-MM-DD.',
  hasta: 'Indique la fecha de fin como AAAA-MM-DD.',
  hastaAnterior: 'La fecha de fin no puede ser anterior a la de inicio.',
  hastaFutura: 'La fecha de fin no puede ser posterior a hoy.',
  agrupar: 'Agrupe por equipo o por categoría.',
}

/**
 * Consulta de GET /api/reportes/utilizacion y del formulario de la vista: días
 * completos en Tegucigalpa, ambos incluidos, que terminan hoy o antes. La
 * utilización mide lo que ya pasó, así que un día futuro no cuenta como posible.
 */
export const consultaUtilizacionSchema = z
  .object({
    desde: z.iso.date(mensajes.desde),
    hasta: z.iso.date(mensajes.hasta),
    agrupar: z.enum(agrupacionesUtilizacion, mensajes.agrupar).default('equipo'),
  })
  // Las fechas `AAAA-MM-DD` se ordenan igual como texto que como días.
  .refine(({ desde, hasta }) => hasta >= desde, {
    path: ['hasta'],
    message: mensajes.hastaAnterior,
  })
  .refine(({ hasta }) => hasta <= hoyEnTegucigalpa(), {
    path: ['hasta'],
    message: mensajes.hastaFutura,
  })

/** Valores del formulario tal como se escriben. */
export type ValoresConsultaUtilizacion = z.input<typeof consultaUtilizacionSchema>

export type ConsultaUtilizacion = z.output<typeof consultaUtilizacionSchema>

/**
 * Porcentaje de los días posibles en que hubo alquiler, con un decimal: 15 de
 * 30 → 50. Sin días posibles es 0.
 */
export function porcentajeDeUtilizacion(diasAlquilados: number, diasPosibles: number): number {
  if (diasPosibles === 0) return 0
  return Math.round((diasAlquilados / diasPosibles) * 1000) / 10
}

interface Utilizacion {
  diasAlquilados: number
  diasPosibles: number
  /** Porcentaje con un decimal (`porcentajeDeUtilizacion`). */
  utilizacion: number
}

/** Fila del reporte por equipo. */
export interface UtilizacionEquipo extends Utilizacion {
  id: number
  codigoInterno: string
  nombre: string
  categoria: string
}

/** Fila del reporte por categoría: la suma de los días de sus equipos. */
export interface UtilizacionCategoria extends Utilizacion {
  id: number
  nombre: string
  /** Equipos que cuentan en el rango. */
  equipos: number
}

/** Respuesta de GET /api/reportes/utilizacion, de la mayor utilización a la menor. */
export type ReporteUtilizacion =
  | { desde: string; hasta: string; agrupar: 'equipo'; datos: UtilizacionEquipo[] }
  | { desde: string; hasta: string; agrupar: 'categoria'; datos: UtilizacionCategoria[] }
