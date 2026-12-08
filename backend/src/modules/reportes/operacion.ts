// Reportes de ingresos, alquileres vencidos y equipos en mantenimiento
// (docs/reportes.md). Reportes no tiene tablas ni lee las ajenas: combina lo que
// dan facturación, alquileres, mantenimiento, clientes y catálogo (ADR 0001).
import {
  hoyEnTegucigalpa,
  sumarImportes,
  type ConsultaPorMeses,
  type IngresosDelMes,
  type ReporteIngresos,
  type ReporteMantenimiento,
  type ReporteVencidos,
} from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { lineasVencidas } from '../alquileres/index.ts'
import { obtenerEquipos } from '../catalogo/index.ts'
import { obtenerClientes } from '../clientes/index.ts'
import { ingresosPorMes } from '../facturacion/index.ts'
import { costePorMes, equiposEnMantenimiento } from '../mantenimiento/index.ts'

/** Código y nombre de cada equipo pedido, por su id. */
async function equiposPorId(db: Db, ids: readonly number[]) {
  const equipos = await obtenerEquipos(db, [...new Set(ids)])
  return new Map(equipos.map(({ id, codigoInterno, nombre }) => [id, { codigoInterno, nombre }]))
}

/** Cada mes del rango con los ingresos de sus facturas no anuladas, y la suma de todos. */
export async function reporteIngresos(
  db: Db,
  { desde, hasta }: ConsultaPorMeses,
): Promise<ReporteIngresos> {
  const meses = await ingresosPorMes(db, { desde, hasta })
  const sumar = (campo: keyof Omit<IngresosDelMes, 'mes' | 'facturas'>) =>
    sumarImportes(meses.map((mes) => mes[campo]))

  return {
    desde,
    hasta,
    meses,
    totales: {
      facturas: meses.reduce((total, mes) => total + mes.facturas, 0),
      facturado: sumar('facturado'),
      isv: sumar('isv'),
      cobrado: sumar('cobrado'),
      saldo: sumar('saldo'),
    },
  }
}

/**
 * Las líneas vencidas hoy en Tegucigalpa, de la más atrasada a la menos, con el
 * cliente al que llamar y el equipo que falta devolver. Usa la misma definición
 * de vencido que el filtro «Vencidos» de la lista de alquileres.
 */
export async function reporteVencidos(db: Db): Promise<ReporteVencidos> {
  const hoy = hoyEnTegucigalpa()
  const lineas = await lineasVencidas(db, hoy)
  const [equipos, clientes] = await Promise.all([
    equiposPorId(
      db,
      lineas.map(({ equipoId }) => equipoId),
    ),
    obtenerClientes(db, [...new Set(lineas.map(({ clienteId }) => clienteId))]),
  ])
  const clientesPorId = new Map(clientes.map((cliente) => [cliente.id, cliente]))

  return {
    hoy,
    datos: lineas.map(({ id, alquilerId, clienteId, equipoId, obra, fechaFin, diasDeAtraso }) => {
      const cliente = clientesPorId.get(clienteId)
      const equipo = equipos.get(equipoId)
      return {
        id,
        alquilerId,
        cliente: cliente?.nombre ?? '',
        telefono: cliente?.telefono ?? '',
        codigoInterno: equipo?.codigoInterno ?? '',
        equipo: equipo?.nombre ?? '',
        obra,
        fechaFin,
        diasDeAtraso,
      }
    }),
  }
}

/**
 * Los equipos con una orden abierta, de la más antigua a la más reciente, y el
 * coste de las órdenes cerradas en cada mes del rango.
 */
export async function reporteMantenimiento(
  db: Db,
  { desde, hasta }: ConsultaPorMeses,
): Promise<ReporteMantenimiento> {
  const hoy = hoyEnTegucigalpa()
  const [abiertas, costes] = await Promise.all([
    equiposEnMantenimiento(db, hoy),
    costePorMes(db, { desde, hasta }),
  ])
  const equipos = await equiposPorId(
    db,
    abiertas.map(({ equipoId }) => equipoId),
  )

  return {
    desde,
    hasta,
    hoy,
    enMantenimiento: abiertas.map((orden) => ({
      ...orden,
      codigoInterno: equipos.get(orden.equipoId)?.codigoInterno ?? '',
      equipo: equipos.get(orden.equipoId)?.nombre ?? '',
    })),
    costePorMes: costes,
    costeTotal: sumarImportes(costes.map(({ coste }) => coste)),
  }
}
