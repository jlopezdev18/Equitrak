import { diasDeAlquiler, importeDeLinea, type ValoresReserva } from '@equitrak/shared'

type ValoresLinea = ValoresReserva['lineas'][number]

const patronDia = /^\d{4}-\d{2}-\d{2}$/

/**
 * Días e importe estimados de una línea con la tarifa vigente de su equipo, o
 * null mientras falte el equipo o las fechas no formen un rango válido. La API
 * calcula el importe definitivo con la tarifa que copia al reservar.
 */
export function estimarLinea(
  { equipoId, fechaInicio, fechaFin }: ValoresLinea,
  tarifas: ReadonlyMap<number, string>,
): { dias: number; importe: string } | null {
  const tarifa = tarifas.get(Number(equipoId))
  if (!tarifa || !patronDia.test(fechaInicio) || !patronDia.test(fechaFin)) return null
  if (fechaFin < fechaInicio) return null
  const dias = diasDeAlquiler(fechaInicio, fechaFin)
  return { dias, importe: importeDeLinea(tarifa, dias) }
}
