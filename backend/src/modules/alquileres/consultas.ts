// Consultas de la lista de alquileres: la página con sus filtros, resueltos en
// la base, las líneas de esa página y los clientes que tienen alquileres.
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  not,
  type SQL,
} from 'drizzle-orm'
import type { EstadoAlquiler } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import type { FilaAlquiler, FilaLinea } from './repository.ts'
import { alquileres, lineasAlquiler } from './schema.ts'

export interface FiltrosAlquileres {
  estado?: EstadoAlquiler
  clienteId?: number
  /** true: solo los vencidos; false: solo los que no lo están. */
  vencidos?: boolean
  /** Alquileres con alguna línea que termina este día o después. */
  desde?: string
  /** Alquileres con alguna línea que empieza este día o antes. */
  hasta?: string
}

/** Si el alquiler de la fila tiene alguna línea que cumple la condición. */
function algunaLinea(db: Db, condicion: SQL | undefined): SQL {
  return exists(
    db
      .select({ id: lineasAlquiler.id })
      .from(lineasAlquiler)
      .where(and(eq(lineasAlquiler.alquilerId, alquileres.id), condicion)),
  )
}

/**
 * El estado deducido (`estadoDelAlquiler`, ADR 0013) como condición de SQL, para
 * filtrar y paginar en la base. Sigue el mismo orden: cancelado, devuelto cuando
 * ninguna línea queda sin devolver, entregado desde la primera entrega y, si no,
 * reservado.
 */
function condicionDeEstado(db: Db, estado: EstadoAlquiler): SQL | undefined {
  const noCancelado = isNull(alquileres.canceladoEn)
  const algunaSinDevolver = algunaLinea(db, ne(lineasAlquiler.estado, 'devuelta'))
  const algunaEntregada = algunaLinea(db, inArray(lineasAlquiler.estado, ['entregada', 'devuelta']))
  const condiciones: Record<EstadoAlquiler, SQL | undefined> = {
    cancelado: isNotNull(alquileres.canceladoEn),
    devuelto: and(noCancelado, not(algunaSinDevolver)),
    entregado: and(noCancelado, algunaSinDevolver, algunaEntregada),
    reservado: and(noCancelado, algunaSinDevolver, not(algunaEntregada)),
  }
  return condiciones[estado]
}

/** Vencido (`estaVencido`): alguna línea entregada terminó antes de `hoy`. */
function condicionDeVencido(db: Db, vencidos: boolean, hoy: string): SQL {
  const vencido = algunaLinea(
    db,
    and(eq(lineasAlquiler.estado, 'entregada'), lt(lineasAlquiler.fechaFin, hoy)),
  )
  return vencidos ? vencido : not(vencido)
}

function condicion(
  db: Db,
  { estado, clienteId, vencidos, desde, hasta }: FiltrosAlquileres,
  hoy: string,
): SQL | undefined {
  return and(
    estado === undefined ? undefined : condicionDeEstado(db, estado),
    clienteId === undefined ? undefined : eq(alquileres.clienteId, clienteId),
    vencidos === undefined ? undefined : condicionDeVencido(db, vencidos, hoy),
    desde === undefined && hasta === undefined
      ? undefined
      : algunaLinea(
          db,
          and(
            desde === undefined ? undefined : gte(lineasAlquiler.fechaFin, desde),
            hasta === undefined ? undefined : lte(lineasAlquiler.fechaInicio, hasta),
          ),
        ),
  )
}

/**
 * Alquileres del filtro, del más reciente al más antiguo, con el total para
 * paginar. `hoy` es el día en Tegucigalpa con el que se decide si está vencido.
 */
export async function buscarPaginaDeAlquileres(
  db: Db,
  filtros: FiltrosAlquileres,
  hoy: string,
  { pagina, limite }: { pagina: number; limite: number },
): Promise<{ filas: FilaAlquiler[]; total: number }> {
  const donde = condicion(db, filtros, hoy)
  const [filas, [{ total }]] = await Promise.all([
    db
      .select()
      .from(alquileres)
      .where(donde)
      .orderBy(desc(alquileres.id))
      .limit(limite)
      .offset((pagina - 1) * limite),
    db.select({ total: count() }).from(alquileres).where(donde),
  ])
  return { filas, total }
}

/** Líneas de esos alquileres, en el orden en que se crearon. */
export async function buscarLineasDeAlquileres(
  db: Db,
  alquilerIds: readonly number[],
): Promise<FilaLinea[]> {
  if (alquilerIds.length === 0) return []
  return db
    .select()
    .from(lineasAlquiler)
    .where(inArray(lineasAlquiler.alquilerId, [...alquilerIds]))
    .orderBy(asc(lineasAlquiler.id))
}

/** Ids de los clientes que tienen algún alquiler. */
export async function buscarClientesConAlquileres(db: Db): Promise<number[]> {
  const filas = await db.selectDistinct({ clienteId: alquileres.clienteId }).from(alquileres)
  return filas.map(({ clienteId }) => clienteId)
}
