import {
  consultaUtilizacionSchema,
  hoyEnTegucigalpa,
  sumarDias,
  type ConsultaUtilizacion,
  type ReporteUtilizacion,
} from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../clientes/api.ts'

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
