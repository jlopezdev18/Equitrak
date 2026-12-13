import { randomUUID } from 'node:crypto'
import type { DatosCambioContrasena, DatosLogin, DatosRegistro } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { cifrarContrasena, verificarContrasena } from './contrasenas.ts'
import {
  borrarSesion,
  buscarHashContrasena,
  buscarPorCorreo,
  buscarPorTelefono,
  buscarSesion,
  guardarContrasenaNueva,
  insertarPersonal,
  insertarSesion,
  restriccionUnicaViolada,
  type CuentaConCredenciales,
  type CuentaPersonal,
} from './repository.ts'
import { calcularExpiracion, generarToken, hashDelToken } from './sesiones.ts'

/** El correo se compara sin distinguir mayúsculas ni espacios externos. */
export function normalizarCorreo(correo: string): string {
  return correo.trim().toLowerCase()
}

type NuevaCuenta = Parameters<typeof insertarPersonal>[1]

/**
 * Guarda la cuenta. Un correo o un teléfono ya registrados responden 409 con el
 * error junto a su campo del formulario.
 */
export async function guardarCuenta(db: Db, datos: NuevaCuenta): Promise<CuentaPersonal> {
  try {
    return await insertarPersonal(db, datos)
  } catch (error) {
    const restriccion = restriccionUnicaViolada(error)
    if (restriccion === 'personal_correo_unique') {
      throw new ErrorApp(409, 'CORREO_REGISTRADO', 'Revise los campos marcados.', {
        email: 'Ya existe una cuenta con este correo electrónico.',
      })
    }
    if (restriccion === 'personal_telefono_unique') {
      throw new ErrorApp(409, 'TELEFONO_REGISTRADO', 'Revise los campos marcados.', {
        phone: 'Ya existe una cuenta con este teléfono.',
      })
    }
    throw error
  }
}

/**
 * Crea una cuenta pendiente de admin (ADR 0006): no inicia sesión hasta que otro
 * admin la apruebe. Los empleados no se registran: los crea un admin desde
 * «Personal» (JOS-73). La contraseña se cifra tal como se escribió.
 */
export async function registrarCuenta(db: Db, datos: DatosRegistro): Promise<CuentaPersonal> {
  return guardarCuenta(db, {
    nombreCompleto: datos.name.trim(),
    correo: normalizarCorreo(datos.email),
    telefono: datos.phone.trim(),
    hashContrasena: await cifrarContrasena(datos.password),
    rol: 'admin',
  })
}

export interface DatosAdmin {
  nombreCompleto: string
  correo: string
  telefono: string
  contrasena: string
}

/**
 * Crea una cuenta de admin aprobada, como el primer admin de `npm run seed:admin`
 * (ADR 0006). Si el correo ya está registrado no cambia nada y devuelve la cuenta
 * que existe, con `creada: false`.
 */
export async function crearAdmin(
  db: Db,
  datos: DatosAdmin,
): Promise<{ cuenta: CuentaPersonal; creada: boolean }> {
  const correo = normalizarCorreo(datos.correo)
  try {
    const nueva = await guardarCuenta(db, {
      nombreCompleto: datos.nombreCompleto.trim(),
      correo,
      telefono: datos.telefono.trim(),
      hashContrasena: await cifrarContrasena(datos.contrasena),
      rol: 'admin',
      estadoCuenta: 'aprobada',
    })
    return { cuenta: nueva, creada: true }
  } catch (error) {
    if (!(error instanceof ErrorApp && error.codigo === 'CORREO_REGISTRADO')) throw error
  }

  const existente = await buscarPorCorreo(db, correo)
  if (!existente) throw new Error(`No se pudo crear ni encontrar la cuenta ${correo}.`)
  const { activo: _activo, hashContrasena: _hash, ...cuenta } = existente
  return { cuenta, creada: false }
}

let hashFicticio: Promise<string> | undefined

/**
 * Si la cuenta no existe se verifica igualmente contra un hash de relleno, para
 * que el tiempo de respuesta no revele qué correos o teléfonos están registrados.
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

/**
 * Solo una cuenta aprobada y activa inicia sesión (ADR 0006). Se comprueba después
 * de la contraseña, para no revelar el estado de una cuenta a quien no la conoce.
 */
