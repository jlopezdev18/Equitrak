import type { Alquiler, OpcionesReserva } from '@equitrak/shared'
import type { LoaderFunctionArgs } from 'react-router'
import { loadJson } from '../clientes/api.ts'

/** Clientes activos y equipos que no están fuera de servicio, para el formulario de reserva. */
export function opcionesLoader(): Promise<OpcionesReserva> {
  return loadJson<OpcionesReserva>('/api/alquileres/opciones')
}

/** El alquiler de la URL; si no existe, la API responde 404 y lo muestra el ErrorBoundary. */
export function alquilerLoader({ params }: LoaderFunctionArgs): Promise<Alquiler> {
  return loadJson<Alquiler>(`/api/alquileres/${params.id}`)
}
