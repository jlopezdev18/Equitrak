import type { EstadoFisico } from '@equitrak/shared'

/**
 * Estados a los que puede pasar un equipo desde cada estado físico, según el
 * diagrama de estados del equipo (docs/arquitectura/uml.md, sección 3).
 * «Reservado» no aparece porque se calcula (ADR 0008). Pasar a fuera de servicio
 * y salir de él son la baja y la reactivación, que solo hace un admin: lo exige la
 * ruta que las ofrezca, porque `cambiarEstado` no conoce el rol.
 */
const transiciones: Record<EstadoFisico, readonly EstadoFisico[]> = {
  disponible: ['alquilado', 'en_mantenimiento', 'fuera_de_servicio'],
  alquilado: ['disponible', 'en_mantenimiento', 'fuera_de_servicio'],
  en_mantenimiento: ['disponible', 'fuera_de_servicio'],
  fuera_de_servicio: ['disponible'],
}

/** Si el diagrama permite pasar de un estado físico a otro. Quedarse en el mismo no es una transición. */
export function transicionPermitida(de: EstadoFisico, a: EstadoFisico): boolean {
  return transiciones[de].includes(a)
}
