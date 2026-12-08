// Líneas vencidas y por vencer (CONTEXT.md, ADR 0017): las consultas y lo que
// exporta index.ts para las notificaciones y los reportes.
import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { and, asc, eq, lt, type SQL } from 'drizzle-orm'
import type { Db } from '../../shared/db.ts'
import { diasDeAtraso } from './estado.ts'
import { alquileres, lineasAlquiler } from './schema.ts'

/** Línea entregada cuya fecha de fin es mañana: recibe el recordatorio (ADR 0017). */
export interface LineaPorVencer {
  id: number
  alquilerId: number
  /** Cliente del alquiler, a quien se avisa. */
  clienteId: number
  equipoId: number
  /** Obra del alquiler, adonde se llevó el equipo. */
  obra: string
  fechaFin: string
}

/** Línea vencida: entregada y con la fecha de fin ya pasada, sin devolver. */
export interface LineaVencida extends LineaPorVencer {
  /** Días desde la fecha de fin: si terminó ayer, 1. */
  diasDeAtraso: number
}

/**
 * Líneas entregadas cuya fecha de fin cumple la condición, de la que termina
 * antes a la que termina después. Usa el índice `(estado, fecha_fin)`.
 */
function lineasEntregadas(db: Db, condicionDeFin: SQL): Promise<LineaPorVencer[]> {
  return db
    .select({
      id: lineasAlquiler.id,
      alquilerId: lineasAlquiler.alquilerId,
      clienteId: alquileres.clienteId,
      equipoId: lineasAlquiler.equipoId,
      obra: alquileres.obra,
      fechaFin: lineasAlquiler.fechaFin,
    })
    .from(lineasAlquiler)
    .innerJoin(alquileres, eq(alquileres.id, lineasAlquiler.alquilerId))
    .where(and(eq(lineasAlquiler.estado, 'entregada'), condicionDeFin))
    .orderBy(asc(lineasAlquiler.fechaFin), asc(lineasAlquiler.id))
}

/**
 * Líneas vencidas hoy en Tegucigalpa, o el día `hoy` (`AAAA-MM-DD`), de la más
 * atrasada a la menos. Las usan el aviso de vencimiento y los reportes.
 */
export async function lineasVencidas(
  db: Db,
  hoy: string = hoyEnTegucigalpa(),
): Promise<LineaVencida[]> {
  const lineas = await lineasEntregadas(db, lt(lineasAlquiler.fechaFin, hoy))
  return lineas.map((linea) => ({
    ...linea,
    diasDeAtraso: diasDeAtraso({ estado: 'entregada', fechaFin: linea.fechaFin }, hoy),
  }))
}

/**
 * Líneas entregadas cuya fecha de fin es mañana en Tegucigalpa, o el día después
 * de `hoy`. Las usa el recordatorio por WhatsApp (ADR 0017).
 */
export function lineasQueVencenManana(
  db: Db,
  hoy: string = hoyEnTegucigalpa(),
): Promise<LineaPorVencer[]> {
  return lineasEntregadas(db, eq(lineasAlquiler.fechaFin, sumarDias(hoy, 1)))
}
