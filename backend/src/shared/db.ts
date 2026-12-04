import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'

const carpetaMigraciones = fileURLToPath(new URL('../../drizzle', import.meta.url))

/**
 * Crea la conexión a PostgreSQL (un pool de `pg`) a partir de DATABASE_URL.
 * Las columnas se escriben en camelCase en TypeScript y en snake_case en la base (ADR 0015).
 */
export function crearDb(databaseUrl: string) {
  return drizzle({ connection: { connectionString: databaseUrl }, casing: 'snake_case' })
}

export type Db = ReturnType<typeof crearDb>

/** Aplica las migraciones pendientes de `backend/drizzle/` y cierra la conexión. */
export async function aplicarMigraciones(databaseUrl: string): Promise<void> {
  const db = crearDb(databaseUrl)
  try {
    await migrate(db, { migrationsFolder: carpetaMigraciones })
  } finally {
    await db.$client.end()
  }
}
