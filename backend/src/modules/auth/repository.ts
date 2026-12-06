import { and, eq, ne } from 'drizzle-orm'
import type { Db } from '../../shared/db.ts'
import { personal, sesiones } from './schema.ts'

/**
 * Datos de una cuenta que se pueden devolver: nunca incluyen el hash de la
 * contraseña. `debeCambiarContrasena` indica que entró con una contraseña temporal.
 */
export type CuentaPersonal = Pick<
  typeof personal.$inferSelect,
  'id' | 'nombreCompleto' | 'correo' | 'telefono' | 'rol' | 'estadoCuenta' | 'debeCambiarContrasena'
>

/** Una cuenta con lo que hace falta para decidir si puede iniciar sesión. */
export type CuentaConCredenciales = CuentaPersonal &
  Pick<typeof personal.$inferSelect, 'activo' | 'hashContrasena'>

type NuevaCuenta = Pick<
  typeof personal.$inferInsert,
  'nombreCompleto' | 'correo' | 'telefono' | 'hashContrasena' | 'rol' | 'estadoCuenta'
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
  debeCambiarContrasena: personal.debeCambiarContrasena,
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

/** La sesión con su cuenta, o null si no existe. No comprueba si caducó. */
export async function buscarSesion(
  db: Db,
  id: Buffer,
): Promise<{ expiraEn: Date; cuenta: CuentaPersonal } | null> {
  const [fila] = await db
    .select({ expiraEn: sesiones.expiraEn, cuenta: columnasCuenta })
    .from(sesiones)
    .innerJoin(personal, eq(sesiones.personalId, personal.id))
    .where(eq(sesiones.id, id))
  return fila ?? null
}

export async function borrarSesion(db: Db, id: Buffer): Promise<void> {
  await db.delete(sesiones).where(eq(sesiones.id, id))
}

/** Hash de la contraseña de la cuenta, o null si no existe. */
export async function buscarHashContrasena(db: Db, id: number): Promise<string | null> {
  const [fila] = await db
    .select({ hashContrasena: personal.hashContrasena })
    .from(personal)
    .where(eq(personal.id, id))
  return fila?.hashContrasena ?? null
}

/**
 * Guarda la contraseña nueva, que ya no es temporal, y borra las demás sesiones de
 * la cuenta en la misma transacción. La sesión actual se conserva.
 */
export async function guardarContrasenaNueva(
  db: Db,
  id: number,
  hashContrasena: string,
  sesionActual: Buffer,
): Promise<CuentaPersonal | null> {
  return db.transaction(async (tx) => {
    const [cuenta] = await tx
      .update(personal)
      .set({ hashContrasena, debeCambiarContrasena: false })
      .where(eq(personal.id, id))
      .returning(columnasCuenta)
    if (cuenta) {
      await tx
        .delete(sesiones)
        .where(and(eq(sesiones.personalId, id), ne(sesiones.id, sesionActual)))
    }
    return cuenta ?? null
  })
}
