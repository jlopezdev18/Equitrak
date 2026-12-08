import {
  hoyEnTegucigalpa,
  type EquipoReservable,
  type EstadoFisico,
  type EstadoMostrado,
  type RangoDeFechas,
} from '@equitrak/shared'
import type { Db } from '../../../shared/db.ts'
import { obtenerTodosLosEquipos } from '../../catalogo/index.ts'
import { equiposConEstado } from '../../seguimiento/index.ts'
import { estadoMostrado } from '../estado-mostrado.ts'
import { buscarEquiposConReservaFutura, buscarEquiposOcupados } from './repository.ts'

/**
 * Estado mostrado de cada equipo pedido, a partir del estado físico que le da
 * seguimiento (ADR 0008). Una reserva es futura si su línea sigue reservada y
 * termina hoy en Tegucigalpa o después. Solo se consultan las reservas de los
 * equipos disponibles: los demás muestran su estado físico.
 */
export async function estadosMostrados(
  db: Db,
  estadosFisicos: ReadonlyMap<number, EstadoFisico>,
): Promise<Map<number, EstadoMostrado>> {
  const disponibles = [...estadosFisicos]
    .filter(([, estadoFisico]) => estadoFisico === 'disponible')
    .map(([id]) => id)
  const reservados = await buscarEquiposConReservaFutura(db, disponibles, hoyEnTegucigalpa())
  return new Map(
    [...estadosFisicos].map(([id, estadoFisico]) => [
      id,
      estadoMostrado({ estadoFisico, tieneReservaFutura: reservados.has(id) }),
    ]),
  )
}

/**
 * Ids de los equipos en ese estado mostrado, para filtrar la lista de equipos.
 * «Disponible» y «reservado» reparten los equipos disponibles según sus
 * reservas futuras; los demás estados son los físicos.
 */
export async function equiposConEstadoMostrado(db: Db, estado: EstadoMostrado): Promise<number[]> {
  if (estado !== 'disponible' && estado !== 'reservado') return equiposConEstado(db, estado)

  const disponibles = await equiposConEstado(db, 'disponible')
  const estados = await estadosMostrados(
    db,
    new Map(disponibles.map((id) => [id, 'disponible' as const])),
  )
  return disponibles.filter((id) => estados.get(id) === estado)
}

/**
 * Equipos libres en el rango, ordenados por código interno: los que no están
 * fuera de servicio ni en una línea reservada o entregada con algún día en
 * común. Un equipo alquilado o en mantenimiento ahora puede estar libre en
 * fechas futuras, como al reservar (docs/alquileres.md).
 */
export async function equiposDisponibles(
  db: Db,
  rango: RangoDeFechas,
): Promise<EquipoReservable[]> {
  const [equipos, deBaja, ocupados] = await Promise.all([
    obtenerTodosLosEquipos(db),
    equiposConEstado(db, 'fuera_de_servicio'),
    buscarEquiposOcupados(db, rango),
  ])
  const fueraDeServicio = new Set(deBaja)
  return equipos
    .filter(({ id }) => !fueraDeServicio.has(id) && !ocupados.has(id))
    .map(({ id, codigoInterno, nombre, tarifaDiaria }) => ({
      id,
      codigoInterno,
      nombre,
      tarifaDiaria,
    }))
}
