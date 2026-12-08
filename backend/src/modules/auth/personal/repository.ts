// SQL de la gestión del personal. Las tablas son del módulo auth (schema.ts).
import type { MiembroPersonal } from '@equitrak/shared'
import { and, asc, count, eq, inArray, type SQL } from 'drizzle-orm'
import type { Conexion, Db } from '../../../shared/db.ts'
import { personal, sesiones } from '../schema.ts'

export interface FiltrosPersonal {
  /** Solo las cuentas pendientes que nadie ha rechazado aún. */
  soloPendientes: boolean
}

export interface Paginacion {
  pagina: number
  limite: number
}

const columnasMiembro = {
  id: personal.id,
  nombreCompleto: personal.nombreCompleto,
  correo: personal.correo,
  telefono: personal.telefono,
  rol: personal.rol,
  estadoCuenta: personal.estadoCuenta,
  activo: personal.activo,
}

function condicion({ soloPendientes }: FiltrosPersonal): SQL | undefined {
  if (!soloPendientes) return undefined
  return and(eq(personal.estadoCuenta, 'pendiente'), eq(personal.activo, true))
}

/** Miembros del filtro ordenados por nombre, con el total para paginar. */
export async function listarPersonal(
  db: Db,
  filtros: FiltrosPersonal,
  { pagina, limite }: Paginacion,
): Promise<{ datos: MiembroPersonal[]; total: number }> {
  const donde = condicion(filtros)
  const [datos, [{ total }]] = await Promise.all([
    db
      .select(columnasMiembro)
      .from(personal)
      .where(donde)
      .orderBy(asc(personal.nombreCompleto), asc(personal.id))
      .limit(limite)
      .offset((pagina - 1) * limite),
    db.select({ total: count() }).from(personal).where(donde),
  ])
  return { datos, total }
}

export async function buscarMiembro(db: Db, id: number): Promise<MiembroPersonal | null> {
  const [miembro] = await db.select(columnasMiembro).from(personal).where(eq(personal.id, id))
  return miembro ?? null
}

type CambiosMiembro = Partial<
  Pick<
    typeof personal.$inferInsert,
    'rol' | 'activo' | 'estadoCuenta' | 'hashContrasena' | 'debeCambiarContrasena'
  >
>

/**
 * Guarda los cambios del miembro y, si se pide, borra todas sus sesiones en la
 * misma transacción (ADR 0006): su siguiente petición ya no tiene sesión.
 */
export async function actualizarMiembro(
  db: Db,
  id: number,
  cambios: CambiosMiembro,
  { borrarSesiones }: { borrarSesiones: boolean },
): Promise<MiembroPersonal | null> {
  return db.transaction(async (tx) => {
    const [miembro] = await tx
      .update(personal)
      .set(cambios)
      .where(eq(personal.id, id))
      .returning(columnasMiembro)
    if (miembro && borrarSesiones) {
      await tx.delete(sesiones).where(eq(sesiones.personalId, id))
    }
    return miembro ?? null
  })
}

/** Nombre completo de cada miembro pedido que existe, por id. */
export async function nombresDelPersonal(
  db: Conexion,
  ids: number[],
): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map()

  const filas = await db
    .select({ id: personal.id, nombreCompleto: personal.nombreCompleto })
    .from(personal)
    .where(inArray(personal.id, [...new Set(ids)]))
  return new Map(filas.map(({ id, nombreCompleto }) => [id, nombreCompleto]))
}
