// Ayudantes para las pruebas de integración contra PostgreSQL real (ADR 0010).
// setup.ts vacía la base antes de cada prueba y cierra la conexión al terminar.
import { sql } from 'drizzle-orm'
import { crearApp, type Dependencias } from '../app.ts'
import { EnviadorMensajesConsola } from '../modules/notificaciones/index.ts'
import { crearDb, ROL_API, type Db } from '../shared/db.ts'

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

// Conexiones por archivo de prueba: Vitest aísla los módulos de cada archivo.
let db: Db | undefined
let dbApi: Db | undefined

/**
 * Conexión con el rol dueño de las tablas, como las migraciones y los scripts:
 * prepara los datos de cada prueba y vacía la base. Se salta las políticas RLS.
 */
export function baseDePruebas(): Db {
  db ??= crearDb(urlBaseDePruebas())
  return db
}

/** Conexión con el rol de la API, el mismo que usa en producción (ADR 0015). */
export function baseDeLaApi(): Db {
  dbApi ??= crearDb(urlBaseDePruebas(), { rol: ROL_API })
  return dbApi
}

/**
 * Aplicación conectada a la base de pruebas con el rol de la API. La cookie de
 * sesión no es `Secure`, como en local, salvo que la prueba lo pida. Sin clave
 * de las tareas, y con un enviador de consola que no escribe en el log.
 */
export function crearAppDePrueba(opciones: Partial<Omit<Dependencias, 'db'>> = {}) {
  return crearApp({
    db: baseDeLaApi(),
    cookieSegura: false,
    claveTareas: undefined,
    enviadorMensajes: new EnviadorMensajesConsola(() => {}),
    ...opciones,
  })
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

/** Cierra las conexiones del archivo de prueba que se hayan abierto. */
export async function cerrarBaseDePruebas(): Promise<void> {
  await Promise.all([db?.$client.end(), dbApi?.$client.end()])
  db = undefined
  dbApi = undefined
}
