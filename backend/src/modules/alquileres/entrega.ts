import { hoyEnTegucigalpa, type Alquiler, type EstadoLinea } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { cambiarEstado, obtenerEstadosFisicos, type EstadoFisico } from '../seguimiento/index.ts'
import { bloquearAlquiler, bloquearLinea, marcarEntregada } from './repository.ts'
import { alquilerNoEncontrado, verAlquiler } from './service.ts'

export function lineaNoEncontrada(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'La línea no existe en este alquiler.')
}

/** Por qué no se entrega una línea que ya no está reservada. */
const lineaNoReservada: Record<Exclude<EstadoLinea, 'reservada'>, string> = {
  entregada: 'La línea ya se entregó.',
  devuelta: 'La línea ya se devolvió.',
  cancelada: 'La línea está cancelada: no se puede entregar.',
}

/** Por qué no se entrega un equipo que no está disponible. */
const equipoNoDisponible: Record<Exclude<EstadoFisico, 'disponible'>, string> = {
  alquilado: 'El equipo sigue alquilado: registre antes su devolución.',
  en_mantenimiento: 'El equipo está en mantenimiento: no se puede entregar.',
  fuera_de_servicio: 'El equipo está fuera de servicio: no se puede entregar.',
}

/**
 * Registra la entrega de una línea reservada (ADR 0013): en una sola transacción,
 * la línea pasa a entregada con la fecha de hoy en Tegucigalpa y seguimiento deja
 * su equipo alquilado en la obra, con el cambio en su historial a nombre de quien
 * entrega. El alquiler pasa a entregado con su primera entrega, porque su estado
 * se deduce de las líneas.
 *
 * Se entrega desde el día de inicio de la línea: antes, sus días no están
 * reservados ni se cobran. Responde 404 si el alquiler o la línea no existen, y
 * 409 si el alquiler está cancelado, la línea ya no está reservada o el equipo
 * no está disponible. El alquiler y la línea quedan bloqueados mientras tanto,
 * así que una cancelación o una segunda entrega simultáneas esperan y fallan.
 */
export async function registrarEntrega(
  db: Db,
  { alquilerId, lineaId }: { alquilerId: number; lineaId: number },
  personalId: number,
): Promise<Alquiler> {
  await db.transaction(async (tx) => {
    const alquiler = await bloquearAlquiler(tx, alquilerId)
    if (!alquiler) throw alquilerNoEncontrado()
    const linea = await bloquearLinea(tx, { alquilerId, lineaId })
    if (!linea) throw lineaNoEncontrada()

    if (alquiler.canceladoEn) {
      throw new ErrorApp(
        409,
        'ALQUILER_CANCELADO',
        'El alquiler está cancelado: sus líneas no se pueden entregar.',
      )
    }
    if (linea.estado !== 'reservada') {
      throw new ErrorApp(409, 'LINEA_NO_ENTREGABLE', lineaNoReservada[linea.estado])
    }
    const hoy = hoyEnTegucigalpa()
    if (linea.fechaInicio > hoy) {
      throw new ErrorApp(
        409,
        'ENTREGA_ANTICIPADA',
        `La línea empieza el ${linea.fechaInicio}: se puede entregar desde ese día.`,
      )
    }
    // Para explicar el rechazo; `cambiarEstado` lo vuelve a comprobar con el estado bloqueado.
    const estado = (await obtenerEstadosFisicos(tx, [linea.equipoId])).get(linea.equipoId)
    if (estado && estado.estadoFisico !== 'disponible') {
      throw new ErrorApp(409, 'EQUIPO_NO_ENTREGABLE', equipoNoDisponible[estado.estadoFisico])
    }

    await marcarEntregada(tx, { lineaId, fechaEntrega: hoy })
    await cambiarEstado(tx, {
      equipoId: linea.equipoId,
      estadoNuevo: 'alquilado',
      ubicacion: alquiler.obra,
      nota: `Entrega del alquiler n.º ${alquilerId}.`,
      personalId,
    })
  })

  return verAlquiler(db, alquilerId)
}
