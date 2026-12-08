import type { DatosTasaIsv, TasaIsvVigente } from '@equitrak/shared'
import type { Conexion, Db } from '../../shared/db.ts'
import { nombresDelPersonal } from '../auth/index.ts'
import { buscarTasaVigente, insertarTasa, type FilaTasaIsv } from './repository.ts'

/** Tasa que rige mientras el admin no fije otra: el 15 % (ADR 0012). */
export const TASA_ISV_POR_DEFECTO = '0.1500'

/** La tasa con que se emiten ahora las facturas, como `"0.1500"`. */
export async function tasaIsvVigente(db: Conexion): Promise<string> {
  return (await buscarTasaVigente(db))?.tasa ?? TASA_ISV_POR_DEFECTO
}

async function conNombre(db: Conexion, fila: FilaTasaIsv | null): Promise<TasaIsvVigente> {
  if (!fila) return { tasa: TASA_ISV_POR_DEFECTO, registradaEn: null, registradaPor: null }
  const nombres = await nombresDelPersonal(db, [fila.registradaPor])
  return {
    tasa: fila.tasa,
    registradaEn: fila.creadoEn.toISOString(),
    registradaPor: nombres.get(fila.registradaPor) ?? '',
  }
}

/** La tasa vigente con su fecha y quién la fijó; sin ninguna fijada, el 15 % por defecto. */
export async function verTasaIsvVigente(db: Db): Promise<TasaIsvVigente> {
  return conNombre(db, await buscarTasaVigente(db))
}

/**
 * Fija una tasa nueva a nombre del admin. No edita la anterior, que queda como
 * historial, y no cambia las facturas ya emitidas: cada una guarda su tasa.
 */
export async function fijarTasaIsv(
  db: Db,
  { tasa }: DatosTasaIsv,
  personalId: number,
): Promise<TasaIsvVigente> {
  return conNombre(db, await insertarTasa(db, { tasa, registradaPor: personalId }))
}
