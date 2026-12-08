import type { EstadoAlquiler, EstadoLinea } from '@equitrak/shared'

/** Nombre de cada estado del alquiler (CONTEXT.md), como se muestra al personal. */
export const estadoAlquilerLabels: Record<EstadoAlquiler, string> = {
  reservado: 'Reservado',
  entregado: 'Entregado',
  devuelto: 'Devuelto',
  cancelado: 'Cancelado',
}

export const estadoLineaLabels: Record<EstadoLinea, string> = {
  reservada: 'Reservada',
  entregada: 'Entregada',
  devuelta: 'Devuelta',
  cancelada: 'Cancelada',
}

// Un día de alquiler `AAAA-MM-DD` no tiene hora: se formatea en UTC para que no
// cambie de día al convertirlo (ADR 0011).
const formatoDia = new Intl.DateTimeFormat('es-HN', { dateStyle: 'medium', timeZone: 'UTC' })

/** Día de alquiler como «10 dic 2026». */
export function formatearDia(fecha: string): string {
  return formatoDia.format(new Date(`${fecha}T00:00:00Z`))
}

/** «1 día» o «3 días». */
export function formatearDias(dias: number): string {
  return dias === 1 ? '1 día' : `${dias} días`
}

/** «Vencida · 1 día de atraso» o «Vencida · 3 días de atraso». */
export function formatearAtraso(dias: number): string {
  return `Vencida · ${formatearDias(dias)} de atraso`
}
