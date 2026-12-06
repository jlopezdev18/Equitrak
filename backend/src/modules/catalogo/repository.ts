import type { Categoria } from '@equitrak/shared'
import { asc, count, eq, sql } from 'drizzle-orm'
import type { Db } from '../../shared/db.ts'
import { categorias, equipos } from './schema.ts'

/** Código de PostgreSQL con que se rechazó la escritura. Drizzle envuelve el error de `pg` en `cause`. */
function codigoDeError(error: unknown): string | undefined {
  const causa = error instanceof Error && error.cause ? error.cause : error
  if (typeof causa !== 'object' || causa === null || !('code' in causa)) return undefined
  return typeof causa.code === 'string' ? causa.code : undefined
}

const VIOLA_UNICO = '23505'
const VIOLA_CLAVE_FORANEA = '23503'

/** Categorías con cuántos equipos agrupa cada una, ordenadas por nombre. */
function consultarCategorias(db: Db) {
  return db
    .select({ id: categorias.id, nombre: categorias.nombre, equipos: count(equipos.id) })
    .from(categorias)
    .leftJoin(equipos, eq(equipos.categoriaId, categorias.id))
    .groupBy(categorias.id)
    .orderBy(asc(sql`lower(${categorias.nombre})`), asc(categorias.id))
    .$dynamic()
}

export function listarCategorias(db: Db): Promise<Categoria[]> {
  return consultarCategorias(db)
}

export async function buscarCategoria(db: Db, id: number): Promise<Categoria | null> {
  const [categoria] = await consultarCategorias(db).where(eq(categorias.id, id))
  return categoria ?? null
}

/** Crea la categoría, o devuelve null si ya existe una con ese nombre. */
export async function insertarCategoria(db: Db, nombre: string): Promise<Categoria | null> {
  const [categoria] = await db
    .insert(categorias)
    .values({ nombre })
    .onConflictDoNothing()
    .returning({ id: categorias.id, nombre: categorias.nombre })
  return categoria ? { ...categoria, equipos: 0 } : null
}

export type ResultadoRenombrar = 'renombrada' | 'no-existe' | 'nombre-repetido'

export async function actualizarNombre(
  db: Db,
  id: number,
  nombre: string,
): Promise<ResultadoRenombrar> {
  try {
    const filas = await db
      .update(categorias)
      .set({ nombre })
      .where(eq(categorias.id, id))
      .returning({ id: categorias.id })
    return filas.length > 0 ? 'renombrada' : 'no-existe'
  } catch (error) {
    if (codigoDeError(error) === VIOLA_UNICO) return 'nombre-repetido'
    throw error
  }
}

export type ResultadoBorrar = 'borrada' | 'no-existe' | 'con-equipos'

/** Borra la categoría. La clave foránea de equipos impide borrar una que tenga equipos. */
export async function borrarCategoria(db: Db, id: number): Promise<ResultadoBorrar> {
  try {
    const filas = await db
      .delete(categorias)
      .where(eq(categorias.id, id))
      .returning({ id: categorias.id })
    return filas.length > 0 ? 'borrada' : 'no-existe'
  } catch (error) {
    if (codigoDeError(error) === VIOLA_CLAVE_FORANEA) return 'con-equipos'
    throw error
  }
}
