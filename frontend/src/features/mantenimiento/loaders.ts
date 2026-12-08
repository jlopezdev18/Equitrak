import type { DetalleOrden, EstadoOrden, OpcionesOrden, PaginaOrdenes } from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../clientes/api.ts'

/** El estado de la lista que pide la URL: las abiertas, salvo `?estado=cerrada`. */
export function estadoDeLaLista(search: URLSearchParams): EstadoOrden {
  return search.get('estado') === 'cerrada' ? 'cerrada' : 'abierta'
}

/** Órdenes abiertas o cerradas, según la URL, en la página que pide. */
export async function ordenesLoader({ request }: LoaderFunctionArgs) {
  const search = new URL(request.url).searchParams
  const estado = estadoDeLaLista(search)
  const query = new URLSearchParams({ estado })
  const pagina = search.get('pagina')?.trim()
  if (pagina) query.set('pagina', pagina)
  return { estado, ordenes: await loadJson<PaginaOrdenes>(`/api/ordenes-mantenimiento?${query}`) }
}

/** Equipos que pueden recibir una orden, y el que llega elegido en `?equipo=`. */
export async function opcionesOrdenLoader({ request }: LoaderFunctionArgs) {
  const equipoId = new URL(request.url).searchParams.get('equipo')?.trim() ?? ''
  const opciones = await loadJson<OpcionesOrden>('/api/ordenes-mantenimiento/opciones')
  return { ...opciones, equipoId }
}

/** La orden de la URL; si no existe, la API responde 404 y lo muestra el ErrorBoundary. */
export function ordenLoader({ params }: LoaderFunctionArgs): Promise<DetalleOrden> {
  return loadJson<DetalleOrden>(`/api/ordenes-mantenimiento/${params.id}`)
}
