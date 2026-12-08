import {
  rangoDeFechasSchema,
  type Alquiler,
  type ClienteConAlquileres,
  type EquipoReservable,
  type OpcionesReserva,
  type PaginaAlquileres,
  type RangoDeFechas,
} from '@equitrak/shared'
import { redirect, type LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../clientes/api.ts'

/** Parámetros de la URL de la lista que se envían a la API, en este orden. */
const listParams = ['estado', 'cliente', 'vencidos', 'desde', 'hasta', 'pagina'] as const

/** Alquileres con los filtros y la página de la URL, y los clientes para filtrarlos. */
export async function alquileresLoader({ request }: LoaderFunctionArgs) {
  const search = new URL(request.url).searchParams
  const query = new URLSearchParams()
  for (const name of listParams) {
    const value = search.get(name)?.trim()
    if (value) query.set(name, value)
  }
  const queryString = query.size > 0 ? `?${query}` : ''
  const [alquileres, clientes] = await Promise.all([
    loadJson<PaginaAlquileres>(`/api/alquileres${queryString}`),
    loadJson<ClienteConAlquileres[]>('/api/alquileres/clientes'),
  ])
  return { alquileres, clientes }
}

/** Clientes activos y equipos que no están fuera de servicio, para el formulario de reserva. */
export function opcionesLoader(): Promise<OpcionesReserva> {
  return loadJson<OpcionesReserva>('/api/alquileres/opciones')
}

/** El alquiler de la URL; si no existe, la API responde 404 y lo muestra el ErrorBoundary. */
export function alquilerLoader({ params }: LoaderFunctionArgs): Promise<Alquiler> {
  return loadJson<Alquiler>(`/api/alquileres/${params.id}`)
}

/** Equipos libres en un rango, o null si no se pudieron consultar. */
export interface EquiposLibres extends RangoDeFechas {
  equipos: EquipoReservable[] | null
}

/**
 * Equipos libres entre `?desde=` y `?hasta=`, para la línea de la reserva que los
 * pide con un fetcher. Si la consulta falla, la línea sigue ofreciendo todos los
 * equipos reservables: la API vuelve a comprobar las fechas al reservar.
 */
export async function equiposLibresLoader({ request }: LoaderFunctionArgs): Promise<EquiposLibres> {
  const search = new URL(request.url).searchParams
  const rango = rangoDeFechasSchema.parse({
    desde: search.get('desde'),
    hasta: search.get('hasta'),
  })
  const response = await fetch(`/api/equipos/disponibles?${new URLSearchParams(rango)}`).catch(
    () => null,
  )
  if (response?.status === 401) throw redirect('/login')
  const equipos = response?.ok ? ((await response.json()) as EquipoReservable[]) : null
  return { ...rango, equipos }
}
