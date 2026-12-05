import { eq } from 'drizzle-orm'
import type { Db } from '../../shared/db.ts'
import { personal, sesiones } from './schema.ts'

/** Datos de una cuenta que se pueden devolver: nunca incluyen el hash de la contraseña. */
export type CuentaPersonal = Pick<
  typeof personal.$inferSelect,
  'id' | 'nombreCompleto' | 'correo' | 'telefono' | 'rol' | 'estadoCuenta'
>

/** Una cuenta con lo que hace falta para decidir si puede iniciar sesión. */
export type CuentaConCredenciales = CuentaPersonal &
  Pick<typeof personal.$inferSelect, 'activo' | 'hashContrasena'>

type NuevaCuenta = Pick<
  typeof personal.$inferInsert,
  'nombreCompleto' | 'correo' | 'telefono' | 'hashContrasena'
>

type NuevaSesion = Pick<
  typeof sesiones.$inferInsert,
  'id' | 'personalId' | 'expiraEn' | 'recordarme'
>

const columnasCuenta = {
  id: personal.id,
  nombreCompleto: personal.nombreCompleto,
  correo: personal.correo,
  telefono: personal.telefono,
  rol: personal.rol,
  estadoCuenta: personal.estadoCuenta,
}

/** Crea la cuenta, o devuelve null si el correo ya está registrado. */
export async function insertarPersonal(db: Db, datos: NuevaCuenta): Promise<CuentaPersonal | null> {
  const [cuenta] = await db
    .insert(personal)
    .values(datos)
    .onConflictDoNothing({ target: personal.correo })
    .returning(columnasCuenta)
  return cuenta ?? null
}

/** Busca la cuenta por su correo ya normalizado, o devuelve null si no existe. */
export async function buscarPorCorreo(
  db: Db,
  correo: string,
): Promise<CuentaConCredenciales | null> {
  const [cuenta] = await db
    .select({
      ...columnasCuenta,
      activo: personal.activo,
      hashContrasena: personal.hashContrasena,
    })
    .from(personal)
    .where(eq(personal.correo, correo))
  return cuenta ?? null
}

export async function insertarSesion(db: Db, sesion: NuevaSesion): Promise<void> {
  await db.insert(sesiones).values(sesion)
}
