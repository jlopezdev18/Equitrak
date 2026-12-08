import {
  diasDeAlquiler,
  importeDeLinea,
  type EstadoAlquiler,
  type EstadoLinea,
} from '@equitrak/shared'

interface AlquilerConLineas {
  canceladoEn: Date | null
  /** Estado de cada línea del alquiler. */
  lineas: readonly EstadoLinea[]
}

/** Lo que hace falta de una línea para saber si está vencida. */
interface LineaConFin {
  estado: EstadoLinea
  /** Último día del alquiler de la línea, `AAAA-MM-DD`. */
  fechaFin: string
}

/**
 * Estado del alquiler, que no se guarda: se deduce de sus líneas (ADR 0013).
 * Cancelado si se canceló; devuelto cuando vuelven todas sus líneas; entregado
 * desde la primera entrega; y reservado mientras ninguna se ha entregado.
 */
export function estadoDelAlquiler({ canceladoEn, lineas }: AlquilerConLineas): EstadoAlquiler {
  if (canceladoEn) return 'cancelado'
  if (lineas.every((estado) => estado === 'devuelta')) return 'devuelto'
  if (lineas.some((estado) => estado === 'entregada' || estado === 'devuelta')) return 'entregado'
  return 'reservado'
}

/**
 * Días de atraso de una línea vencida: entregada y con la fecha de fin antes de
 * `hoy` (en Tegucigalpa). Si terminó ayer, 1. Una línea que no está vencida, 0.
 * Con la fecha de devolución en lugar de hoy, son los días que se cobran.
 */
export function diasDeAtraso({ estado, fechaFin }: LineaConFin, hoy: string): number {
  // Las fechas `AAAA-MM-DD` se ordenan igual como texto que como días.
  if (estado !== 'entregada' || fechaFin >= hoy) return 0
  // Días de fecha de fin a hoy, sin contar el de la fecha de fin.
  return diasDeAlquiler(fechaFin, hoy) - 1
}

/**
 * Cargo por retraso de una línea entregada que se devuelve en `fechaDevolucion`
 * (CONTEXT.md): su tarifa diaria por los días de atraso, con 2 decimales.
 * Devolverla hasta su fecha de fin no genera cargo: `"0.00"`.
 */
export function cargoPorRetraso(
  linea: LineaConFin & { tarifaDiaria: string },
  fechaDevolucion: string,
): string {
  return importeDeLinea(linea.tarifaDiaria, diasDeAtraso(linea, fechaDevolucion))
}

/**
 * Si el alquiler está vencido (CONTEXT.md): al menos una línea entregada pasó su
 * fecha de fin sin devolverse. Es una condición, no un estado aparte.
 */
export function estaVencido(lineas: readonly LineaConFin[], hoy: string): boolean {
  return lineas.some((linea) => diasDeAtraso(linea, hoy) > 0)
}
