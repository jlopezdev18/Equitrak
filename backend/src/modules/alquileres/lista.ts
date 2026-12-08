import {
  diasDeAlquiler,
  estadosAlquiler,
  hoyEnTegucigalpa,
  importeDeLinea,
  sumarImportes,
  type ClienteConAlquileres,
  type PaginaAlquileres,
  type ResumenAlquiler,
} from '@equitrak/shared'
import { z } from 'zod'
import type { Db } from '../../shared/db.ts'
import { obtenerClientes } from '../clientes/index.ts'
import {
  buscarClientesConAlquileres,
  buscarLineasDeAlquileres,
  buscarPaginaDeAlquileres,
} from './consultas.ts'
import { estadoDelAlquiler, estaVencido } from './estado.ts'
import type { FilaAlquiler, FilaLinea } from './repository.ts'

/** Mayor valor de una columna `integer` de PostgreSQL. */
const ID_MAXIMO = 2_147_483_647

const rangoInvertido = 'La fecha «Hasta» no puede ser anterior a «Desde».'

/**
 * Consulta de la lista (ADR 0011):
 * `?pagina=&limite=&estado=&cliente=&vencidos=&desde=&hasta=`. Las fechas son
 * días `AAAA-MM-DD` y el rango incluye los dos extremos.
 */
export const consultaListaSchema = z
  .object({
    pagina: z.coerce.number().int().min(1).default(1),
    limite: z.coerce.number().int().min(1).max(100).default(20),
    estado: z.enum(estadosAlquiler).optional(),
    cliente: z.coerce.number().int().min(1).max(ID_MAXIMO).optional(),
    vencidos: z
      .enum(['true', 'false'])
      .transform((valor) => valor === 'true')
      .optional(),
    desde: z.iso.date().optional(),
    hasta: z.iso.date().optional(),
  })
  .refine(({ desde, hasta }) => !desde || !hasta || hasta >= desde, {
    path: ['hasta'],
    message: rangoInvertido,
  })

export type ConsultaLista = z.output<typeof consultaListaSchema>

function compararTexto(a: string, b: string): number {
  return a.localeCompare(b)
}

/** El alquiler en la lista: sus fechas abarcan todas sus líneas. */
function resumen(
  alquiler: FilaAlquiler,
  lineas: readonly FilaLinea[],
  cliente: string,
  hoy: string,
): ResumenAlquiler {
  // Las fechas `AAAA-MM-DD` se ordenan igual como texto que como días.
  const inicios = lineas.map(({ fechaInicio }) => fechaInicio).toSorted(compararTexto)
  const fines = lineas.map(({ fechaFin }) => fechaFin).toSorted(compararTexto)
  return {
    id: alquiler.id,
    clienteId: alquiler.clienteId,
    cliente,
    obra: alquiler.obra,
    fechaInicio: inicios.at(0) ?? '',
    fechaFin: fines.at(-1) ?? '',
    estado: estadoDelAlquiler({
      canceladoEn: alquiler.canceladoEn,
      lineas: lineas.map(({ estado }) => estado),
    }),
    vencido: estaVencido(lineas, hoy),
    total: sumarImportes(
      lineas.map(({ tarifaDiaria, fechaInicio, fechaFin }) =>
        importeDeLinea(tarifaDiaria, diasDeAlquiler(fechaInicio, fechaFin)),
      ),
    ),
  }
}

/**
 * Una página de alquileres con su estado deducido, si están vencidos hoy en
 * Tegucigalpa y su total estimado. Los filtros se resuelven en la base, así que
 * el total y la paginación cuentan solo los que los cumplen.
 */
export async function listarAlquileres(
  db: Db,
  { pagina, limite, estado, cliente, vencidos, desde, hasta }: ConsultaLista,
): Promise<PaginaAlquileres> {
  const hoy = hoyEnTegucigalpa()
  const { filas, total } = await buscarPaginaDeAlquileres(
    db,
    { estado, clienteId: cliente, vencidos, desde, hasta },
    hoy,
    { pagina, limite },
  )
  const [lineas, clientes] = await Promise.all([
    buscarLineasDeAlquileres(
      db,
      filas.map(({ id }) => id),
    ),
    obtenerClientes(db, [...new Set(filas.map(({ clienteId }) => clienteId))]),
  ])
  const nombres = new Map(clientes.map(({ id, nombre }) => [id, nombre]))
  const lineasPorAlquiler = new Map<number, FilaLinea[]>()
  for (const linea of lineas) {
    const delAlquiler = lineasPorAlquiler.get(linea.alquilerId)
    if (delAlquiler) delAlquiler.push(linea)
    else lineasPorAlquiler.set(linea.alquilerId, [linea])
  }

  return {
    datos: filas.map((alquiler) =>
      resumen(
        alquiler,
        lineasPorAlquiler.get(alquiler.id) ?? [],
        nombres.get(alquiler.clienteId) ?? '',
        hoy,
      ),
    ),
    pagina,
    limite,
    total,
  }
}

/** Clientes con algún alquiler, activos o no, ordenados por nombre: el filtro de la lista. */
export async function clientesConAlquileres(db: Db): Promise<ClienteConAlquileres[]> {
  const clientes = await obtenerClientes(db, await buscarClientesConAlquileres(db))
  return clientes.map(({ id, nombre }) => ({ id, nombre }))
}
