// Anulación de una factura (JOS-57, docs/facturacion.md): solo el admin la
// anula, y nunca se borra (ADR 0012).
import type { DatosAnulacion, DetalleFactura } from '@equitrak/shared'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { facturaNoEncontrada, verFactura } from './facturas.ts'
import { buscarFactura } from './repository.ts'
import { facturas } from './schema.ts'

function yaAnulada(): ErrorApp {
  return new ErrorApp(409, 'FACTURA_ANULADA', 'La factura ya está anulada.')
}

/**
 * Marca la factura vigente como anulada por ese admin, con la hora de ahora y el
 * motivo. Devuelve cuántas filas cambió: ninguna si no existe o ya está anulada.
 * La condición `anulada_en is null` se evalúa con la fila bloqueada, así que de
 * dos anulaciones simultáneas solo una cambia la fila.
 */
async function guardarAnulacion(
  db: Db,
  { facturaId, motivo, personalId }: { facturaId: number; motivo: string; personalId: number },
): Promise<number> {
  const filas = await db
    .update(facturas)
    .set({ anuladaEn: sql`now()`, anuladaPor: personalId, motivoAnulacion: motivo })
    .where(and(eq(facturas.id, facturaId), isNull(facturas.anuladaEn)))
    .returning({ id: facturas.id })
  return filas.length
}

/**
 * Anula la factura (solo admin; lo exige la ruta). Conserva su número, sus
 * importes, sus líneas y sus pagos: solo guarda la fecha, el admin y el motivo,
 * y desde entonces deja de contar en los ingresos. Una factura que no existe:
 * 404; ya anulada, también por otra anulación simultánea: 409.
 */
export async function anularFactura(
  db: Db,
  facturaId: number,
  { motivo }: DatosAnulacion,
  personalId: number,
): Promise<DetalleFactura> {
  if ((await guardarAnulacion(db, { facturaId, motivo, personalId })) === 0) {
    throw (await buscarFactura(db, facturaId)) ? yaAnulada() : facturaNoEncontrada()
  }
  return verFactura(db, facturaId)
}
