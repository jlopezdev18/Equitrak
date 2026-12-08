import { count, desc, eq, sql } from 'drizzle-orm'
import type { Conexion, Db, Transaccion } from '../../shared/db.ts'
import { facturas, lineasFactura, tasasIsv } from './schema.ts'

export type FilaTasaIsv = typeof tasasIsv.$inferSelect

export type FilaFactura = typeof facturas.$inferSelect

export type FilaLineaFactura = typeof lineasFactura.$inferSelect

/** La última tasa de ISV que fijó el admin, o null si no ha fijado ninguna. */
export async function buscarTasaVigente(db: Conexion): Promise<FilaTasaIsv | null> {
  const [fila] = await db.select().from(tasasIsv).orderBy(desc(tasasIsv.id)).limit(1)
  return fila ?? null
}

/** Añade la tasa que fija el admin; desde ese momento es la vigente. */
export async function insertarTasa(
  db: Db,
  datos: { tasa: string; registradaPor: number },
): Promise<FilaTasaIsv> {
  const [fila] = await db.insert(tasasIsv).values(datos).returning()
  return fila
}

/**
 * Siguiente número de factura. El upsert bloquea la fila del contador hasta que
 * termina la transacción que emite: una emisión simultánea espera y toma el
 * número siguiente, y si la emisión falla el número no se gasta.
 */
export async function siguienteNumero(tx: Transaccion): Promise<number> {
  const { rows } = await tx.execute<{ ultimo_numero: number }>(sql`
    insert into numeracion_facturas (id, ultimo_numero) values (1, 1)
    on conflict (id) do update set ultimo_numero = numeracion_facturas.ultimo_numero + 1
    returning ultimo_numero`)
  return rows[0].ultimo_numero
}

export async function insertarFactura(
  tx: Transaccion,
  datos: typeof facturas.$inferInsert,
): Promise<FilaFactura> {
  const [fila] = await tx.insert(facturas).values(datos).returning()
  return fila
}

export async function insertarLineasFactura(
  tx: Transaccion,
  lineas: (typeof lineasFactura.$inferInsert)[],
): Promise<void> {
  await tx.insert(lineasFactura).values(lineas)
}

export async function buscarFactura(db: Conexion, id: number): Promise<FilaFactura | null> {
  const [fila] = await db.select().from(facturas).where(eq(facturas.id, id))
  return fila ?? null
}

export async function buscarFacturaDelAlquiler(
  db: Conexion,
  alquilerId: number,
): Promise<FilaFactura | null> {
  const [fila] = await db.select().from(facturas).where(eq(facturas.alquilerId, alquilerId))
  return fila ?? null
}

/** Líneas de la factura en el orden en que se emitieron. */
export function buscarLineasFactura(db: Conexion, facturaId: number): Promise<FilaLineaFactura[]> {
  return db
    .select()
    .from(lineasFactura)
    .where(eq(lineasFactura.facturaId, facturaId))
    .orderBy(lineasFactura.id)
}

/** Página de facturas, de la de mayor número a la de menor, con el total para paginar. */
export async function buscarPaginaDeFacturas(
  db: Db,
  { pagina, limite }: { pagina: number; limite: number },
): Promise<{ datos: FilaFactura[]; total: number }> {
  const [datos, [{ total }]] = await Promise.all([
    db
      .select()
      .from(facturas)
      .orderBy(desc(facturas.numero))
      .limit(limite)
      .offset((pagina - 1) * limite),
    db.select({ total: count() }).from(facturas),
  ])
  return { datos, total }
}
