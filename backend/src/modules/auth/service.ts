import type { DatosRegistro } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { cifrarContrasena } from './contrasenas.ts'
import { insertarPersonal, type CuentaPersonal } from './repository.ts'

/** El correo se compara sin distinguir mayúsculas ni espacios externos. */
function normalizarCorreo(correo: string): string {
  return correo.trim().toLowerCase()
}

/**
 * Crea una cuenta pendiente de empleado (ADR 0006): no inicia sesión hasta que un
 * admin la apruebe. La contraseña se cifra tal como se escribió.
 */
export async function registrarCuenta(db: Db, datos: DatosRegistro): Promise<CuentaPersonal> {
  const cuenta = await insertarPersonal(db, {
    nombreCompleto: datos.name.trim(),
    correo: normalizarCorreo(datos.email),
    telefono: datos.phone.trim(),
    hashContrasena: await cifrarContrasena(datos.password),
  })

  if (!cuenta) {
    throw new ErrorApp(409, 'CORREO_REGISTRADO', 'Revise los campos marcados.', {
      email: 'Ya existe una cuenta con este correo electrónico.',
    })
  }

  return cuenta
}
