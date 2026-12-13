// Reglas de la gestión del personal por el admin (docs/personal.md, ADR 0006).
import type {
  CambioPersonal,
  ContrasenaTemporalGenerada,
  DatosAprobacion,
  DatosNuevoEmpleado,
  MiembroPersonal,
} from '@equitrak/shared'
import type { Db } from '../../../shared/db.ts'
import { ErrorApp } from '../../../shared/errors.ts'
import { cifrarContrasena, generarContrasenaTemporal } from '../contrasenas.ts'
import { guardarCuenta, normalizarCorreo } from '../service.ts'
import { actualizarMiembro, buscarMiembro } from './repository.ts'

export function miembroNoEncontrado(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'El miembro del personal no existe.')
}

function cuentaPendiente(): ErrorApp {
  return new ErrorApp(409, 'CUENTA_PENDIENTE', 'Apruebe o rechace la cuenta antes de cambiarla.')
}

async function miembroExistente(db: Db, id: number): Promise<MiembroPersonal> {
  const miembro = await buscarMiembro(db, id)
  if (!miembro) throw miembroNoEncontrado()
  return miembro
}

/**
 * Crea un empleado aprobado y activo (JOS-73): los empleados no se registran,
 * los crea un admin. El correo es opcional, porque entran con su teléfono. La
 * contraseña es definitiva y se cifra tal como se escribió.
 */
export async function crearEmpleado(db: Db, datos: DatosNuevoEmpleado): Promise<MiembroPersonal> {
  const correo = datos.email.trim() === '' ? null : normalizarCorreo(datos.email)
  const { id } = await guardarCuenta(db, {
    nombreCompleto: datos.name.trim(),
    correo,
    telefono: datos.phone.trim(),
    hashContrasena: await cifrarContrasena(datos.password),
    rol: 'empleado',
    estadoCuenta: 'aprobada',
  })
  return miembroExistente(db, id)
}

/**
 * Aprueba o rechaza una cuenta pendiente. Rechazarla la deja inactiva en lugar de
 * borrarla (ADR 0012); una cuenta rechazada se puede aprobar más tarde.
 */
export async function decidirAprobacion(
  db: Db,
  id: number,
  { decision }: DatosAprobacion,
): Promise<MiembroPersonal> {
  const miembro = await miembroExistente(db, id)
  if (miembro.estadoCuenta !== 'pendiente') {
    throw new ErrorApp(409, 'CUENTA_NO_PENDIENTE', 'La cuenta ya está aprobada.')
  }

  const aprobar = decision === 'aprobar'
  const guardado = await actualizarMiembro(
    db,
    id,
    aprobar ? { estadoCuenta: 'aprobada', activo: true } : { activo: false },
    { borrarSesiones: !aprobar },
  )
  if (!guardado) throw miembroNoEncontrado()
  return guardado
}

/**
 * Cambia el rol o desactiva y reactiva a un miembro aprobado. Desactivarlo o
 * cambiarle el rol borra sus sesiones, así que su siguiente petición ya no tiene
 * sesión (ADR 0006). Un admin no puede desactivarse ni quitarse el rol a sí mismo,
 * lo que además garantiza que siempre quede un admin activo.
 */
export async function cambiarMiembro(
  db: Db,
  id: number,
  cambio: CambioPersonal,
  actorId: number,
): Promise<MiembroPersonal> {
  const miembro = await miembroExistente(db, id)
  if (miembro.estadoCuenta === 'pendiente') throw cuentaPendiente()

  const desactiva = cambio.activo === false && miembro.activo
  const cambiaRol = cambio.rol !== undefined && cambio.rol !== miembro.rol
  if (id === actorId && (desactiva || cambiaRol)) {
    throw new ErrorApp(
      409,
      'CAMBIO_PROPIO',
      'No puede desactivarse ni quitarse el rol de admin a sí mismo.',
    )
  }

  const guardado = await actualizarMiembro(db, id, cambio, {
    borrarSesiones: desactiva || cambiaRol,
  })
  if (!guardado) throw miembroNoEncontrado()
  return guardado
}

/**
 * «¿Olvidó su contraseña?» (ADR 0006): genera una contraseña temporal para un
 * miembro aprobado y activo, guarda su hash y borra sus sesiones en la misma
 * transacción. El miembro debe cambiarla al iniciar sesión. La contraseña solo se
 * devuelve aquí, una vez, y no se registra en logs.
 */
export async function restablecerConContrasenaTemporal(
  db: Db,
  id: number,
  actorId: number,
): Promise<ContrasenaTemporalGenerada> {
  const miembro = await miembroExistente(db, id)
  if (id === actorId) {
    throw new ErrorApp(
      409,
      'CAMBIO_PROPIO',
      'No puede generarse una contraseña temporal a sí mismo.',
    )
  }
  if (miembro.estadoCuenta === 'pendiente') throw cuentaPendiente()
  if (!miembro.activo) {
    throw new ErrorApp(
      409,
      'CUENTA_INACTIVA',
      'Reactive la cuenta antes de generar una contraseña temporal.',
    )
  }

  const contrasenaTemporal = generarContrasenaTemporal()
  const guardado = await actualizarMiembro(
    db,
    id,
    { hashContrasena: await cifrarContrasena(contrasenaTemporal), debeCambiarContrasena: true },
    { borrarSesiones: true },
  )
  if (!guardado) throw miembroNoEncontrado()
  return { miembro: guardado, contrasenaTemporal }
}
