import { and, eq, gte, inArray, lte } from 'drizzle-orm'
import type { Conexion } from '../../../shared/db.ts'
import { lineasAlquiler } from '../schema.ts'

/**
 * De los equipos pedidos, los que tienen una línea reservada que termina `hoy` o
 * después: una reserva futura, aunque ya haya empezado sin entregarse. Las
 * líneas entregadas, devueltas o canceladas no cuentan.
 */
export async function buscarEquiposConReservaFutura(
  db: Conexion,
  equipoIds: number[],
  hoy: string,
): Promise<Set<number>> {
  if (equipoIds.length === 0) return new Set()

  const filas = await db
    .selectDistinct({ equipoId: lineasAlquiler.equipoId })
    .from(lineasAlquiler)
    .where(
      and(
        inArray(lineasAlquiler.equipoId, equipoIds),
        eq(lineasAlquiler.estado, 'reservada'),
        gte(lineasAlquiler.fechaFin, hoy),
      ),
    )
  return new Set(filas.map(({ equipoId }) => equipoId))
}

/**
 * Equipos con una línea activa (reservada o entregada) que tiene algún día en
 * común con el rango, ambos días incluidos: los mismos que rechazaría la
 * restricción de exclusión de la migración 0003 (ADR 0004).
 */
export async function buscarEquiposOcupados(
  db: Conexion,
  { desde, hasta }: { desde: string; hasta: string },
): Promise<Set<number>> {
  const filas = await db
    .selectDistinct({ equipoId: lineasAlquiler.equipoId })
    .from(lineasAlquiler)
    .where(
      and(
        inArray(lineasAlquiler.estado, ['reservada', 'entregada']),
        lte(lineasAlquiler.fechaInicio, hasta),
        gte(lineasAlquiler.fechaFin, desde),
      ),
    )
  return new Set(filas.map(({ equipoId }) => equipoId))
}
