import type { EstadoMostrado } from './disponibilidad.ts'

// Dashboard del personal (docs/dashboard.md): lo que devuelve GET /api/dashboard.

/** Línea de alquiler en el dashboard, con lo que el personal necesita para ubicarla. */
export interface LineaDelDashboard {
  /** Id de la línea de alquiler. */
  id: number
  alquilerId: number
  /** Nombre del cliente. */
  cliente: string
  codigoInterno: string
  /** Nombre del equipo. */
  equipo: string
  obra: string
}

/** Línea vencida: entregada y con la fecha de fin ya pasada, sin devolver. */
export interface LineaVencidaDelDashboard extends LineaDelDashboard {
  /** Último día del alquiler de la línea, `AAAA-MM-DD`. */
  fechaFin: string
  /** Días desde la fecha de fin: si terminó ayer, 1. */
  diasDeAtraso: number
}

/** Entregas y devoluciones previstas para un día. */
export interface TrabajoDelDia {
  /** El día, `AAAA-MM-DD` en Tegucigalpa. */
  fecha: string
  /** Líneas reservadas que empiezan ese día. */
  entregas: LineaDelDashboard[]
  /** Líneas entregadas que terminan ese día. */
  devoluciones: LineaDelDashboard[]
}

/** Respuesta de GET /api/dashboard. */
export interface Dashboard {
  /** Número de equipos en cada estado mostrado. */
  equiposPorEstado: Record<EstadoMostrado, number>
  /** Líneas vencidas, de la más atrasada a la menos. */
  vencidos: LineaVencidaDelDashboard[]
  hoy: TrabajoDelDia
  manana: TrabajoDelDia
}
