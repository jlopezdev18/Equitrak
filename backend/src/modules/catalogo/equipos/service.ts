import {
  hoyEnTegucigalpa,
  type DatosEquipo,
  type EstadoFisico,
  type EstadoMostrado,
  type Rol,
} from '@equitrak/shared'
import type { Conexion, Db, Transaccion } from '../../../shared/db.ts'
import { ErrorApp } from '../../../shared/errors.ts'
import {
  actualizarEquipo,
  buscarEquipo,
  buscarEquiposConCategoria,
  buscarEquiposDelCatalogo,
  buscarTodosLosEquipos,
  errorDeEscritura,
  insertarEquipo,
  listarEquipos,
  type EquipoDelCatalogo,
  type FilaEquipo,
  type FiltrosEquipos,
} from './repository.ts'

interface EstadoActual {
  estadoFisico: EstadoFisico
  ubicacionDeclarada: string
}

/**
 * Lo que catálogo necesita de seguimiento, que guarda el estado físico y la
 * ubicación declarada. Seguimiento depende de catálogo para verificar los equipos
 * (docs/arquitectura/c4.md), así que catálogo no lo importa: app.ts le pasa estas
 * funciones al ensamblar los módulos (ADR 0001) y no hay ciclo entre ellos.
 */
export interface Seguimiento {
  registrarAlta(tx: Transaccion, alta: { equipoId: number; personalId: number }): Promise<void>
  obtenerEstadosFisicos(db: Db, equipoIds: number[]): Promise<Map<number, EstadoActual>>
}

/**
 * Lo que catálogo necesita de alquileres, que calcula el estado mostrado con las
 * reservas (ADR 0008). Alquileres depende de catálogo para leer los equipos y su
 * tarifa, así que tampoco lo importa: app.ts le pasa estas funciones.
 */
export interface Alquileres {
  estadosMostrados(
    db: Db,
    estadosFisicos: ReadonlyMap<number, EstadoFisico>,
  ): Promise<Map<number, EstadoMostrado>>
  equiposConEstadoMostrado(db: Db, estado: EstadoMostrado): Promise<number[]>
}

/** Funciones de otros módulos que app.ts le pasa a catálogo al ensamblarlos. */
export type Dependencias = Seguimiento & Alquileres

/** Equipo con su estado físico, el estado que ve el personal y su ubicación declarada. */
export type EquipoConEstado = FilaEquipo & EstadoActual & { estadoMostrado: EstadoMostrado }

/**
 * Estado de un equipo que seguimiento aún no conoce: solo ocurre con equipos
 * insertados sin pasar por la API, porque el alta registra siempre el estado.
 */
const SIN_ESTADO_REGISTRADO: EstadoActual = {
  estadoFisico: 'disponible',
  ubicacionDeclarada: 'Bodega',
}

const mensajeTarifa = 'Solo un admin puede cambiar la tarifa diaria.'

export function equipoNoEncontrado(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'El equipo no existe.')
}

/** El error de la API para una escritura que rechazó una restricción de `equipos`. */
function traducirError(error: unknown): unknown {
  const { codigo, restriccion } = errorDeEscritura(error)
  if (restriccion === 'equipos_codigo_interno_unique') {
    return new ErrorApp(409, 'CODIGO_REPETIDO', 'Revise los campos marcados.', {
      codigoInterno: 'Ya existe un equipo con este código interno.',
    })
  }
  if (restriccion === 'equipos_numero_serie_unique') {
    return new ErrorApp(409, 'SERIE_REPETIDA', 'Revise los campos marcados.', {
      numeroSerie: 'Ya existe un equipo con este número de serie.',
    })
  }
  if (codigo === '23503') {
    return new ErrorApp(400, 'VALIDACION', 'Revise los campos marcados.', {
      categoriaId: 'La categoría elegida no existe.',
    })
  }
  return error
}

/**
 * Los equipos con su estado físico y su ubicación declarada, que da seguimiento,
 * y su estado mostrado, que calcula alquileres con ese estado físico.
 */
async function conEstados(
  db: Db,
  dependencias: Dependencias,
  filas: FilaEquipo[],
): Promise<EquipoConEstado[]> {
  const estados = await dependencias.obtenerEstadosFisicos(
    db,
    filas.map(({ id }) => id),
  )
  const conEstado = filas.map((fila) => ({
    ...fila,
    ...(estados.get(fila.id) ?? SIN_ESTADO_REGISTRADO),
  }))
  const mostrados = await dependencias.estadosMostrados(
    db,
    new Map(conEstado.map(({ id, estadoFisico }) => [id, estadoFisico])),
  )
  return conEstado.map((equipo) => ({
    ...equipo,
    estadoMostrado: mostrados.get(equipo.id) ?? equipo.estadoFisico,
  }))
}

