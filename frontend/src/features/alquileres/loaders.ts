import type {
  Alquiler,
  ClienteConAlquileres,
  OpcionesReserva,
  PaginaAlquileres,
} from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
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
