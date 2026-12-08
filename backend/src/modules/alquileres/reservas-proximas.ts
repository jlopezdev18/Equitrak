// Reservas próximas de un equipo (ADR 0008): lo que exporta index.ts para que
// mantenimiento avise de las reservas que puede afectar una orden.
import { hoyEnTegucigalpa, type ReservaAfectada } from '@equitrak/shared'
import { and, asc, eq, gte } from 'drizzle-orm'
import type { Conexion } from '../../shared/db.ts'
import { alquileres, lineasAlquiler } from './schema.ts'

/**
 * Líneas reservadas del equipo que terminan hoy en Tegucigalpa, o el día `hoy`
 * (`AAAA-MM-DD`), o después: las mismas reservas futuras que lo muestran
 * «reservado», aunque ya hayan empezado sin entregarse. Cada una con su
 * alquiler, su obra y sus fechas, de la que empieza antes a la que empieza
 * después. Las líneas entregadas, devueltas o canceladas no cuentan.
 */
export function reservasProximas(
  db: Conexion,
  equipoId: number,
  hoy: string = hoyEnTegucigalpa(),
): Promise<ReservaAfectada[]> {
  return db
    .select({
      alquilerId: lineasAlquiler.alquilerId,
      obra: alquileres.obra,
      fechaInicio: lineasAlquiler.fechaInicio,
      fechaFin: lineasAlquiler.fechaFin,
    })
    .from(lineasAlquiler)
    .innerJoin(alquileres, eq(alquileres.id, lineasAlquiler.alquilerId))
    .where(
      and(
        eq(lineasAlquiler.equipoId, equipoId),
        eq(lineasAlquiler.estado, 'reservada'),
        gte(lineasAlquiler.fechaFin, hoy),
      ),
    )
    .orderBy(asc(lineasAlquiler.fechaInicio), asc(lineasAlquiler.id))
}