function comprobarQuePuedeEntrar({ activo, estadoCuenta }: CuentaConCredenciales): void {
  if (!activo) {
    throw new ErrorApp(
      403,
      'CUENTA_INACTIVA',
      'Su cuenta está desactivada. Comuníquese con un administrador.',
    )
  }
  if (estadoCuenta === 'pendiente') {
    throw new ErrorApp(
      403,
      'CUENTA_PENDIENTE',
      'Su cuenta está pendiente de aprobación. Un administrador debe aprobarla antes de que pueda iniciar sesión.',
    )
  }
}

/** La cuenta del correo, si lo escrito lleva @, o la del teléfono (JOS-73). */
function buscarPorIdentificador(db: Db, identificador: string) {
  return identificador.includes('@')
    ? buscarPorCorreo(db, normalizarCorreo(identificador))
    : buscarPorTelefono(db, identificador)
}

/**
 * Comprueba las credenciales y crea una sesión. Se entra con el correo o con el
 * teléfono, y el error no dice si alguno de los dos existe.
 */
export async function iniciarSesion(db: Db, datos: DatosLogin): Promise<SesionIniciada> {
  const encontrada = await buscarPorIdentificador(db, datos.identifier)
  const hash = encontrada?.hashContrasena ?? (await hashDeRelleno())
  const contrasenaValida = await verificarContrasena(datos.password, hash)

  if (!encontrada || !contrasenaValida) {
    throw new ErrorApp(
      401,
      'CREDENCIALES_INVALIDAS',
      'Correo electrónico, teléfono o contraseña incorrectos.',
    )
  }
  comprobarQuePuedeEntrar(encontrada)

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

/** Borra la sesión del token en el servidor. Sin token o sin sesión no hace nada. */
export async function cerrarSesion(db: Db, token: string | undefined): Promise<void> {
  if (token) await borrarSesion(db, hashDelToken(token))
}

/**
 * La cuenta de la sesión del token. Sin token, con una sesión borrada o caducada
 * responde 401; la caducada se borra al detectarla, sin una tarea aparte.
 */
export async function cuentaDeLaSesion(
  db: Db,
  token: string | undefined,
  ahora = new Date(),
): Promise<CuentaPersonal> {
  const noAutenticado = new ErrorApp(401, 'NO_AUTENTICADO', 'Inicie sesión para continuar.')
  if (!token) throw noAutenticado

  const id = hashDelToken(token)
  const sesion = await buscarSesion(db, id)
  if (!sesion) throw noAutenticado

  if (sesion.expiraEn <= ahora) {
    await borrarSesion(db, id)
    throw noAutenticado
  }

  return sesion.cuenta
}

/**
 * Cambia la contraseña temporal que generó un admin (ADR 0006). La nueva debe ser
 * distinta de la temporal, que el admin conoce. La sesión actual sigue abierta y
 * las demás de la cuenta se cierran. Solo vale con una contraseña temporal:
 * cambiar una contraseña normal queda fuera del alcance de JOS-41.
 */
export async function cambiarContrasenaTemporal(
  db: Db,
  cuenta: CuentaPersonal,
  { password }: DatosCambioContrasena,
  token: string,
): Promise<CuentaPersonal> {
  if (!cuenta.debeCambiarContrasena) {
    throw new ErrorApp(
      409,
      'CONTRASENA_NO_TEMPORAL',
      'Su contraseña no es temporal; no hace falta cambiarla.',
    )
  }

  const noAutenticado = new ErrorApp(401, 'NO_AUTENTICADO', 'Inicie sesión para continuar.')
  const hashActual = await buscarHashContrasena(db, cuenta.id)
  if (!hashActual) throw noAutenticado
  if (await verificarContrasena(password, hashActual)) {
    throw new ErrorApp(400, 'CONTRASENA_REPETIDA', 'Revise los campos marcados.', {
      password: 'La contraseña nueva debe ser distinta de la temporal.',
    })
  }

  const guardada = await guardarContrasenaNueva(
    db,
    cuenta.id,
    await cifrarContrasena(password),
    hashDelToken(token),
  )
  if (!guardada) throw noAutenticado
  return guardada
}
