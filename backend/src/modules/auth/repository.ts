import type { Db } from '../../shared/db.ts'
import { personal } from './schema.ts'

/** Datos de una cuenta que se pueden devolver: nunca incluyen el hash de la contraseña. */
export type CuentaPersonal = Pick<
  typeof personal.$inferSelect,
  'id' | 'nombreCompleto' | 'correo' | 'telefono' | 'rol' | 'estadoCuenta'
>

type NuevaCuenta = Pick<
  typeof personal.$inferInsert,
  'nombreCompleto' | 'correo' | 'telefono' | 'hashContrasena'
>

export async function insertarPersonal(db: Db, datos: NuevaCuenta): Promise<CuentaPersonal> {
  const [cuenta] = await db.insert(personal).values(datos).returning({
    id: personal.id,
    nombreCompleto: personal.nombreCompleto,
    correo: personal.correo,
    telefono: personal.telefono,
    rol: personal.rol,
    estadoCuenta: personal.estadoCuenta,
  })
  return cuenta
}
