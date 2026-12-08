import { asc, eq } from 'drizzle-orm'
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
 * Estado de cada línea del alquiler, con las líneas bloqueadas hasta que termine
 * la transacción: si otra transacción está entregando una, espera a que termine
 * y lee el estado con que quedó.
 */
export async function bloquearLineasDelAlquiler(
  tx: Transaccion,
  alquilerId: number,
): Promise<FilaLinea['estado'][]> {
  const filas = await tx
    .select({ estado: lineasAlquiler.estado })
    .from(lineasAlquiler)
    .where(eq(lineasAlquiler.alquilerId, alquilerId))
    .orderBy(asc(lineasAlquiler.id))
    .for('update')
  return filas.map(({ estado }) => estado)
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