/** El equipo con ese id, o null. Lo usan alquileres y seguimiento, también dentro de sus transacciones. */
export async function obtenerEquipo(db: Conexion, id: number): Promise<EquipoDelCatalogo | null> {
  const [equipo] = await buscarEquiposDelCatalogo(db, [id])
  return equipo ?? null
}

/** Los equipos pedidos que existen, ordenados por id, con su tarifa diaria. */
export function obtenerEquipos(db: Conexion, ids: number[]): Promise<EquipoDelCatalogo[]> {
  return buscarEquiposDelCatalogo(db, ids)
}

/** Todos los equipos, ordenados por código interno, para elegirlos en una reserva. */
export function obtenerTodosLosEquipos(db: Conexion): Promise<EquipoDelCatalogo[]> {
  return buscarTodosLosEquipos(db)
}

/** Equipo con su categoría y el día de su alta, para los reportes. */
export interface EquipoConAlta {
  id: number
  codigoInterno: string
  nombre: string
  categoriaId: number
  categoria: string
  /** Día del alta en Tegucigalpa, `AAAA-MM-DD`. */
  fechaAlta: string
}

/**
 * Todos los equipos, ordenados por código interno, con su categoría y el día en
 * que se dieron de alta: el reporte de utilización cuenta sus días desde entonces.
 */
export async function obtenerEquiposConAlta(db: Conexion): Promise<EquipoConAlta[]> {
  const filas = await buscarEquiposConCategoria(db)
  return filas.map(({ creadoEn, ...equipo }) => ({
    ...equipo,
    fechaAlta: hoyEnTegucigalpa(creadoEn),
  }))
}

/** Página de equipos con su estado. El filtro de estado mostrado lo resuelve alquileres. */
export async function buscarEquipos(
  db: Db,
  dependencias: Dependencias,
  { estado, ...filtros }: Omit<FiltrosEquipos, 'ids'> & { estado?: EstadoMostrado },
  paginacion: { pagina: number; limite: number },
): Promise<{ datos: EquipoConEstado[]; total: number }> {
  const ids = estado ? await dependencias.equiposConEstadoMostrado(db, estado) : undefined
  const { datos, total } = await listarEquipos(db, { ...filtros, ids }, paginacion)
  return { datos: await conEstados(db, dependencias, datos), total }
}

export async function verEquipo(
  db: Db,
  dependencias: Dependencias,
  id: number,
): Promise<EquipoConEstado> {
  const equipo = await buscarEquipo(db, id)
  if (!equipo) throw equipoNoEncontrado()
  const [conEstado] = await conEstados(db, dependencias, [equipo])
  return conEstado
}

/**
 * Da de alta el equipo y, en la misma transacción, seguimiento registra su estado
 * inicial a nombre de quien lo registró. Código interno o serie repetidos: 409.
 */
export async function darDeAltaEquipo(
  db: Db,
  dependencias: Dependencias,
  datos: DatosEquipo,
  personalId: number,
): Promise<EquipoConEstado> {
  let equipoId: number
  try {
    equipoId = await db.transaction(async (tx) => {
      const id = await insertarEquipo(tx, datos)
      await dependencias.registrarAlta(tx, { equipoId: id, personalId })
      return id
    })
  } catch (error) {
    throw traducirError(error)
  }
  return verEquipo(db, dependencias, equipoId)
}

/**
 * Edita el equipo. Solo el admin cambia la tarifa diaria (403 para un empleado);
 * un empleado puede guardar el resto si envía la tarifa que ya tiene.
 */
export async function editarEquipo(
  db: Db,
  dependencias: Dependencias,
  id: number,
  datos: DatosEquipo,
  rol: Rol,
): Promise<EquipoConEstado> {
  const actual = await buscarEquipo(db, id)
  if (!actual) throw equipoNoEncontrado()

  const { tarifaDiaria, ...resto } = datos
  if (rol !== 'admin' && tarifaDiaria !== actual.tarifaDiaria) {
    throw new ErrorApp(403, 'ACCESO_DENEGADO', mensajeTarifa, { tarifaDiaria: mensajeTarifa })
  }

  try {
    // El empleado nunca escribe la tarifa, aunque otro la haya cambiado mientras tanto.
    await actualizarEquipo(db, id, rol === 'admin' ? datos : resto)
  } catch (error) {
    throw traducirError(error)
  }
  return verEquipo(db, dependencias, id)
}
