import type { EstadoFisico } from '@equitrak/shared'

/** Nombre de cada estado físico (CONTEXT.md), como se muestra al personal. */
export const estadoFisicoLabels: Record<EstadoFisico, string> = {
  disponible: 'Disponible',
  alquilado: 'Alquilado',
  en_mantenimiento: 'En mantenimiento',
  fuera_de_servicio: 'Fuera de servicio',
}
