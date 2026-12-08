import type { RouteObject } from 'react-router'
import { crearReservaAction } from './actions.ts'
import AlquilerDetallePage from './AlquilerDetallePage.tsx'
import AlquileresErrorBoundary from './AlquileresErrorBoundary.tsx'
import AlquileresPage from './AlquileresPage.tsx'
import { alquilerLoader, equiposLibresLoader, opcionesLoader } from './loaders.ts'
import NuevaReservaPage from './NuevaReservaPage.tsx'
import './alquileres.css'

/** Vistas de alquileres (ADR 0007): sus datos llegan por loaders y la reserva se guarda con una action. */
export const alquileresRoutes: RouteObject = {
  path: 'alquileres',
  ErrorBoundary: AlquileresErrorBoundary,
  children: [
    { index: true, Component: AlquileresPage },
    {
      path: 'nuevo',
      loader: opcionesLoader,
      action: crearReservaAction,
      Component: NuevaReservaPage,
    },
    // Sin vista: la consulta cada línea de la reserva al cambiar sus fechas.
    { path: 'nuevo/disponibles', loader: equiposLibresLoader },
    { path: ':id', loader: alquilerLoader, Component: AlquilerDetallePage },
  ],
}
