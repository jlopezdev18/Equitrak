// Entregas y devoluciones previstas (docs/dashboard.md): lo que exporta index.ts
// para el trabajo del día del dashboard.
import { and, asc, eq, gte, lte, type AnyColumn } from 'drizzle-orm'
import type { Db } from '../../shared/db.ts'
import { alquileres, lineasAlquiler } from './schema.ts'

/** Línea de alquiler que el personal tiene que entregar o recibir un día. */
export interface LineaPrevista {
  id: number
  alquilerId: number
  clienteId: number
  equipoId: number
  /** Obra del alquiler, adonde va el equipo o de donde vuelve. */
  obra: string
  fechaInicio: string
  fechaFin: string
}

/**
 * Líneas en ese estado cuya fecha (de inicio o de fin) cae entre `desde` y
 * `hasta`, ambos incluidos, de la primera a la última por esa fecha.
 */
function lineasPorFecha(
  db: Db,
  estado: 'reservada' | 'entregada',
  fecha: AnyColumn,
  desde: string,
  hasta: string,
): Promise<LineaPrevista[]> {
  return db
    .select({
      id: lineasAlquiler.id,
      alquilerId: lineasAlquiler.alquilerId,
      clienteId: alquileres.clienteId,
      equipoId: lineasAlquiler.equipoId,
      obra: alquileres.obra,
      fechaInicio: lineasAlquiler.fechaInicio,
      fechaFin: lineasAlquiler.fechaFin,
    })
    .from(lineasAlquiler)
    .innerJoin(alquileres, eq(alquileres.id, lineasAlquiler.alquilerId))
    .where(and(eq(lineasAlquiler.estado, estado), gte(fecha, desde), lte(fecha, hasta)))
    .orderBy(asc(fecha), asc(lineasAlquiler.id))
}

/**
 * Entregas previstas: líneas reservadas que empiezan entre `desde` y `hasta`
 * (`AAAA-MM-DD`). Las canceladas y las ya entregadas no cuentan.
 */
export function entregasPrevistas(db: Db, desde: string, hasta: string): Promise<LineaPrevista[]> {
  return lineasPorFecha(db, 'reservada', lineasAlquiler.fechaInicio, desde, hasta)
}

/**
 * Devoluciones previstas: líneas entregadas que terminan entre `desde` y
 * `hasta` (`AAAA-MM-DD`). Las que ya vencieron están en `lineasVencidas`.
 */
export function devolucionesPrevistas(
  db: Db,
  desde: string,
  hasta: string,
): Promise<LineaPrevista[]> {
  return lineasPorFecha(db, 'entregada', lineasAlquiler.fechaFin, desde, hasta)
}
