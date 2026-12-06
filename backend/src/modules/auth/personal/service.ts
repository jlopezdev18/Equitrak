// Reglas de la gestión del personal por el admin (docs/personal.md, ADR 0006).
import type { CambioPersonal, DatosAprobacion, MiembroPersonal } from '@equitrak/shared'
import type { Db } from '../../../shared/db.ts'
import { ErrorApp } from '../../../shared/errors.ts'
import { actualizarMiembro, buscarMiembro } from './repository.ts'

export function miembroNoEncontrado(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'El miembro del personal no existe.')
}

async function miembroExistente(db: Db, id: number): Promise<MiembroPersonal> {
  const miembro = await buscarMiembro(db, id)
  if (!miembro) throw miembroNoEncontrado()
  return miembro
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
  if (miembro.estadoCuenta === 'pendiente') {
    throw new ErrorApp(409, 'CUENTA_PENDIENTE', 'Apruebe o rechace la cuenta antes de cambiarla.')
  }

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
