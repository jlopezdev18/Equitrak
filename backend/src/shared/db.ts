import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'

const carpetaMigraciones = fileURLToPath(new URL('../../drizzle', import.meta.url))

/**
 * Rol de PostgreSQL de la API: sin BYPASSRLS, así que se le aplican las políticas
 * RLS (ADR 0015). Lo crea la migración 0007; en producción la API inicia sesión
 * con él y las migraciones, con el rol dueño de las tablas.
 */
export const ROL_API = 'equitrak_api'

interface OpcionesDb {
  /**
   * Rol que asume la conexión al abrirse, con `SET ROLE` como parámetro de inicio.
   * Solo funciona con conexiones directas: el pooler de Neon no admite `SET`.
   */
  rol?: string
}

/**
 * Crea la conexión a PostgreSQL (un pool de `pg`) a partir de DATABASE_URL.
 * Las columnas se escriben en camelCase en TypeScript y en snake_case en la base (ADR 0015).
 */
export function crearDb(databaseUrl: string, { rol }: OpcionesDb = {}) {
  return drizzle({
    connection: { connectionString: databaseUrl, ...(rol && { options: `-c role=${rol}` }) },
    casing: 'snake_case',
  })
}

export type Db = ReturnType<typeof crearDb>

/** Transacción abierta con `db.transaction()`, para las escrituras que deben hacerse juntas. */
export type Transaccion = Parameters<Parameters<Db['transaction']>[0]>[0]

/** La conexión o una transacción abierta, para las consultas que también se hacen dentro de otra escritura. */
export type Conexion = Db | Transaccion

/** Aplica las migraciones pendientes de `backend/drizzle/` y cierra la conexión. */
export async function aplicarMigraciones(databaseUrl: string): Promise<void> {
  const db = crearDb(databaseUrl)
  try {
    await migrate(db, { migrationsFolder: carpetaMigraciones })
  } finally {
    await db.$client.end()
  }
}
