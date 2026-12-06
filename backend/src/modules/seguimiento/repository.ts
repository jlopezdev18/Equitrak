import { eq, inArray } from 'drizzle-orm'
import type { Db, Transaccion } from '../../shared/db.ts'
import { estadosEquipo, historialEstado } from './schema.ts'

export type EstadoFisico = (typeof estadosEquipo.$inferSelect)['estadoFisico']

/** Estado físico y ubicación declarada actuales de un equipo. */
export interface EstadoActual {
  estadoFisico: EstadoFisico
  ubicacionDeclarada: string
}

interface PrimerEstado extends EstadoActual {
  equipoId: number
  personalId: number
  nota: string
}

/** Guarda el estado actual del equipo y su primera fila del historial, sin estado anterior. */
export async function insertarPrimerEstado(
  tx: Transaccion,
  { equipoId, personalId, estadoFisico, ubicacionDeclarada, nota }: PrimerEstado,
): Promise<void> {
  await tx.insert(estadosEquipo).values({ equipoId, estadoFisico, ubicacionDeclarada })
  await tx.insert(historialEstado).values({
    equipoId,
    estadoAnterior: null,
    estadoNuevo: estadoFisico,
    ubicacion: ubicacionDeclarada,
    nota,
    personalId,
  })
}

export async function buscarEstados(
  db: Db,
  equipoIds: number[],
): Promise<Map<number, EstadoActual>> {
  if (equipoIds.length === 0) return new Map()

  const filas = await db
    .select({
      equipoId: estadosEquipo.equipoId,
      estadoFisico: estadosEquipo.estadoFisico,
      ubicacionDeclarada: estadosEquipo.ubicacionDeclarada,
    })
    .from(estadosEquipo)
    .where(inArray(estadosEquipo.equipoId, equipoIds))
  return new Map(filas.map(({ equipoId, ...estado }) => [equipoId, estado]))
}

export async function buscarEquiposConEstado(db: Db, estado: EstadoFisico): Promise<number[]> {
  const filas = await db
    .select({ equipoId: estadosEquipo.equipoId })
    .from(estadosEquipo)
    .where(eq(estadosEquipo.estadoFisico, estado))
  return filas.map(({ equipoId }) => equipoId)
}
