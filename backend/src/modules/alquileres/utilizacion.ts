// Días alquilados de cada equipo en un rango (docs/reportes.md): lo que exporta
// index.ts para que reportes calcule la utilización sin leer estas tablas.
import { hoyEnTegucigalpa } from '@equitrak/shared'
import { sql } from 'drizzle-orm'
import type { Conexion } from '../../shared/db.ts'
import { lineasAlquiler } from './schema.ts'

/** Días completos en Tegucigalpa, ambos incluidos, como `AAAA-MM-DD`. */
export interface RangoDeDias {
  desde: string
  hasta: string
}

/**
 * Días del rango en que cada equipo tenía una línea entregada: de su entrega a
 * su devolución, ambas incluidas, o hasta `hoy` (por defecto, hoy en
 * Tegucigalpa) si sigue fuera. Las líneas reservadas y canceladas no cuentan, y
 * un día con dos líneas, la que vuelve y la que sale, cuenta una vez. Solo
 * aparecen los equipos con algún día alquilado.
 */
export async function diasAlquiladosPorEquipo(
  db: Conexion,
  { desde, hasta }: RangoDeDias,
  hoy: string = hoyEnTegucigalpa(),
): Promise<Map<number, number>> {
  const { rows } = await db.execute<{ equipoId: number; dias: number }>(sql`
    select linea.equipo_id as "equipoId", count(distinct tramo.inicio + n)::int as dias
    from ${lineasAlquiler} linea
    cross join lateral (
      select
        greatest(linea.fecha_entrega, ${desde}::date) as inicio,
        least(coalesce(linea.fecha_devolucion, ${hoy}::date), ${hasta}::date) as fin
    ) tramo
    cross join lateral generate_series(0, tramo.fin - tramo.inicio) n
    where linea.estado in ('entregada', 'devuelta')
      and linea.fecha_entrega <= ${hasta}::date
      and coalesce(linea.fecha_devolucion, ${hoy}::date) >= ${desde}::date
    group by linea.equipo_id
  `)
  return new Map(rows.map(({ equipoId, dias }) => [equipoId, dias]))
}
