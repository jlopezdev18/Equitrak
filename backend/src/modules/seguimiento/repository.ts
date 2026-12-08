import { count, desc, eq, inArray } from 'drizzle-orm'
import type { Conexion, Db, Transaccion } from '../../shared/db.ts'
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
  db: Conexion,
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

/** Fila del historial de estado tal como se guarda. */
export type FilaHistorial = typeof historialEstado.$inferSelect

interface Cambio {
  equipoId: number
  estadoAnterior: EstadoFisico
  estadoNuevo: EstadoFisico
  ubicacion: string
  nota: string | null
  personalId: number
}

/**
 * Estado actual del equipo, bloqueado hasta que termine la transacción para que
 * dos cambios simultáneos no partan del mismo estado anterior. Null si no tiene.
 */
export async function bloquearEstado(
  tx: Transaccion,
  equipoId: number,
): Promise<EstadoActual | null> {
  const [estado] = await tx
    .select({
      estadoFisico: estadosEquipo.estadoFisico,
      ubicacionDeclarada: estadosEquipo.ubicacionDeclarada,
    })
    .from(estadosEquipo)
    .where(eq(estadosEquipo.equipoId, equipoId))
    .for('update')
  return estado ?? null
}

/** Guarda el estado actual del equipo y añade el cambio al historial, que devuelve. */
export async function guardarCambio(
  tx: Transaccion,
  { equipoId, estadoAnterior, estadoNuevo, ubicacion, nota, personalId }: Cambio,
): Promise<FilaHistorial> {
  const actual = { estadoFisico: estadoNuevo, ubicacionDeclarada: ubicacion }
  await tx
    .insert(estadosEquipo)
    .values({ equipoId, ...actual })
    .onConflictDoUpdate({ target: estadosEquipo.equipoId, set: actual })
  const [fila] = await tx
    .insert(historialEstado)
    .values({ equipoId, estadoAnterior, estadoNuevo, ubicacion, nota, personalId })
    .returning()
  return fila
}

/** Historial del equipo del más reciente al más antiguo, con el total para paginar. */
export async function listarHistorial(
  db: Db,
  equipoId: number,
  { pagina, limite }: { pagina: number; limite: number },
): Promise<{ datos: FilaHistorial[]; total: number }> {
  const donde = eq(historialEstado.equipoId, equipoId)
  const [datos, [{ total }]] = await Promise.all([
    db
      .select()
      .from(historialEstado)
      .where(donde)
      // Los cambios de una misma transacción comparten la fecha: el id los desempata.
      .orderBy(desc(historialEstado.creadoEn), desc(historialEstado.id))
      .limit(limite)
      .offset((pagina - 1) * limite),
    db.select({ total: count() }).from(historialEstado).where(donde),
  ])
  return { datos, total }
}
