import type { DetalleOrden, EstadoOrden, OpcionesOrden, PaginaOrdenes } from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../clientes/api.ts'

/** Pestaña de la lista: las órdenes de un estado, o todas. */
export type EstadoDeLaLista = EstadoOrden | 'todas'

/** La pestaña que pide la URL: las abiertas, salvo `?estado=cerrada` o `?estado=todas`. */
export function estadoDeLaLista(search: URLSearchParams): EstadoDeLaLista {
  const estado = search.get('estado')
  return estado === 'cerrada' || estado === 'todas' ? estado : 'abierta'
}

/**
 * Órdenes abiertas, cerradas o todas, según la URL, en la página que pide.
 * Para «todas» no envía `estado`: sin él, la API las devuelve todas.
 */
export async function ordenesLoader({ request }: LoaderFunctionArgs) {
  const search = new URL(request.url).searchParams
  const estado = estadoDeLaLista(search)
  const query = new URLSearchParams()
  if (estado !== 'todas') query.set('estado', estado)
  const pagina = search.get('pagina')?.trim()
  if (pagina) query.set('pagina', pagina)
  const consulta = query.toString()
  const url = consulta ? `/api/ordenes-mantenimiento?${consulta}` : '/api/ordenes-mantenimiento'
  return { estado, ordenes: await loadJson<PaginaOrdenes>(url) }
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
