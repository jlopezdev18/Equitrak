import type {
  CambioUbicacion,
  DatosBaja,
  DatosReactivacion,
  EntradaHistorial,
} from '@equitrak/shared'
import type { Conexion, Db, Transaccion } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { nombresDelPersonal } from '../auth/index.ts'
import { obtenerEquipo } from '../catalogo/index.ts'
import {
  bloquearEstado,
  buscarEquiposConEstado,
  buscarEstados,
  guardarCambio,
  insertarPrimerEstado,
  listarHistorial,
  type EstadoActual,
  type EstadoFisico,
  type FilaHistorial,
} from './repository.ts'
import { transicionPermitida } from './transiciones.ts'

/** Ubicación declarada de un equipo recién dado de alta (CONTEXT.md). */
export const UBICACION_BODEGA = 'Bodega'

/**
 * Registra el estado inicial de un equipo nuevo: disponible en la bodega, con su
 * primera fila del historial a nombre de quien lo dio de alta. Recibe la
 * transacción en que catálogo crea el equipo, para que ninguno quede sin el otro.
 */
export function registrarAlta(
  tx: Transaccion,
  { equipoId, personalId }: { equipoId: number; personalId: number },
): Promise<void> {
  return insertarPrimerEstado(tx, {
    equipoId,
    personalId,
    estadoFisico: 'disponible',
    ubicacionDeclarada: UBICACION_BODEGA,
    nota: 'Alta del equipo.',
  })
}

/**
 * Estado físico y ubicación declarada de cada equipo pedido, por id. Un equipo
 * sin estado registrado no aparece en el resultado.
 */
export function obtenerEstadosFisicos(
  db: Conexion,
  equipoIds: number[],
): Promise<Map<number, EstadoActual>> {
  return buscarEstados(db, equipoIds)
}

/** Ids de los equipos que están en ese estado físico, para filtrar la lista de equipos. */
export function equiposConEstado(db: Db, estado: EstadoFisico): Promise<number[]> {
  return buscarEquiposConEstado(db, estado)
}

/** Un cambio de estado físico, con la ubicación declarada en que queda el equipo. */
export interface CambioDeEstado {
  equipoId: number
  estadoNuevo: EstadoFisico
  ubicacion: string
  nota: string | null
  /** Miembro del personal responsable del cambio. */
  personalId: number
}

/**
 * Estado de un equipo que seguimiento aún no conoce: solo ocurre con equipos
 * insertados sin pasar por la API, porque el alta registra siempre el estado.
 * Catálogo lo muestra igual.
 */
const SIN_ESTADO_REGISTRADO: EstadoActual = {
  estadoFisico: 'disponible',
  ubicacionDeclarada: UBICACION_BODEGA,
}

export function equipoNoEncontrado(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'El equipo no existe.')
}

/** Cómo se nombra el estado en un mensaje: `en_mantenimiento` → «en mantenimiento». */
function nombreDelEstado(estado: EstadoFisico): string {
  return estado.replaceAll('_', ' ')
}

/**
 * Cambia el estado del equipo, o solo su ubicación si `estadoNuevo` es null, y
 * añade el cambio al historial. Lo hace en su propia transacción, anidada en la
 * de quien llama si la hay, con el estado actual bloqueado.
 */
function registrarCambio(
  conexion: Conexion,
  {
    estadoNuevo,
    ...cambio
  }: Omit<CambioDeEstado, 'estadoNuevo'> & { estadoNuevo: EstadoFisico | null },
): Promise<FilaHistorial> {
  return conexion.transaction(async (tx) => {
    if (!(await obtenerEquipo(tx, cambio.equipoId))) throw equipoNoEncontrado()

    const { estadoFisico: estadoAnterior } =
      (await bloquearEstado(tx, cambio.equipoId)) ?? SIN_ESTADO_REGISTRADO
    if (estadoNuevo && !transicionPermitida(estadoAnterior, estadoNuevo)) {
      throw new ErrorApp(
        409,
        'TRANSICION_NO_PERMITIDA',
        `Un equipo ${nombreDelEstado(estadoAnterior)} no puede pasar a ${nombreDelEstado(estadoNuevo)}.`,
      )
    }
    return guardarCambio(tx, {
      ...cambio,
      estadoAnterior,
      estadoNuevo: estadoNuevo ?? estadoAnterior,
    })
  })
}

/**
 * Cambia el estado físico de un equipo según el diagrama de estados
 * (docs/arquitectura/uml.md, sección 3) y lo anota en el historial. La usan
 * alquileres y mantenimiento, normalmente dentro de su propia transacción: si
 * esta se revierte, el cambio también. Un equipo que no existe: 404; una
 * transición que el diagrama no permite, o quedarse en el mismo estado: 409.
 */
