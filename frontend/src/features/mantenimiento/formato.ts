import type { EstadoOrden, OrdenMantenimiento, TipoMantenimiento } from '@equitrak/shared'

/** Nombre de cada tipo de orden (CONTEXT.md), como se muestra al personal. */
export const tipoLabels: Record<TipoMantenimiento, string> = {
  correctiva: 'Correctiva',
  preventiva: 'Preventiva',
}

export const estadoOrdenLabels: Record<EstadoOrden, string> = {
  abierta: 'Abierta',
  cerrada: 'Cerrada',
}

/** El equipo de la orden como «EXC-001 · Excavadora CAT 320». */
export function equipoDeLaOrden({ codigoInterno, equipo }: OrdenMantenimiento): string {
  return `${codigoInterno} · ${equipo}`
}
