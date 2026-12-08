import { hoyEnTegucigalpa, type DatosApertura, type DetalleOrden } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { obtenerEquipo } from '../catalogo/index.ts'
import {
  cambiarEstado,
  obtenerEstadosFisicos,
  UBICACION_BODEGA,
  type EstadoActual,
} from '../seguimiento/index.ts'
import { verOrden } from './ordenes.ts'
import { esOrdenAbiertaRepetida, insertarOrden, tieneOrdenAbierta } from './repository.ts'

const revisarCampos = 'Revise los campos marcados.'

/** Estado de un equipo que seguimiento aún no conoce: catálogo y seguimiento lo tratan igual. */
const SIN_ESTADO_REGISTRADO: EstadoActual = {
  estadoFisico: 'disponible',
  ubicacionDeclarada: UBICACION_BODEGA,
}

/** Por qué un equipo alquilado o fuera de servicio no recibe una orden. */
const noAdmiteOrden = {
  alquilado: 'El equipo está alquilado: registre antes su devolución.',
  fuera_de_servicio: 'El equipo está fuera de servicio: reactívelo antes de abrir una orden.',
} as const

function equipoNoDisponible(estado: keyof typeof noAdmiteOrden): ErrorApp {
  return new ErrorApp(
    409,
    'EQUIPO_NO_DISPONIBLE',
    'El equipo no puede recibir una orden de mantenimiento.',
    { equipoId: noAdmiteOrden[estado] },
  )
}

function equipoInexistente(): ErrorApp {
  return new ErrorApp(400, 'VALIDACION', revisarCampos, {
    equipoId: 'El equipo elegido no existe.',
  })
}

function ordenYaAbierta(): ErrorApp {
  return new ErrorApp(
    409,
    'ORDEN_ABIERTA',
    'El equipo ya tiene una orden de mantenimiento abierta.',
    { equipoId: 'Cierre la orden abierta de este equipo antes de abrir otra.' },
  )
}

/**
 * Abre una orden de mantenimiento hoy en Tegucigalpa, a nombre de quien la abre.
 * En la misma transacción, seguimiento pasa el equipo disponible a en
 * mantenimiento, en la ubicación declarada donde estaba, y lo anota en su
 * historial. Un equipo que ya está en mantenimiento sin orden abierta, como uno
 * devuelto con daños, la recibe sin cambiar otra vez de estado.
 *
 * Responde 400 si el equipo no existe, y 409 si está alquilado o fuera de
 * servicio, o si ya tiene una orden abierta. Dos aperturas simultáneas sobre el
 * mismo equipo chocan en el índice único `ordenes_una_abierta_por_equipo`: la
 * segunda espera a la primera y responde 409. La orden se devuelve con las
 * reservas próximas del equipo, que no impiden abrirla pero conviene avisar
 * (ADR 0008).
 */
export async function abrirOrden(
  db: Db,
  { equipoId, tipo, descripcion }: DatosApertura,
  personalId: number,
): Promise<DetalleOrden> {
  let id: number
  try {
    id = await db.transaction(async (tx) => {
      if (!(await obtenerEquipo(tx, equipoId))) throw equipoInexistente()
      // Para explicar el rechazo; `cambiarEstado` lo vuelve a comprobar con el estado bloqueado.
      const estado =
        (await obtenerEstadosFisicos(tx, [equipoId])).get(equipoId) ?? SIN_ESTADO_REGISTRADO
      if (estado.estadoFisico === 'alquilado' || estado.estadoFisico === 'fuera_de_servicio') {
        throw equipoNoDisponible(estado.estadoFisico)
      }
      if (await tieneOrdenAbierta(tx, equipoId)) throw ordenYaAbierta()

      const orden = await insertarOrden(tx, {
        equipoId,
        tipo,
        descripcion,
        fechaApertura: hoyEnTegucigalpa(),
        abiertaPor: personalId,
      })
      if (estado.estadoFisico === 'disponible') {
        await cambiarEstado(tx, {
          equipoId,
          estadoNuevo: 'en_mantenimiento',
          ubicacion: estado.ubicacionDeclarada,
          nota: `Apertura de la orden de mantenimiento n.º ${orden.id}.`,
          personalId,
        })
      }
      return orden.id
    })
  } catch (error) {
    if (esOrdenAbiertaRepetida(error)) throw ordenYaAbierta()
    throw error
  }
  return verOrden(db, id)
}
