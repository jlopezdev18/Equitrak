import { rangoDeFechasSchema, type RangoDeFechas } from '@equitrak/shared'
import { useFetcher } from 'react-router'
import type { equiposLibresLoader } from './loaders.ts'

/** El rango de una línea, o null mientras falte una fecha o la de fin sea anterior a la de inicio. */
function rangoDe(fechaInicio: string, fechaFin: string): RangoDeFechas | null {
  const rango = rangoDeFechasSchema.safeParse({ desde: fechaInicio, hasta: fechaFin })
  return rango.success ? rango.data : null
}

/**
 * Equipos libres en las fechas de una línea de la reserva (GET /api/equipos/disponibles).
 * `consultar` los pide con un fetcher, que descarta la respuesta de una consulta
 * anterior; se llama al cambiar una fecha. `libres` son sus ids, o null mientras
 * las fechas no formen un rango, la respuesta no sea de esas fechas o la consulta
 * falle: entonces la línea ofrece todos los equipos.
 */
export function useEquiposLibres({
  fechaInicio,
  fechaFin,
}: {
  fechaInicio: string
  fechaFin: string
}) {
  const fetcher = useFetcher<typeof equiposLibresLoader>()
  const rango = rangoDe(fechaInicio, fechaFin)
  const respuesta = fetcher.data
  const vigente =
    rango !== null && respuesta?.desde === rango.desde && respuesta.hasta === rango.hasta
  const libres =
    vigente && respuesta.equipos ? new Set(respuesta.equipos.map(({ id }) => id)) : null

  function consultar(fechaInicio: string, fechaFin: string) {
    const rango = rangoDe(fechaInicio, fechaFin)
    if (rango) void fetcher.load(`/alquileres/nuevo/disponibles?${new URLSearchParams(rango)}`)
  }

  return { libres, consultar }
}
