import {
  consultaPorMesesSchema,
  consultaUtilizacionSchema,
  hoyEnTegucigalpa,
  sumarDias,
  type ConsultaPorMeses,
  type ConsultaUtilizacion,
  type ReporteIngresos,
  type ReporteMantenimiento,
  type ReporteUtilizacion,
  type ReporteVencidos,
} from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../clientes/api.ts'
import { ultimosMeses } from './rangos.ts'

/** Sin consulta válida en la URL: los últimos 30 días, hoy incluido, por equipo. */
function consultaPorDefecto(): ConsultaUtilizacion {
  const hoy = hoyEnTegucigalpa()
  return { desde: sumarDias(hoy, -29), hasta: hoy, agrupar: 'equipo' }
}

/** La consulta que pide la URL, o la de por defecto si falta o no es válida. */
export function consultaDeLaUrl(search: URLSearchParams): ConsultaUtilizacion {
  const resultado = consultaUtilizacionSchema.safeParse(Object.fromEntries(search))
  return resultado.success ? resultado.data : consultaPorDefecto()
}

/** La utilización del rango y la agrupación de la URL, con la consulta que la produjo. */
export async function utilizacionLoader({ request }: LoaderFunctionArgs) {
  const consulta = consultaDeLaUrl(new URL(request.url).searchParams)
  const query = new URLSearchParams(consulta)
  return {
    consulta,
    reporte: await loadJson<ReporteUtilizacion>(`/api/reportes/utilizacion?${query}`),
  }
}

/** El rango de meses que pide la URL, o los últimos 6 meses, el actual incluido, si falta o no es válido. */
export function mesesDeLaUrl(search: URLSearchParams): ConsultaPorMeses {
  const resultado = consultaPorMesesSchema.safeParse(Object.fromEntries(search))
  return resultado.success ? resultado.data : ultimosMeses(6)
}

/** Los ingresos por mes del rango de la URL, con la consulta que los produjo. */
export async function ingresosLoader({ request }: LoaderFunctionArgs) {
  const consulta = mesesDeLaUrl(new URL(request.url).searchParams)
  return {
    consulta,
    reporte: await loadJson<ReporteIngresos>(
      `/api/reportes/ingresos?${new URLSearchParams(consulta)}`,
    ),
  }
}

/** Las líneas vencidas hoy: no dependen de ningún rango. */
export function vencidosLoader() {
  return loadJson<ReporteVencidos>('/api/reportes/vencidos')
}

/** Los equipos en mantenimiento y el coste por mes del rango de la URL. */
export async function mantenimientoLoader({ request }: LoaderFunctionArgs) {
  const consulta = mesesDeLaUrl(new URL(request.url).searchParams)
  return {
    consulta,
    reporte: await loadJson<ReporteMantenimiento>(
      `/api/reportes/mantenimiento?${new URLSearchParams(consulta)}`,
    ),
  }
}
