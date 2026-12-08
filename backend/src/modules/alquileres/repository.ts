import { and, asc, eq } from 'drizzle-orm'
import type { Conexion, Transaccion } from '../../shared/db.ts'
import { alquileres, lineasAlquiler } from './schema.ts'

export type FilaAlquiler = typeof alquileres.$inferSelect

export type FilaLinea = typeof lineasAlquiler.$inferSelect

/** Restricción de exclusión de la migración 0003 (ADR 0004). */
const RESTRICCION_SIN_SOLAPES = 'lineas_alquiler_sin_solapes'

/** Crea el alquiler dentro de la transacción de la reserva y devuelve su id. */
export async function insertarAlquiler(
  tx: Transaccion,
  datos: { clienteId: number; obra: string; registradoPor: number },
): Promise<number> {
  const [{ id }] = await tx.insert(alquileres).values(datos).returning({ id: alquileres.id })
  return id
}

/**
 * Crea una línea reservada. Si el equipo ya está en otra línea activa con días
 * en común, PostgreSQL la rechaza con la restricción de exclusión (ver `esSolape`).
 */
export async function insertarLinea(
  tx: Transaccion,
  linea: {
    alquilerId: number
    equipoId: number
    fechaInicio: string
    fechaFin: string
    tarifaDiaria: string
  },
): Promise<void> {
  await tx.insert(lineasAlquiler).values(linea)
}

export async function buscarAlquiler(db: Conexion, id: number): Promise<FilaAlquiler | null> {
  const [alquiler] = await db.select().from(alquileres).where(eq(alquileres.id, id))
  return alquiler ?? null
}

/** Líneas del alquiler en el orden en que se crearon. */
export function buscarLineas(db: Conexion, alquilerId: number): Promise<FilaLinea[]> {
  return db
    .select()
    .from(lineasAlquiler)
    .where(eq(lineasAlquiler.alquilerId, alquilerId))
    .orderBy(asc(lineasAlquiler.id))
}

/**
 * El alquiler, bloqueado en modo compartido hasta que termine la transacción:
 * nadie puede cancelarlo mientras tanto, pero sí entregar otras de sus líneas.
 * Null si no existe.
 */
export async function bloquearAlquiler(tx: Transaccion, id: number): Promise<FilaAlquiler | null> {
  const [alquiler] = await tx.select().from(alquileres).where(eq(alquileres.id, id)).for('share')
  return alquiler ?? null
}

/**
 * La línea del alquiler, bloqueada hasta que termine la transacción para que dos
 * entregas simultáneas no partan las dos de la línea reservada. Null si no existe
 * o es de otro alquiler.
 */
export async function bloquearLinea(
  tx: Transaccion,
  { alquilerId, lineaId }: { alquilerId: number; lineaId: number },
): Promise<FilaLinea | null> {
  const [linea] = await tx
    .select()
    .from(lineasAlquiler)
    .where(and(eq(lineasAlquiler.id, lineaId), eq(lineasAlquiler.alquilerId, alquilerId)))
    .for('update')
  return linea ?? null
}

/** Marca la línea como entregada ese día. */
export async function marcarEntregada(
  tx: Transaccion,
  { lineaId, fechaEntrega }: { lineaId: number; fechaEntrega: string },
): Promise<void> {
  await tx
    .update(lineasAlquiler)
    .set({ estado: 'entregada', fechaEntrega })
    .where(eq(lineasAlquiler.id, lineaId))
}

/** Marca la línea como devuelta ese día, con su cargo por retraso y la condición del equipo. */
export async function marcarDevuelta(
  tx: Transaccion,
  {
    lineaId,
    fechaDevolucion,
    cargoPorRetraso,
    devueltaConDanos,
  }: {
    lineaId: number
    fechaDevolucion: string
    cargoPorRetraso: string
    devueltaConDanos: boolean
  },
): Promise<void> {
  await tx
    .update(lineasAlquiler)
    .set({ estado: 'devuelta', fechaDevolucion, cargoPorRetraso, devueltaConDanos })
    .where(eq(lineasAlquiler.id, lineaId))
}

/**
 * Si la escritura falló porque el equipo ya tiene otra línea activa con días en
 * común: código 23P01 de la restricción de exclusión. Drizzle envuelve el error
 * de `pg` en `cause`.
 */
export function esSolape(error: unknown): boolean {
  const causa = error instanceof Error && error.cause ? error.cause : error
  return (
    typeof causa === 'object' &&
    causa !== null &&
    'code' in causa &&
    causa.code === '23P01' &&
    'constraint' in causa &&
    causa.constraint === RESTRICCION_SIN_SOLAPES
  )
}

/**
 * Si PostgreSQL abortó la transacción por un interbloqueo (código 40P01). Pasa
 * cuando dos reservas insertan a la vez líneas que chocan: cada una espera a la
 * otra al comprobar la restricción de exclusión y PostgreSQL aborta una.
 */
export function esInterbloqueo(error: unknown): boolean {
  const causa = error instanceof Error && error.cause ? error.cause : error
  return typeof causa === 'object' && causa !== null && 'code' in causa && causa.code === '40P01'
}

/**
 * El alquiler que se va a cancelar, bloqueado en exclusiva hasta que termine la
 * transacción: una segunda cancelación o una entrega simultáneas esperan a que
 * termine y ven el alquiler ya cancelado. Null si no existe.
 */
export async function bloquearAlquilerParaCancelar(
  tx: Transaccion,
  id: number,
): Promise<FilaAlquiler | null> {
  const [alquiler] = await tx.select().from(alquileres).where(eq(alquileres.id, id)).for('update')
  return alquiler ?? null
}

/**
 * Las líneas del alquiler en el orden en que se crearon, bloqueadas hasta que
 * termine la transacción. Si otra transacción está entregando o devolviendo una,
 * espera a que termine y lee la línea como quedó. Se bloquean siempre en el mismo
 * orden, así que dos transacciones que bloquean todas no se esperan en círculo.
 */
export function bloquearLineasDelAlquiler(
  tx: Transaccion,
  alquilerId: number,
): Promise<FilaLinea[]> {
  return tx
    .select()
    .from(lineasAlquiler)
    .where(eq(lineasAlquiler.alquilerId, alquilerId))
    .orderBy(asc(lineasAlquiler.id))
    .for('update')
}

/** Marca el alquiler como cancelado ahora por ese miembro del personal y cancela todas sus líneas. */
export async function guardarCancelacion(
  tx: Transaccion,
  { alquilerId, personalId }: { alquilerId: number; personalId: number },
): Promise<void> {
  await tx
    .update(alquileres)
    .set({ canceladoEn: new Date(), canceladoPor: personalId })
    .where(eq(alquileres.id, alquilerId))
  await tx
    .update(lineasAlquiler)
    .set({ estado: 'cancelada' })
    .where(eq(lineasAlquiler.alquilerId, alquilerId))
}
