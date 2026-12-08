import {
  diasDeAlquiler,
  hoyEnTegucigalpa,
  importeDeLinea,
  sumarImportes,
  type Alquiler,
  type DatosReserva,
  type LineaDeAlquiler,
  type OpcionesReserva,
} from '@equitrak/shared'
import type { Db } from '../../shared/db.ts'
import { ErrorApp } from '../../shared/errors.ts'
import { nombresDelPersonal } from '../auth/index.ts'
import { obtenerEquipos, obtenerTodosLosEquipos } from '../catalogo/index.ts'
import { obtenerCliente, obtenerClientesActivos } from '../clientes/index.ts'
import { facturaDelAlquiler } from '../facturacion/index.ts'
import { equiposConEstado, obtenerEstadosFisicos } from '../seguimiento/index.ts'
import { diasDeAtraso, estadoDelAlquiler, estaVencido } from './estado.ts'
import {
  buscarAlquiler,
  buscarLineas,
  esInterbloqueo,
  esSolape,
  insertarAlquiler,
  insertarLinea,
} from './repository.ts'

type Campos = Record<string, string>

const revisarCampos = 'Revise los campos marcados.'

export function alquilerNoEncontrado(): ErrorApp {
  return new ErrorApp(404, 'NO_ENCONTRADO', 'El alquiler no existe.')
}

/** Campo del formulario del equipo de una línea: `lineas.1.equipoId`. */
function campoDelEquipo(indice: number): string {
  return `lineas.${indice}.equipoId`
}

function equipoNoDisponible(indice: number): ErrorApp {
  return new ErrorApp(
    409,
    'EQUIPO_NO_DISPONIBLE',
    'Uno de los equipos no está disponible en las fechas elegidas.',
    { [campoDelEquipo(indice)]: 'El equipo ya está reservado o entregado en esas fechas.' },
  )
}

/** Lo que ofrece el formulario de reserva: clientes activos y equipos que no están fuera de servicio. */
export async function opcionesDeReserva(db: Db): Promise<OpcionesReserva> {
  const [clientes, equipos, deBaja] = await Promise.all([
    obtenerClientesActivos(db),
    obtenerTodosLosEquipos(db),
    equiposConEstado(db, 'fuera_de_servicio'),
  ])
  const fueraDeServicio = new Set(deBaja)
  return {
    clientes: clientes.map(({ id, nombre, documento }) => ({ id, nombre, documento })),
    equipos: equipos
      .filter(({ id }) => !fueraDeServicio.has(id))
      .map(({ id, codigoInterno, nombre, tarifaDiaria }) => ({
        id,
        codigoInterno,
        nombre,
        tarifaDiaria,
      })),
  }
}

/** Rechaza un cliente que no existe (400) o que está inactivo (409, ADR 0012). */
async function verificarCliente(db: Db, clienteId: number): Promise<void> {
  const cliente = await obtenerCliente(db, clienteId)
  if (!cliente) {
    throw new ErrorApp(400, 'VALIDACION', revisarCampos, {
      clienteId: 'El cliente elegido no existe.',
    })
  }
  if (!cliente.activo) {
    throw new ErrorApp(409, 'CLIENTE_INACTIVO', revisarCampos, {
      clienteId: 'El cliente está inactivo: no se le pueden crear alquileres.',
    })
  }
}

/**
 * La tarifa diaria vigente de cada equipo pedido, por id. Rechaza, junto a cada
 * línea, los equipos que no existen (400) y los que están fuera de servicio (409).
 * Reservar no cambia el estado físico: eso ocurre en la entrega.
 */
async function tarifasVigentes(
  db: Db,
  lineas: DatosReserva['lineas'],
): Promise<Map<number, string>> {
  const ids = [...new Set(lineas.map(({ equipoId }) => equipoId))]
  const [equipos, estados] = await Promise.all([
    obtenerEquipos(db, ids),
    obtenerEstadosFisicos(db, ids),
  ])
  const tarifas = new Map(equipos.map(({ id, tarifaDiaria }) => [id, tarifaDiaria]))

  const inexistentes: Campos = {}
  const fueraDeServicio: Campos = {}
  for (const [indice, { equipoId }] of lineas.entries()) {
    if (!tarifas.has(equipoId)) {
      inexistentes[campoDelEquipo(indice)] = 'El equipo elegido no existe.'
    } else if (estados.get(equipoId)?.estadoFisico === 'fuera_de_servicio') {
      fueraDeServicio[campoDelEquipo(indice)] = 'El equipo está fuera de servicio.'
    }
  }
  if (Object.keys(inexistentes).length > 0) {
    throw new ErrorApp(400, 'VALIDACION', revisarCampos, inexistentes)
  }
  if (Object.keys(fueraDeServicio).length > 0) {
    throw new ErrorApp(409, 'EQUIPO_FUERA_DE_SERVICIO', revisarCampos, fueraDeServicio)
  }
  return tarifas
}

