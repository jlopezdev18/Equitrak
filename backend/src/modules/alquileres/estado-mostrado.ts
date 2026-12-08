import type { EstadoFisico, EstadoMostrado } from '@equitrak/shared'

interface EquipoConReservas {
  /** El que guarda seguimiento. */
  estadoFisico: EstadoFisico
  /** Si tiene una línea reservada que aún no ha terminado (docs/disponibilidad.md). */
  tieneReservaFutura: boolean
}

/**
 * Estado que ve el personal (ADR 0008), el primero que se cumpla: fuera de
 * servicio, en mantenimiento, alquilado, reservado si el equipo tiene una
 * reserva futura, y disponible. Solo un equipo disponible se muestra reservado:
 * uno alquilado ahora y reservado para la semana siguiente se muestra alquilado.
 */
export function estadoMostrado({
  estadoFisico,
  tieneReservaFutura,
}: EquipoConReservas): EstadoMostrado {
  if (estadoFisico !== 'disponible') return estadoFisico
  return tieneReservaFutura ? 'reservado' : 'disponible'
}
