// Equipos en mantenimiento y coste por mes (docs/reportes.md): lo que exporta
// index.ts para que reportes los muestre sin leer estas tablas (ADR 0001).
import {
  diasDesde,
  hoyEnTegucigalpa,
  mesesDelRango,
  mesSiguiente,
  type ConsultaPorMeses,
  type CosteDelMes,
  type TipoMantenimiento,
} from '@equitrak/shared'
import { asc, isNull, sql } from 'drizzle-orm'
import type { Conexion } from '../../shared/db.ts'
import { ordenesMantenimiento } from './schema.ts'

/** Orden abierta: su equipo sigue en mantenimiento. */
export interface OrdenAbierta {
  ordenId: number
  equipoId: number
  tipo: TipoMantenimiento
  fechaApertura: string
  /** Días completos desde la apertura: abierta ayer, 1. */
  diasEnMantenimiento: number
}

/**
 * Las órdenes abiertas, de la más antigua a la más reciente, con los días que
 * lleva su equipo en mantenimiento hasta `hoy` (por defecto, hoy en
 * Tegucigalpa). Una orden cerrada ya no aparece: su equipo volvió a la flota.
 */
export async function equiposEnMantenimiento(
  db: Conexion,
  hoy: string = hoyEnTegucigalpa(),
): Promise<OrdenAbierta[]> {
  const ordenes = await db
    .select({
      ordenId: ordenesMantenimiento.id,
      equipoId: ordenesMantenimiento.equipoId,
      tipo: ordenesMantenimiento.tipo,
      fechaApertura: ordenesMantenimiento.fechaApertura,
    })
    .from(ordenesMantenimiento)
    .where(isNull(ordenesMantenimiento.fechaCierre))
    .orderBy(asc(ordenesMantenimiento.fechaApertura), asc(ordenesMantenimiento.id))
  return ordenes.map((orden) => ({
    ...orden,
    diasEnMantenimiento: diasDesde(orden.fechaApertura, hoy),
  }))
}

/**
 * El coste de las órdenes cerradas en cada mes de `desde` a `hasta`, ambos
 * incluidos, por su fecha de cierre: es cuando se fija el coste final. Cada mes
 * del rango aparece, con ceros si no se cerró ninguna.
 */
export async function costePorMes(
  db: Conexion,
  { desde, hasta }: ConsultaPorMeses,
): Promise<CosteDelMes[]> {
  const { rows } = await db.execute<{ mes: string; ordenes: number; coste: string }>(sql`
    select
      to_char(orden.fecha_cierre, 'YYYY-MM') as mes,
      count(*)::int as ordenes,
      sum(orden.costo)::numeric(14, 2)::text as coste
    from ${ordenesMantenimiento} orden
    where orden.fecha_cierre >= ${`${desde}-01`}::date
      and orden.fecha_cierre < ${`${mesSiguiente(hasta)}-01`}::date
    group by 1
  `)
  const porMes = new Map(rows.map((fila) => [fila.mes, fila]))

  return mesesDelRango(desde, hasta).map(
    (mes) => porMes.get(mes) ?? { mes, ordenes: 0, coste: '0.00' },
  )
}