/**
 * Crea el alquiler y sus líneas reservadas en una transacción, con la tarifa
 * diaria vigente de cada equipo copiada en su línea (ADR 0015). Si una línea
 * choca con otra activa del mismo equipo, la restricción de exclusión la rechaza
 * (ADR 0004), no se guarda nada y responde 409 junto a esa línea. Así, dos
 * reservas simultáneas de las mismas fechas no pueden pasar las dos.
 */
export async function crearReserva(
  db: Db,
  { clienteId, obra, lineas }: DatosReserva,
  personalId: number,
): Promise<Alquiler> {
  await verificarCliente(db, clienteId)
  const tarifas = await tarifasVigentes(db, lineas)

  const alquilerId = await reintentarSiHayInterbloqueo(() =>
    db.transaction(async (tx) => {
      const id = await insertarAlquiler(tx, { clienteId, obra, registradoPor: personalId })
      // Una a una, para saber qué línea rechaza la restricción.
      for (const [indice, linea] of lineas.entries()) {
        try {
          await insertarLinea(tx, {
            ...linea,
            alquilerId: id,
            tarifaDiaria: tarifas.get(linea.equipoId) ?? '',
          })
        } catch (error) {
          throw esSolape(error) ? equipoNoDisponible(indice) : error
        }
      }
      return id
    }),
  )

  return verAlquiler(db, alquilerId)
}

const INTENTOS_ANTE_INTERBLOQUEO = 3

/**
 * Repite la transacción si PostgreSQL la abortó por un interbloqueo. Dos reservas
 * simultáneas que chocan pueden esperarse la una a la otra al comprobar la
 * restricción de exclusión; PostgreSQL aborta una, y al repetirla ya ve la línea
 * de la otra confirmada y la rechaza como solape (409).
 */
async function reintentarSiHayInterbloqueo<T>(transaccion: () => Promise<T>): Promise<T> {
  for (let intento = 1; ; intento++) {
    try {
      return await transaccion()
    } catch (error) {
      if (!esInterbloqueo(error) || intento === INTENTOS_ANTE_INTERBLOQUEO) throw error
    }
  }
}

/**
 * El alquiler con sus líneas, su estado deducido, si está vencido hoy en
 * Tegucigalpa, los días de atraso de cada línea, el total estimado y su factura,
 * que da facturación cuando el alquiler ya está devuelto.
 */
export async function verAlquiler(db: Db, id: number): Promise<Alquiler> {
  const alquiler = await buscarAlquiler(db, id)
  if (!alquiler) throw alquilerNoEncontrado()

  const filas = await buscarLineas(db, id)
  const [cliente, equipos, personal, factura] = await Promise.all([
    obtenerCliente(db, alquiler.clienteId),
    obtenerEquipos(
      db,
      filas.map(({ equipoId }) => equipoId),
    ),
    nombresDelPersonal(db, [alquiler.registradoPor]),
    facturaDelAlquiler(db, id),
  ])
  const equiposPorId = new Map(equipos.map((equipo) => [equipo.id, equipo]))
  const hoy = hoyEnTegucigalpa()

  const lineas: LineaDeAlquiler[] = filas.map((fila) => {
    const equipo = equiposPorId.get(fila.equipoId)
    const dias = diasDeAlquiler(fila.fechaInicio, fila.fechaFin)
    return {
      id: fila.id,
      equipoId: fila.equipoId,
      codigoInterno: equipo?.codigoInterno ?? '',
      equipo: equipo?.nombre ?? '',
      fechaInicio: fila.fechaInicio,
      fechaFin: fila.fechaFin,
      dias,
      tarifaDiaria: fila.tarifaDiaria,
      importe: importeDeLinea(fila.tarifaDiaria, dias),
      estado: fila.estado,
      diasDeAtraso: diasDeAtraso(fila, hoy),
      cargoPorRetraso: fila.cargoPorRetraso,
    }
  })

  return {
    id: alquiler.id,
    clienteId: alquiler.clienteId,
    cliente: cliente?.nombre ?? '',
    obra: alquiler.obra,
    registradoPor: personal.get(alquiler.registradoPor) ?? '',
    creadoEn: alquiler.creadoEn.toISOString(),
    estado: estadoDelAlquiler({
      canceladoEn: alquiler.canceladoEn,
      lineas: filas.map(({ estado }) => estado),
    }),
    vencido: estaVencido(filas, hoy),
    lineas,
    total: sumarImportes(lineas.map(({ importe }) => importe)),
    factura,
  }
}
