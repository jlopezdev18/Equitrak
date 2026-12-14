import type { EstadoFisico, PaginaOrdenes } from '@equitrak/shared'

/**
 * Si el equipo puede recibir una orden de mantenimiento nueva: disponible, o en
 * mantenimiento sin orden abierta, como uno devuelto con daños.
 */
export function admiteOrden(estadoFisico: EstadoFisico, ordenes: PaginaOrdenes): boolean {
  const tieneAbierta = ordenes.datos.some(({ estado }) => estado === 'abierta')
  return estadoFisico === 'disponible' || (estadoFisico === 'en_mantenimiento' && !tieneAbierta)
}
