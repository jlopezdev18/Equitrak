import type { RouteObject } from 'react-router'
import { crearReservaAction } from './actions.ts'
import AlquilerDetallePage from './AlquilerDetallePage.tsx'
import AlquileresErrorBoundary from './AlquileresErrorBoundary.tsx'
import AlquileresPage from './AlquileresPage.tsx'
import { registrarEntregaAction } from './entrega.ts'
import { alquilerLoader, opcionesLoader } from './loaders.ts'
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
    { path: ':id', loader: alquilerLoader, Component: AlquilerDetallePage },
    // Solo recibe el envío de «Registrar entrega» desde el detalle.
    { path: ':id/lineas/:linea/entrega', action: registrarEntregaAction },
  ],
}
