import { randomUUID } from 'node:crypto'
import type { DatosLogin, DatosRegistro } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { cifrarContrasena, verificarContrasena } from './contrasenas.ts'
import {
  buscarPorCorreo,
  insertarPersonal,
  insertarSesion,
  type CuentaPersonal,
} from './repository.ts'
import { calcularExpiracion, generarToken, hashDelToken } from './sesiones.ts'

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

let hashFicticio: Promise<string> | undefined

/**
 * Si el correo no existe se verifica igualmente contra un hash de relleno, para
 * que el tiempo de respuesta no revele qué correos están registrados.
 */
function hashDeRelleno(): Promise<string> {
  hashFicticio ??= cifrarContrasena(randomUUID())
  return hashFicticio
}

export interface SesionIniciada {
  cuenta: CuentaPersonal
  /** Valor de la cookie; solo se guarda su hash. */
  token: string
  recordarme: boolean
}

/** Comprueba las credenciales y crea una sesión. El error no dice si el correo existe. */
export async function iniciarSesion(db: Db, datos: DatosLogin): Promise<SesionIniciada> {
  const encontrada = await buscarPorCorreo(db, normalizarCorreo(datos.email))
  const hash = encontrada?.hashContrasena ?? (await hashDeRelleno())
  const contrasenaValida = await verificarContrasena(datos.password, hash)

  if (!encontrada || !contrasenaValida) {
    throw new ErrorApp(
      401,
      'CREDENCIALES_INVALIDAS',
      'Correo electrónico o contraseña incorrectos.',
    )
  }

  const { activo: _activo, hashContrasena: _hash, ...cuenta } = encontrada
  const token = generarToken()
  await insertarSesion(db, {
    id: hashDelToken(token),
    personalId: cuenta.id,
    expiraEn: calcularExpiracion(datos.remember),
    recordarme: datos.remember,
  })

  return { cuenta, token, recordarme: datos.remember }
}
