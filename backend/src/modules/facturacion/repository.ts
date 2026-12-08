import type { FiltroDePago } from '@equitrak/shared'
import { and, asc, count, desc, eq, getTableColumns, isNull, sql, type SQL } from 'drizzle-orm'
import type { Conexion, Db, Transaccion } from '../../shared/db.ts'
import { facturas, lineasFactura, pagos, tasasIsv } from './schema.ts'

export type FilaTasaIsv = typeof tasasIsv.$inferSelect

export type FilaFactura = typeof facturas.$inferSelect

/** La factura con su saldo, como la da la lista. */
export type FilaFacturaConSaldo = FilaFactura & { saldo: string }

export type FilaLineaFactura = typeof lineasFactura.$inferSelect

export type FilaPago = typeof pagos.$inferSelect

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

/**
 * La factura bloqueada en exclusiva hasta que termine la transacción: un pago
 * simultáneo espera a que termine y ve el saldo que dejó. Null si no existe.
 */
export async function bloquearFactura(tx: Transaccion, id: number): Promise<FilaFactura | null> {
  const [fila] = await tx.select().from(facturas).where(eq(facturas.id, id)).for('update')
  return fila ?? null
}

/** Pagos de la factura en el orden en que se registraron. */
export function buscarPagos(db: Conexion, facturaId: number): Promise<FilaPago[]> {
  return db.select().from(pagos).where(eq(pagos.facturaId, facturaId)).orderBy(asc(pagos.id))
}

export async function insertarPago(
  tx: Transaccion,
  datos: typeof pagos.$inferInsert,
): Promise<FilaPago> {
  const [fila] = await tx.insert(pagos).values(datos).returning()
  return fila
}

/**
 * Saldo de cada factura en la consulta: el total menos la suma de sus pagos.
 * Las columnas van con su tabla, porque Drizzle no las califica en una consulta
 * de una sola tabla y la subconsulta las confundiría.
 */
const saldo = sql<string>`"facturas"."total" - coalesce((select sum("pagos"."monto") from "pagos" where "pagos"."factura_id" = "facturas"."id"), 0)`

/** Facturas vigentes pagadas (saldo 0) o con saldo pendiente; sin filtro, todas. */
function condicionDePago(pago: FiltroDePago | undefined): SQL | undefined {
  if (!pago) return undefined
  return and(isNull(facturas.anuladaEn), pago === 'pagada' ? sql`${saldo} = 0` : sql`${saldo} > 0`)
}

/**
 * Página de facturas, de la de mayor número a la de menor, cada una con su
 * saldo, y el total para paginar. Con `pago`, solo las vigentes pagadas o con
 * saldo pendiente.
 */
export async function buscarPaginaDeFacturas(
  db: Db,
  { pagina, limite, pago }: { pagina: number; limite: number; pago?: FiltroDePago },
): Promise<{ datos: FilaFacturaConSaldo[]; total: number }> {
  const condicion = condicionDePago(pago)
  const [datos, [{ total }]] = await Promise.all([
    db
      .select({ ...getTableColumns(facturas), saldo })
      .from(facturas)
      .where(condicion)
      .orderBy(desc(facturas.numero))
      .limit(limite)
      .offset((pagina - 1) * limite),
    db.select({ total: count() }).from(facturas).where(condicion),
  ])
  return { datos, total }
}
