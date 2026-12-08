import type { DatosEquipo } from '@equitrak/shared'
import { and, asc, count, eq, ilike, inArray, or, type SQL } from 'drizzle-orm'
import type { Conexion, Db, Transaccion } from '../../../shared/db.ts'
import { categorias, equipos } from '../schema.ts'

/** Equipo del catálogo, sin su estado físico, que guarda seguimiento. */
export type EquipoDelCatalogo = Omit<typeof equipos.$inferSelect, 'creadoEn'>

/** Equipo con el nombre de su categoría, como lo muestran la lista y el detalle. */
export type FilaEquipo = typeof equipos.$inferSelect & { categoria: string }

export interface FiltrosEquipos {
  /** Texto que se busca en el código interno, el número de serie o el nombre. */
  busqueda?: string
  categoriaId?: number
  /** Solo estos equipos: los que seguimiento tiene en el estado pedido. */
  ids?: number[]
}

const columnasDelCatalogo = {
  id: equipos.id,
  categoriaId: equipos.categoriaId,
  codigoInterno: equipos.codigoInterno,
  numeroSerie: equipos.numeroSerie,
  nombre: equipos.nombre,
  tarifaDiaria: equipos.tarifaDiaria,
}

const columnasDeLaFila = {
  ...columnasDelCatalogo,
  categoria: categorias.nombre,
  creadoEn: equipos.creadoEn,
}

/** `%` y `_` del texto buscado se tratan como caracteres normales en ILIKE. */
function contiene(texto: string): string {
  return `%${texto.replace(/[\\%_]/g, '\\$&')}%`
}

function condicion({ busqueda, categoriaId, ids }: FiltrosEquipos): SQL | undefined {
  return and(
    busqueda
      ? or(
          ilike(equipos.codigoInterno, contiene(busqueda)),
          ilike(equipos.numeroSerie, contiene(busqueda)),
          ilike(equipos.nombre, contiene(busqueda)),
        )
      : undefined,
    categoriaId === undefined ? undefined : eq(equipos.categoriaId, categoriaId),
    ids === undefined ? undefined : inArray(equipos.id, ids),
  )
}

/** Equipos del filtro ordenados por código interno, con el total para paginar. */
export async function listarEquipos(
  db: Db,
  filtros: FiltrosEquipos,
  { pagina, limite }: { pagina: number; limite: number },
): Promise<{ datos: FilaEquipo[]; total: number }> {
  if (filtros.ids?.length === 0) return { datos: [], total: 0 }

  const donde = condicion(filtros)
  const [datos, [{ total }]] = await Promise.all([
    db
      .select(columnasDeLaFila)
      .from(equipos)
      .innerJoin(categorias, eq(categorias.id, equipos.categoriaId))
      .where(donde)
      .orderBy(asc(equipos.codigoInterno), asc(equipos.id))
      .limit(limite)
      .offset((pagina - 1) * limite),
    db.select({ total: count() }).from(equipos).where(donde),
  ])
  return { datos, total }
}

export async function buscarEquipo(db: Db, id: number): Promise<FilaEquipo | null> {
  const [equipo] = await db
    .select(columnasDeLaFila)
    .from(equipos)
    .innerJoin(categorias, eq(categorias.id, equipos.categoriaId))
    .where(eq(equipos.id, id))
  return equipo ?? null
}

export function buscarEquiposDelCatalogo(
  db: Conexion,
  ids: number[],
): Promise<EquipoDelCatalogo[]> {
  if (ids.length === 0) return Promise.resolve([])
  return db
    .select(columnasDelCatalogo)
    .from(equipos)
    .where(inArray(equipos.id, ids))
    .orderBy(asc(equipos.id))
}

/** Todos los equipos ordenados por código interno, sin su categoría. */
export function buscarTodosLosEquipos(db: Conexion): Promise<EquipoDelCatalogo[]> {
  return db
    .select(columnasDelCatalogo)
    .from(equipos)
    .orderBy(asc(equipos.codigoInterno), asc(equipos.id))
}

/** Todos los equipos con el nombre de su categoría y el instante de su alta. */
export function buscarEquiposConCategoria(
  db: Conexion,
): Promise<
  Array<
    Pick<FilaEquipo, 'id' | 'codigoInterno' | 'nombre' | 'categoriaId' | 'categoria' | 'creadoEn'>
  >
> {
  return db
    .select({
      id: equipos.id,
      codigoInterno: equipos.codigoInterno,
      nombre: equipos.nombre,
      categoriaId: equipos.categoriaId,
      categoria: categorias.nombre,
      creadoEn: equipos.creadoEn,
    })
    .from(equipos)
    .innerJoin(categorias, eq(categorias.id, equipos.categoriaId))
    .orderBy(asc(equipos.codigoInterno), asc(equipos.id))
}

/**
 * Crea el equipo dentro de la transacción del alta y devuelve su id. Un código o
 * una serie repetidos, o una categoría que no existe, lanzan el error de su restricción.
 */
export async function insertarEquipo(tx: Transaccion, datos: DatosEquipo): Promise<number> {
  const [{ id }] = await tx.insert(equipos).values(datos).returning({ id: equipos.id })
  return id
}

/** Guarda los cambios del equipo. Lanza el error de la restricción que se viole. */
export async function actualizarEquipo(
  db: Db,
  id: number,
  datos: Partial<DatosEquipo>,
): Promise<void> {
  await db.update(equipos).set(datos).where(eq(equipos.id, id))
}

/** Código de PostgreSQL y restricción con que se rechazó una escritura. Drizzle envuelve el error de `pg` en `cause`. */
export function errorDeEscritura(error: unknown): { codigo?: string; restriccion?: string } {
  const causa = error instanceof Error && error.cause ? error.cause : error
  if (typeof causa !== 'object' || causa === null) return {}
  return {
    codigo: 'code' in causa && typeof causa.code === 'string' ? causa.code : undefined,
    restriccion:
      'constraint' in causa && typeof causa.constraint === 'string' ? causa.constraint : undefined,
  }
}
