import {
  estadosMostrados,
  hoyEnTegucigalpa,
  sumarDias,
  type Dashboard,
  type LineaDelDashboard,
  type TrabajoDelDia,
} from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import {
  devolucionesPrevistas,
  entregasPrevistas,
  equiposConEstadoMostrado,
  lineasVencidas,
  type LineaPrevista,
} from '../alquileres/index.ts'
import { obtenerEquipos } from '../catalogo/index.ts'
import { obtenerClientes } from '../clientes/index.ts'

/** Lo que el dashboard necesita de cada línea para nombrar su cliente y su equipo. */
type LineaConIds = Pick<LineaPrevista, 'id' | 'alquilerId' | 'clienteId' | 'equipoId' | 'obra'>

type TotalesPorEstado = Dashboard['equiposPorEstado']

/**
 * Número de equipos en cada estado mostrado. Usa la misma función que filtra la
 * lista de equipos por estado, así que los totales coinciden con ella.
 */
async function equiposPorEstado(db: Db): Promise<TotalesPorEstado> {
  const totales = await Promise.all(
    estadosMostrados.map(async (estado) => {
      const ids = await equiposConEstadoMostrado(db, estado)
      return [estado, ids.length] as const
    }),
  )
  return Object.fromEntries(totales) as TotalesPorEstado
}

/**
 * El dashboard del personal (docs/dashboard.md): los equipos por estado
 * mostrado, las líneas vencidas de la más atrasada a la menos, y las entregas y
 * devoluciones previstas para hoy y mañana. Hoy es el día en Tegucigalpa
 * (ADR 0011), aunque el servidor corra en UTC.
 */
export async function verDashboard(db: Db): Promise<Dashboard> {
  const hoy = hoyEnTegucigalpa()
  const manana = sumarDias(hoy, 1)
  const [porEstado, vencidas, entregas, devoluciones] = await Promise.all([
    equiposPorEstado(db),
    lineasVencidas(db, hoy),
    entregasPrevistas(db, hoy, manana),
    devolucionesPrevistas(db, hoy, manana),
  ])

  const lineas: LineaConIds[] = [...vencidas, ...entregas, ...devoluciones]
  const [equipos, clientes] = await Promise.all([
    obtenerEquipos(db, [...new Set(lineas.map(({ equipoId }) => equipoId))]),
    obtenerClientes(db, [...new Set(lineas.map(({ clienteId }) => clienteId))]),
  ])
  const equiposPorId = new Map(equipos.map((equipo) => [equipo.id, equipo]))
  const nombresDeClientes = new Map(clientes.map(({ id, nombre }) => [id, nombre]))

  function conNombres({
    id,
    alquilerId,
    clienteId,
    equipoId,
    obra,
  }: LineaConIds): LineaDelDashboard {
    const equipo = equiposPorId.get(equipoId)
    return {
      id,
      alquilerId,
      cliente: nombresDeClientes.get(clienteId) ?? '',
      codigoInterno: equipo?.codigoInterno ?? '',
      equipo: equipo?.nombre ?? '',
      obra,
    }
  }

  function trabajoDel(fecha: string): TrabajoDelDia {
    return {
      fecha,
      entregas: entregas.filter(({ fechaInicio }) => fechaInicio === fecha).map(conNombres),
      devoluciones: devoluciones.filter(({ fechaFin }) => fechaFin === fecha).map(conNombres),
    }
  }

  return {
    equiposPorEstado: porEstado,
    vencidos: vencidas.map((linea) => ({
      ...conNombres(linea),
      fechaFin: linea.fechaFin,
      diasDeAtraso: linea.diasDeAtraso,
    })),
    hoy: trabajoDel(hoy),
    manana: trabajoDel(manana),
  }
}
