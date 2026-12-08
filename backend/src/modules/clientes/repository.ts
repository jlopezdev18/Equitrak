import { and, asc, count, eq, ilike, inArray, or, type SQL } from 'drizzle-orm'
import type { DatosCliente } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { clientes } from './schema.ts'

export type Cliente = typeof clientes.$inferSelect

export interface FiltrosClientes {
  /** Texto que se busca en el nombre, el documento o el teléfono. */
  busqueda?: string
  activo?: boolean
}

export interface PaginaDeClientes {
  datos: Cliente[]
  total: number
}

/** `%` y `_` del texto buscado se tratan como caracteres normales en ILIKE. */
function contiene(texto: string): string {
  return `%${texto.replace(/[\\%_]/g, '\\$&')}%`
}

/**
 * Condición de la búsqueda. El teléfono se guarda en E.164 (+50499990000), así
 * que se compara con los dígitos del texto: «9999-0000» lo encuentra.
 */
function condicionDeBusqueda(busqueda: string): SQL | undefined {
  const digitos = busqueda.replace(/\D/g, '')
  return or(
    ilike(clientes.nombre, contiene(busqueda)),
    ilike(clientes.documento, contiene(busqueda)),
    digitos ? ilike(clientes.telefono, contiene(digitos)) : undefined,
  )
}

function condicion({ busqueda, activo }: FiltrosClientes): SQL | undefined {
  return and(
    busqueda ? condicionDeBusqueda(busqueda) : undefined,
    activo === undefined ? undefined : eq(clientes.activo, activo),
  )
}

/** Clientes del filtro ordenados por nombre, con el total para paginar. */
export async function listarClientes(
  db: Db,
  filtros: FiltrosClientes,
  { pagina, limite }: { pagina: number; limite: number },
): Promise<PaginaDeClientes> {
  const donde = condicion(filtros)
  const [datos, [{ total }]] = await Promise.all([
    db
      .select()
      .from(clientes)
      .where(donde)
      .orderBy(asc(clientes.nombre), asc(clientes.id))
      .limit(limite)
      .offset((pagina - 1) * limite),
    db.select({ total: count() }).from(clientes).where(donde),
  ])
  return { datos, total }
}

/** Clientes activos ordenados por nombre: a ellos se les pueden crear alquileres. */
export function buscarClientesActivos(db: Db): Promise<Cliente[]> {
  return db
    .select()
    .from(clientes)
    .where(eq(clientes.activo, true))
    .orderBy(asc(clientes.nombre), asc(clientes.id))
}

/** Los clientes de esos ids que existen, ordenados por nombre. */
export async function buscarClientes(db: Db, ids: readonly number[]): Promise<Cliente[]> {
  if (ids.length === 0) return []
  return db
    .select()
    .from(clientes)
    .where(inArray(clientes.id, [...ids]))
    .orderBy(asc(clientes.nombre), asc(clientes.id))
}

export async function buscarCliente(db: Db, id: number): Promise<Cliente | null> {
  const [cliente] = await db.select().from(clientes).where(eq(clientes.id, id))
  return cliente ?? null
}

/** Crea el cliente, o devuelve null si el documento ya está registrado. */
export async function insertarCliente(db: Db, datos: DatosCliente): Promise<Cliente | null> {
  const [cliente] = await db
    .insert(clientes)
    .values(datos)
    .onConflictDoNothing({ target: clientes.documento })
    .returning()
  return cliente ?? null
}

/**
 * Actualiza el cliente y lo devuelve, o null si no existe. Un documento repetido
 * lanza el error de la restricción `clientes_documento_unique`.
 */
export async function actualizarCliente(
  db: Db,
  id: number,
  datos: Partial<DatosCliente> & { activo?: boolean },
): Promise<Cliente | null> {
  const [cliente] = await db.update(clientes).set(datos).where(eq(clientes.id, id)).returning()
  return cliente ?? null
}

/** Si el error de una escritura se debe a un documento ya registrado. */
export function esDocumentoRepetido(error: unknown): boolean {
  const causa = error instanceof Error && error.cause ? error.cause : error
  return (
    typeof causa === 'object' &&
    causa !== null &&
    'constraint' in causa &&
    causa.constraint === 'clientes_documento_unique'
  )
}
