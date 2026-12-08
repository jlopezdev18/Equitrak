import { hoyEnTegucigalpa, type DatosCierre, type DetalleOrden } from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { cambiarEstado, obtenerEstadosFisicos } from '../seguimiento/index.ts'
import { ordenNoEncontrada, verOrden } from './ordenes.ts'
import { bloquearOrden, guardarCierre } from './repository.ts'

/**
 * Cierra una orden abierta hoy en Tegucigalpa, con su coste final y a nombre de
 * quien la cierra. En la misma transacción, seguimiento devuelve el equipo en
 * mantenimiento a disponible, en la ubicación declarada donde estaba, y lo anota
 * en su historial. Un equipo que un admin dio de baja mientras tanto sigue fuera
 * de servicio: cerrar la orden no lo reactiva.
 *
 * La orden queda bloqueada mientras tanto, así que un segundo cierre simultáneo
 * espera y responde 409. Una orden que no existe: 404; ya cerrada: 409.
 */
export async function cerrarOrden(
  db: Db,
  id: number,
  { costo }: DatosCierre,
  personalId: number,
): Promise<DetalleOrden> {
  await db.transaction(async (tx) => {
    const orden = await bloquearOrden(tx, id)
    if (!orden) throw ordenNoEncontrada()
    if (orden.fechaCierre) throw new ErrorApp(409, 'ORDEN_CERRADA', 'La orden ya está cerrada.')

    await guardarCierre(tx, { id, costo, fechaCierre: hoyEnTegucigalpa(), cerradaPor: personalId })
    const estado = (await obtenerEstadosFisicos(tx, [orden.equipoId])).get(orden.equipoId)
    if (estado?.estadoFisico === 'en_mantenimiento') {
      await cambiarEstado(tx, {
        equipoId: orden.equipoId,
        estadoNuevo: 'disponible',
        ubicacion: estado.ubicacionDeclarada,
        nota: `Cierre de la orden de mantenimiento n.º ${id}.`,
        personalId,
      })
    }
  })
  return verOrden(db, id)
}
