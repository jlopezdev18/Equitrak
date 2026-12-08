import { hoyEnTegucigalpa } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { lineasQueVencenManana, lineasVencidas, type LineaPorVencer } from '../alquileres/index.ts'
import { obtenerEquipos } from '../catalogo/index.ts'
import { obtenerClientes } from '../clientes/index.ts'
import { ErrorEnvioMensaje, type EnviadorMensajes } from './enviador-mensajes.ts'
import type { TipoMensaje } from './mensaje.ts'
import { borrarNotificacion, registrarNotificacion } from './repository.ts'

/** Lo que hizo una ejecución de la tarea. */
export interface ResultadoRecordatorios {
  /** Mensajes enviados en esta ejecución. */
  enviados: number
  /** Mensajes que el proveedor no envió; se reintentan en la siguiente ejecución. */
  fallidos: number
}

/** Cómo se nombra cada tipo en el log (CONTEXT.md). */
const NOMBRE_DEL_TIPO: Readonly<Record<TipoMensaje, string>> = {
  recordatorio: 'recordatorio',
  aviso_vencimiento: 'aviso de vencimiento',
}

interface Pendiente {
  linea: LineaPorVencer
  tipo: TipoMensaje
}

/**
 * Envía el recordatorio de cada línea entregada que termina mañana y el aviso de
 * vencimiento de cada línea vencida, en el día `hoy` de Tegucigalpa (ADR 0017).
 *
 * Cada mensaje se registra antes de enviarse, así que repetir la tarea no lo
 * envía otra vez. Si el proveedor falla, el registro se borra para reintentarlo
 * en la siguiente ejecución y la tarea sigue con los demás mensajes.
 */
export async function enviarRecordatorios(
  db: Db,
  enviador: EnviadorMensajes,
  hoy: string = hoyEnTegucigalpa(),
): Promise<ResultadoRecordatorios> {
  const [porVencer, vencidas] = await Promise.all([
    lineasQueVencenManana(db, hoy),
    lineasVencidas(db, hoy),
  ])
  const pendientes: Pendiente[] = [
    ...porVencer.map((linea) => ({ linea, tipo: 'recordatorio' as const })),
    ...vencidas.map((linea) => ({ linea, tipo: 'aviso_vencimiento' as const })),
  ]
  const resultado: ResultadoRecordatorios = { enviados: 0, fallidos: 0 }
  if (pendientes.length === 0) return resultado

  const lineas = pendientes.map(({ linea }) => linea)
  const [equipos, clientes] = await Promise.all([
    obtenerEquipos(db, [...new Set(lineas.map(({ equipoId }) => equipoId))]),
    obtenerClientes(db, [...new Set(lineas.map(({ clienteId }) => clienteId))]),
  ])
  const nombresDeEquipos = new Map(equipos.map(({ id, nombre }) => [id, nombre]))
  const telefonos = new Map(clientes.map(({ id, telefono }) => [id, telefono]))

  // Uno a uno: así el proveedor recibe los mensajes de a uno y cada fallo se trata aparte.
  for (const { linea, tipo } of pendientes) {
    const telefono = telefonos.get(linea.clienteId)
    const equipo = nombresDeEquipos.get(linea.equipoId)
    // Las llaves foráneas garantizan que existen; sin ellos no hay a quién ni qué avisar.
    if (telefono === undefined || equipo === undefined) continue

    const registro = await registrarNotificacion(db, { lineaAlquilerId: linea.id, tipo })
    if (registro === null) continue

    try {
      await enviador.enviar(telefono, { tipo, equipo, obra: linea.obra, fechaFin: linea.fechaFin })
      resultado.enviados += 1
    } catch (error) {
      await borrarNotificacion(db, registro)
      if (!(error instanceof ErrorEnvioMensaje)) throw error
      // El detalle no incluye el teléfono ni las claves del proveedor.
      console.error(
        `No se envió el ${NOMBRE_DEL_TIPO[tipo]} de la línea ${linea.id}: ${error.detalle}`,
      )
      resultado.fallidos += 1
    }
  }
  return resultado
}
