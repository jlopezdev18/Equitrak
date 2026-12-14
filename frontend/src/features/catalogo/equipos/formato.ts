import type { EstadoMostrado } from '@equitrak/shared'
import type { BadgeTone } from '../../../components/ui/Badge.tsx'

/** Nombre de cada estado mostrado y físico (CONTEXT.md), como lo ve el personal. */
export const estadoLabels: Record<EstadoMostrado, string> = {
  disponible: 'Disponible',
  reservado: 'Reservado',
  alquilado: 'Alquilado',
  en_mantenimiento: 'En mantenimiento',
  fuera_de_servicio: 'Fuera de servicio',
}

/** Tono de cada estado en su `Badge` y en el punto de la línea de tiempo del historial. */
export const estadoTonos: Record<EstadoMostrado, BadgeTone> = {
  disponible: 'success',
  reservado: 'reserved',
  alquilado: 'info',
  en_mantenimiento: 'warning',
  fuera_de_servicio: 'neutral',
}

const fechaHora = new Intl.DateTimeFormat('es-HN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Tegucigalpa',
})

/** Fecha y hora en la zona horaria de la empresa (ADR 0011), como «3 dic 2026, 2:30 p. m.». */
export function formatearFechaHora(fechaIso: string): string {
  return fechaHora.format(new Date(fechaIso))
}
