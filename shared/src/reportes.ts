import { z } from 'zod'
import { diasDeAlquiler, hoyEnTegucigalpa } from './alquileres.ts'
import type { TipoMantenimiento } from './mantenimiento.ts'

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

// Reportes por meses: ingresos (facturación) y coste de mantenimiento (JOS-62).

const mensajesMeses = {
  desde: 'Indique el mes de inicio como AAAA-MM.',
  hasta: 'Indique el mes de fin como AAAA-MM.',
  hastaAnterior: 'El mes de fin no puede ser anterior al de inicio.',
  hastaFutura: 'El mes de fin no puede ser posterior al actual.',
}

/** Un mes del calendario escrito como `AAAA-MM`. */
const mes = (mensaje: string) => z.string(mensaje).regex(/^\d{4}-(0[1-9]|1[0-2])$/, mensaje)

/**
 * Consulta de los reportes por meses (ingresos y coste de mantenimiento) y de su
 * formulario: meses completos en Tegucigalpa, ambos incluidos, que terminan en el
 * mes actual o antes.
 */
export const consultaPorMesesSchema = z
  .object({ desde: mes(mensajesMeses.desde), hasta: mes(mensajesMeses.hasta) })
  // Los meses `AAAA-MM` se ordenan igual como texto que como meses.
  .refine(({ desde, hasta }) => hasta >= desde, {
    path: ['hasta'],
    message: mensajesMeses.hastaAnterior,
  })
  .refine(({ hasta }) => hasta <= hoyEnTegucigalpa().slice(0, 7), {
    path: ['hasta'],
    message: mensajesMeses.hastaFutura,
  })

export type ConsultaPorMeses = z.output<typeof consultaPorMesesSchema>

/** El mes siguiente: `2026-12` → `2027-01`. */
export function mesSiguiente(mesActual: string): string {
  const [anio, numero] = mesActual.split('-').map(Number)
  return numero === 12 ? `${anio + 1}-01` : `${anio}-${String(numero + 1).padStart(2, '0')}`
}

/** Cada mes de `desde` a `hasta`, ambos incluidos, en orden. */
export function mesesDelRango(desde: string, hasta: string): string[] {
  const meses: string[] = []
  for (let actual = desde; actual <= hasta; actual = mesSiguiente(actual)) meses.push(actual)
  return meses
}

/** Días completos desde `fecha` hasta `hoy` (`AAAA-MM-DD`): desde ayer, 1; desde hoy, 0. */
export function diasDesde(fecha: string, hoy: string): number {
  return diasDeAlquiler(fecha, hoy) - 1
}

/** Importes de un mes en lempiras con 2 decimales, de las facturas no anuladas emitidas ese mes. */
export interface IngresosDelMes {
  /** `AAAA-MM`. */
  mes: string
  /** Facturas emitidas en el mes que siguen vigentes. */
  facturas: number
  /** Suma de sus totales, ISV incluido. */
  facturado: string
  /** Suma de su ISV. */
  isv: string
  /** Lo pagado de esas facturas, en cualquier fecha. */
  cobrado: string
  /** Facturado menos cobrado. */
  saldo: string
}

/** Respuesta de GET /api/reportes/ingresos: todos los meses del rango, con ceros si no hubo facturas. */
export interface ReporteIngresos {
  desde: string
  hasta: string
  meses: IngresosDelMes[]
  totales: Omit<IngresosDelMes, 'mes'>
}

/** Línea vencida con el cliente al que llamar y el equipo que falta devolver. */
export interface LineaVencidaDelReporte {
  id: number
  alquilerId: number
  cliente: string
  /** En E.164, por ejemplo `+50499990000`. */
  telefono: string
  codigoInterno: string
  equipo: string
  obra: string
  fechaFin: string
  diasDeAtraso: number
}

/** Respuesta de GET /api/reportes/vencidos, de la línea más atrasada a la menos. */
export interface ReporteVencidos {
  /** Día en Tegucigalpa con el que se calcularon los atrasos. */
  hoy: string
  datos: LineaVencidaDelReporte[]
}

/** Equipo con una orden de mantenimiento abierta. */
export interface EquipoEnMantenimiento {
  ordenId: number
  equipoId: number
  codigoInterno: string
  equipo: string
  tipo: TipoMantenimiento
  fechaApertura: string
  /** Días completos desde la apertura: abierta ayer, 1. */
  diasEnMantenimiento: number
}

/** Coste de las órdenes cerradas en un mes, en lempiras con 2 decimales. */
export interface CosteDelMes {
  /** `AAAA-MM`. */
  mes: string
  ordenes: number
  coste: string
}

/** Respuesta de GET /api/reportes/mantenimiento. */
export interface ReporteMantenimiento {
  desde: string
  hasta: string
  hoy: string
  /** De la orden abierta hace más tiempo a la más reciente. */
  enMantenimiento: EquipoEnMantenimiento[]
  /** Todos los meses del rango, con ceros si no se cerró ninguna orden. */
  costePorMes: CosteDelMes[]
  costeTotal: string
}
