// Órdenes de mantenimiento como las devuelve la API: el detalle, la lista y las
// opciones del formulario (docs/mantenimiento.md).
import {
  estadosOrden,
  type DetalleOrden,
  type EquipoParaOrden,
  type OpcionesOrden,
  type OrdenMantenimiento,
  type PaginaOrdenes,
} from '@equitrak/shared'
import { z } from 'zod'
import type { Conexion, Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { reservasProximas } from '../alquileres/index.ts'
import { nombresDelPersonal } from '../auth/index.ts'
import { obtenerEquipos, obtenerTodosLosEquipos } from '../catalogo/index.ts'
import { obtenerEstadosFisicos } from '../seguimiento/index.ts'
import {
  buscarOrden,
  buscarPaginaDeOrdenes,
  equiposConOrdenAbierta,
  type FilaOrden,
} from './repository.ts'

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

export function ordenNoEncontrada(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'La orden de mantenimiento no existe.')
}

/** Consulta de la lista (ADR 0011): `?pagina=&limite=&estado=&equipo=`. */
export const consultaOrdenesSchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
  estado: z.enum(estadosOrden).optional(),
  equipo: z.coerce.number().int().min(1).max(ID_MAXIMO).optional(),
})

export type ConsultaOrdenes = z.output<typeof consultaOrdenesSchema>

/**
 * Las órdenes con el código y el nombre de su equipo, que da catálogo, y el
 * nombre de quien las abrió y las cerró, que da auth.
 */
async function conNombres(db: Conexion, filas: FilaOrden[]): Promise<OrdenMantenimiento[]> {
  const [equipos, personal] = await Promise.all([
    obtenerEquipos(db, [...new Set(filas.map(({ equipoId }) => equipoId))]),
    nombresDelPersonal(
      db,
      filas.flatMap(({ abiertaPor, cerradaPor }) =>
        cerradaPor ? [abiertaPor, cerradaPor] : [abiertaPor],
      ),
    ),
  ])
  const equipoPorId = new Map(equipos.map((equipo) => [equipo.id, equipo]))
  return filas.map((fila) => {
    const equipo = equipoPorId.get(fila.equipoId)
    return {
      id: fila.id,
      equipoId: fila.equipoId,
      codigoInterno: equipo?.codigoInterno ?? '',
      equipo: equipo?.nombre ?? '',
      tipo: fila.tipo,
      descripcion: fila.descripcion,
      estado: fila.fechaCierre ? 'cerrada' : 'abierta',
      costo: fila.costo,
      fechaApertura: fila.fechaApertura,
      fechaCierre: fila.fechaCierre,
      abiertaPor: personal.get(fila.abiertaPor) ?? '',
      cerradaPor: fila.cerradaPor ? (personal.get(fila.cerradaPor) ?? '') : null,
    }
  })
}

/**
 * La orden con su equipo y su personal. Si está abierta, también las reservas
 * próximas de su equipo, que alquileres calcula: el aviso sigue a la vista
 * mientras dure el mantenimiento. Una orden que no existe: 404.
 */
export async function verOrden(db: Conexion, id: number): Promise<DetalleOrden> {
  const fila = await buscarOrden(db, id)
  if (!fila) throw ordenNoEncontrada()

  const [[orden], reservasAfectadas] = await Promise.all([
    conNombres(db, [fila]),
    fila.fechaCierre ? [] : reservasProximas(db, fila.equipoId),
  ])
  return { ...orden, reservasAfectadas }
}

/** Página de órdenes, abiertas, cerradas o todas, de todos los equipos o de uno. */
export async function listarOrdenes(
  db: Db,
  { estado, equipo, pagina, limite }: ConsultaOrdenes,
): Promise<PaginaOrdenes> {
  const { datos, total } = await buscarPaginaDeOrdenes(db, {
    estado,
    equipoId: equipo,
    pagina,
    limite,
  })
  return { datos: await conNombres(db, datos), pagina, limite, total }
}

/**
 * Los equipos que pueden recibir una orden, ordenados por código interno: los
 * disponibles y los que están en mantenimiento sin orden abierta, como uno
 * devuelto con daños. Un equipo sin estado registrado cuenta como disponible,
 * igual que en catálogo.
 */
export async function opcionesDeOrden(db: Db): Promise<OpcionesOrden> {
  const equipos = await obtenerTodosLosEquipos(db)
  const estados = await obtenerEstadosFisicos(
    db,
    equipos.map(({ id }) => id),
  )
  const estadoDe = (id: number) => estados.get(id)?.estadoFisico ?? 'disponible'
  const conOrden = await equiposConOrdenAbierta(
    db,
    equipos.filter(({ id }) => estadoDe(id) === 'en_mantenimiento').map(({ id }) => id),
  )

  const disponibles: EquipoParaOrden[] = []
  for (const { id, codigoInterno, nombre } of equipos) {
    const estadoFisico = estadoDe(id)
    if (
      estadoFisico === 'disponible' ||
      (estadoFisico === 'en_mantenimiento' && !conOrden.has(id))
    ) {
      disponibles.push({ id, codigoInterno, nombre, estadoFisico })
    }
  }
  return { equipos: disponibles }
}
