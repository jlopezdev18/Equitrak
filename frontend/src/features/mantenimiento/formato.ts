import {
  diasDesde,
  hoyEnTegucigalpa,
  type EstadoOrden,
  type OrdenMantenimiento,
  type TipoMantenimiento,
} from '@equitrak/shared'

/**
 * Días que una orden puede llevar abierta antes de marcarse en rojo en la
 * lista. Una semana: es la duración típica de un alquiler, así que pasado ese
 * plazo el equipo ya se ha perdido al menos un alquiler entero y conviene
 * revisar por qué sigue en el taller (docs/mantenimiento.md).
 */
export const UMBRAL_DE_DIAS_ABIERTA = 7

/**
 * Días completos que la orden lleva abierta, desde `fechaApertura` hasta hoy
 * en Tegucigalpa; si ya se cerró, hasta su cierre. Abierta hoy: 0.
 */
export function diasAbierta(
  { fechaApertura, fechaCierre }: Pick<OrdenMantenimiento, 'fechaApertura' | 'fechaCierre'>,
  hoy: string = hoyEnTegucigalpa(),
): number {
  return diasDesde(fechaApertura, fechaCierre ?? hoy)
}

/** Si la orden lleva abierta más días que `UMBRAL_DE_DIAS_ABIERTA`. */
export function pasaDelUmbral(dias: number): boolean {
  return dias > UMBRAL_DE_DIAS_ABIERTA
}

/** «Abierta hace 6 días» mientras sigue abierta, o «Estuvo abierta 2 días» si ya se cerró. */
export function textoDiasAbierta(dias: number, estado: EstadoOrden): string {
  if (estado === 'cerrada') {
    if (dias === 0) return 'Cerrada el mismo día'
    return `Estuvo abierta ${dias} ${dias === 1 ? 'día' : 'días'}`
  }
  if (dias === 0) return 'Abierta hoy'
  if (dias === 1) return 'Abierta ayer'
  return `Abierta hace ${dias} días`
}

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