export async function cambiarEstado(conexion: Conexion, cambio: CambioDeEstado): Promise<void> {
  await registrarCambio(conexion, cambio)
}

/**
 * Da de baja un equipo (solo admin; lo exige la ruta): pasa a fuera de servicio
 * desde disponible, alquilado o en mantenimiento, con el motivo como nota del
 * historial. Se queda en la ubicación declarada donde estaba, que se lee con la
 * fila bloqueada para que ningún cambio simultáneo la mueva antes. Un equipo que
 * ya está fuera de servicio: 409.
 */
export function darDeBaja(
  db: Db,
  equipoId: number,
  { motivo }: DatosBaja,
  personalId: number,
): Promise<EstadoActual> {
  return db.transaction(async (tx) => {
    const { ubicacionDeclarada } = (await bloquearEstado(tx, equipoId)) ?? SIN_ESTADO_REGISTRADO
    const estadoFisico = 'fuera_de_servicio'
    await cambiarEstado(tx, {
      equipoId,
      estadoNuevo: estadoFisico,
      ubicacion: ubicacionDeclarada,
      nota: motivo,
      personalId,
    })
    return { estadoFisico, ubicacionDeclarada }
  })
}

/**
 * Reactiva un equipo fuera de servicio (solo admin; lo exige la ruta): vuelve a
 * estar disponible en la bodega. Solo sale así de fuera de servicio: en otro
 * estado responde 409 aunque el diagrama permita pasar a disponible, porque eso
 * es la devolución o el cierre de una orden de mantenimiento.
 */
export function reactivar(
  db: Db,
  equipoId: number,
  { nota }: DatosReactivacion,
  personalId: number,
): Promise<EstadoActual> {
  return db.transaction(async (tx) => {
    if (!(await obtenerEquipo(tx, equipoId))) throw equipoNoEncontrado()
    const { estadoFisico } = (await bloquearEstado(tx, equipoId)) ?? SIN_ESTADO_REGISTRADO
    if (estadoFisico !== 'fuera_de_servicio') {
      throw new ErrorApp(
        409,
        'TRANSICION_NO_PERMITIDA',
        `Solo se reactiva un equipo fuera de servicio; este está ${nombreDelEstado(estadoFisico)}.`,
      )
    }
    const reactivado: EstadoActual = {
      estadoFisico: 'disponible',
      ubicacionDeclarada: UBICACION_BODEGA,
    }
    await cambiarEstado(tx, {
      equipoId,
      estadoNuevo: reactivado.estadoFisico,
      ubicacion: reactivado.ubicacionDeclarada,
      nota,
      personalId,
    })
    return reactivado
  })
}

/** Las filas del historial con el nombre de su responsable, como las devuelve la API. */
async function conResponsables(db: Db, filas: FilaHistorial[]): Promise<EntradaHistorial[]> {
  const nombres = await nombresDelPersonal(
    db,
    filas.map(({ personalId }) => personalId),
  )
  return filas.map(
    ({ id, estadoAnterior, estadoNuevo, ubicacion, nota, personalId, creadoEn }) => ({
      id,
      estadoAnterior,
      estadoNuevo,
      ubicacion,
      nota,
      personal: nombres.get(personalId) ?? '',
      creadoEn: creadoEn.toISOString(),
    }),
  )
}

/**
 * Actualiza la ubicación declarada sin cambiar el estado físico y lo anota en el
 * historial a nombre de quien lo hizo. Devuelve la fila nueva del historial.
 */
export async function actualizarUbicacion(
  db: Db,
  equipoId: number,
  { ubicacion, nota }: CambioUbicacion,
  personalId: number,
): Promise<EntradaHistorial> {
  const fila = await registrarCambio(db, {
    equipoId,
    estadoNuevo: null,
    ubicacion,
    nota,
    personalId,
  })
  const [entrada] = await conResponsables(db, [fila])
  return entrada
}

/** Página del historial de estado del equipo, del cambio más reciente al más antiguo. */
export async function verHistorial(
  db: Db,
  equipoId: number,
  paginacion: { pagina: number; limite: number },
): Promise<{ datos: EntradaHistorial[]; total: number }> {
  if (!(await obtenerEquipo(db, equipoId))) throw equipoNoEncontrado()
  const { datos, total } = await listarHistorial(db, equipoId, paginacion)
  return { datos: await conResponsables(db, datos), total }
}
