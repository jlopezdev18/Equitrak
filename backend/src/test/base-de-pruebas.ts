// Ayudantes para las pruebas de integración contra PostgreSQL real (ADR 0010).
// setup.ts vacía la base antes de cada prueba y cierra la conexión al terminar.
import { sql } from 'drizzle-orm'
import { crearApp } from '../app.ts'
import { crearDb, type Db } from '../shared/db.ts'

const URL_POR_DEFECTO = 'postgres://equitrak:equitrak@localhost:5433/equitrak_test'

/**
 * URL de la base de pruebas: TEST_DATABASE_URL o la base equitrak_test del
 * docker compose local. Exige que el nombre termine en _test, porque las pruebas
 * borran todos sus datos.
 */
export function urlBaseDePruebas(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.TEST_DATABASE_URL ?? URL_POR_DEFECTO
  const base = new URL(url).pathname.slice(1)

  if (!base.endsWith('_test')) {
    throw new Error(
      `TEST_DATABASE_URL debe apuntar a una base cuyo nombre termine en _test, y apunta a «${base}». Las pruebas borran sus datos.`,
    )
  }

  return url
}

// Una conexión por archivo de prueba: Vitest aísla los módulos de cada archivo.
let db: Db | undefined

/** Conexión a la base de pruebas. Cada prueba la recibe ya vacía. */
export function baseDePruebas(): Db {
  db ??= crearDb(urlBaseDePruebas())
  return db
}

/** Aplicación conectada a la base de pruebas, que cada prueba recibe ya vacía. */
export function crearAppDePrueba() {
  return crearApp({ db: baseDePruebas() })
}

/** Vacía todas las tablas del esquema public y reinicia sus contadores de id. */
export async function vaciarBaseDePruebas(): Promise<void> {
  const conexion = baseDePruebas()
  const { rows } = await conexion.execute<{ tabla: string }>(
    sql`select quote_ident(tablename) as tabla from pg_tables where schemaname = 'public'`,
  )
  if (rows.length === 0) return

  const tablas = rows.map(({ tabla }) => tabla).join(', ')
  await conexion.execute(sql.raw(`truncate table ${tablas} restart identity cascade`))
}

/** Cierra la conexión del archivo de prueba, si se abrió. */
export async function cerrarBaseDePruebas(): Promise<void> {
  await db?.$client.end()
  db = undefined
}
