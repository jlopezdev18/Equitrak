import type { Db, Transaccion } from '../../shared/db.ts'
import {
  buscarEquiposConEstado,
  buscarEstados,
  insertarPrimerEstado,
  type EstadoActual,
  type EstadoFisico,
} from './repository.ts'

/** Ubicación declarada de un equipo recién dado de alta (CONTEXT.md). */
export const UBICACION_BODEGA = 'Bodega'

/**
 * Registra el estado inicial de un equipo nuevo: disponible en la bodega, con su
 * primera fila del historial a nombre de quien lo dio de alta. Recibe la
 * transacción en que catálogo crea el equipo, para que ninguno quede sin el otro.
 */
export function registrarAlta(
  tx: Transaccion,
  { equipoId, personalId }: { equipoId: number; personalId: number },
): Promise<void> {
  return insertarPrimerEstado(tx, {
    equipoId,
    personalId,
    estadoFisico: 'disponible',
    ubicacionDeclarada: UBICACION_BODEGA,
    nota: 'Alta del equipo.',
  })
}

/**
 * Estado físico y ubicación declarada de cada equipo pedido, por id. Un equipo
 * sin estado registrado no aparece en el resultado.
 */
export function obtenerEstadosFisicos(
  db: Db,
  equipoIds: number[],
): Promise<Map<number, EstadoActual>> {
  return buscarEstados(db, equipoIds)
}

/** Ids de los equipos que están en ese estado físico, para filtrar la lista de equipos. */
export function equiposConEstado(db: Db, estado: EstadoFisico): Promise<number[]> {
  return buscarEquiposConEstado(db, estado)
}
