import type { EstadoOrden } from '@equitrak/shared'
import { and, count, desc, eq, inArray, isNotNull, isNull, type SQL } from 'drizzle-orm'
import type { Conexion, Db, Transaccion } from '../../shared/db.ts'
import { ordenesMantenimiento } from './schema.ts'

export type FilaOrden = typeof ordenesMantenimiento.$inferSelect

/** Índice único parcial del esquema: una sola orden abierta por equipo. */
const RESTRICCION_UNA_ABIERTA = 'ordenes_una_abierta_por_equipo'

/** Abre la orden hoy y la devuelve. */
export async function insertarOrden(
  tx: Transaccion,
  datos: {
    equipoId: number
    tipo: FilaOrden['tipo']
    descripcion: string
    fechaApertura: string
    abiertaPor: number
  },
): Promise<FilaOrden> {
  const [fila] = await tx.insert(ordenesMantenimiento).values(datos).returning()
  return fila
}

export async function buscarOrden(db: Conexion, id: number): Promise<FilaOrden | null> {
  const [orden] = await db
    .select()
    .from(ordenesMantenimiento)
    .where(eq(ordenesMantenimiento.id, id))
  return orden ?? null
}

/**
 * La orden, bloqueada hasta que termine la transacción para que dos cierres
 * simultáneos no partan los dos de la orden abierta. Null si no existe.
 */
export async function bloquearOrden(tx: Transaccion, id: number): Promise<FilaOrden | null> {
  const [orden] = await tx
    .select()
    .from(ordenesMantenimiento)
    .where(eq(ordenesMantenimiento.id, id))
    .for('update')
  return orden ?? null
}

/** Cierra la orden ese día con su coste final, a nombre de quien la cierra. */
export async function guardarCierre(
  tx: Transaccion,
  {
    id,
    costo,
    fechaCierre,
    cerradaPor,
  }: { id: number; costo: string; fechaCierre: string; cerradaPor: number },
): Promise<void> {
  await tx
    .update(ordenesMantenimiento)
    .set({ costo, fechaCierre, cerradaPor })
    .where(eq(ordenesMantenimiento.id, id))
}

/** Si el equipo tiene una orden abierta. */
export async function tieneOrdenAbierta(db: Conexion, equipoId: number): Promise<boolean> {
  const [orden] = await db
    .select({ id: ordenesMantenimiento.id })
    .from(ordenesMantenimiento)
    .where(
      and(eq(ordenesMantenimiento.equipoId, equipoId), isNull(ordenesMantenimiento.fechaCierre)),
    )
  return Boolean(orden)
}

/** De los equipos pedidos, los que tienen una orden abierta. */
export async function equiposConOrdenAbierta(
  db: Conexion,
  equipoIds: number[],
): Promise<Set<number>> {
  if (equipoIds.length === 0) return new Set()

  const filas = await db
    .select({ equipoId: ordenesMantenimiento.equipoId })
    .from(ordenesMantenimiento)
    .where(
      and(
        inArray(ordenesMantenimiento.equipoId, equipoIds),
        isNull(ordenesMantenimiento.fechaCierre),
      ),
    )
  return new Set(filas.map(({ equipoId }) => equipoId))
}

export interface FiltrosOrdenes {
  estado?: EstadoOrden
  equipoId?: number
  pagina: number
  limite: number
}

/**
 * Página de órdenes, de la abierta más recientemente a la más antigua, con el
 * total para paginar. Una orden está abierta mientras no tiene fecha de cierre.
 */
export async function buscarPaginaDeOrdenes(
  db: Db,
  { estado, equipoId, pagina, limite }: FiltrosOrdenes,
): Promise<{ datos: FilaOrden[]; total: number }> {
  const condiciones: SQL[] = []
  if (estado === 'abierta') condiciones.push(isNull(ordenesMantenimiento.fechaCierre))
  if (estado === 'cerrada') condiciones.push(isNotNull(ordenesMantenimiento.fechaCierre))
  if (equipoId) condiciones.push(eq(ordenesMantenimiento.equipoId, equipoId))
  const donde = and(...condiciones)

  const [datos, [{ total }]] = await Promise.all([
    db
      .select()
      .from(ordenesMantenimiento)
      .where(donde)
      .orderBy(desc(ordenesMantenimiento.fechaApertura), desc(ordenesMantenimiento.id))
      .limit(limite)
      .offset((pagina - 1) * limite),
    db.select({ total: count() }).from(ordenesMantenimiento).where(donde),
  ])
  return { datos, total }
}

/**
 * Si la escritura falló porque el equipo ya tiene otra orden abierta: código
 * 23505 del índice único parcial. Drizzle envuelve el error de `pg` en `cause`.
 */
export function esOrdenAbiertaRepetida(error: unknown): boolean {
  const causa = error instanceof Error && error.cause ? error.cause : error
  return (
    typeof causa === 'object' &&
    causa !== null &&
    'code' in causa &&
    causa.code === '23505' &&
    'constraint' in causa &&
    causa.constraint === RESTRICCION_UNA_ABIERTA
  )
}
