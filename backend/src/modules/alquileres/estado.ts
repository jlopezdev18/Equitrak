import type { EstadoAlquiler, EstadoLinea } from '@equitrak/shared'

interface AlquilerConLineas {
  canceladoEn: Date | null
  /** Estado de cada línea del alquiler. */
  lineas: readonly EstadoLinea[]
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
