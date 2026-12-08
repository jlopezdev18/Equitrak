import type { RouteObject } from 'react-router'
import { cancelarReservaAction, crearReservaAction } from './actions.ts'
import AlquilerDetallePage from './AlquilerDetallePage.tsx'
import AlquileresErrorBoundary from './AlquileresErrorBoundary.tsx'
import AlquileresPage from './AlquileresPage.tsx'
import { registrarDevolucionAction } from './devolucion.ts'
import { registrarEntregaAction } from './entrega.ts'
import { alquileresLoader, alquilerLoader, equiposLibresLoader, opcionesLoader } from './loaders.ts'
import NuevaReservaPage from './NuevaReservaPage.tsx'
import './alquileres.css'
import './lista.css'

/** Vistas de alquileres (ADR 0007): sus datos llegan por loaders y la reserva se guarda con una action. */
export const alquileresRoutes: RouteObject = {
  path: 'alquileres',
  ErrorBoundary: AlquileresErrorBoundary,
  children: [
    { index: true, loader: alquileresLoader, Component: AlquileresPage },
    {
      path: 'nuevo',
      loader: opcionesLoader,
      action: crearReservaAction,
      Component: NuevaReservaPage,
    },
    // Sin vista: la consulta cada línea de la reserva al cambiar sus fechas.
    { path: 'nuevo/disponibles', loader: equiposLibresLoader },
    { path: ':id', loader: alquilerLoader, Component: AlquilerDetallePage },
    // Solo recibe el envío de la cancelación desde el detalle.
    { path: ':id/cancelacion', action: cancelarReservaAction },
    // Solo recibe el envío de «Registrar entrega» desde el detalle.
    { path: ':id/lineas/:linea/entrega', action: registrarEntregaAction },
    // Solo recibe el envío de «Registrar devolución» desde el detalle.
    { path: ':id/lineas/:linea/devolucion', action: registrarDevolucionAction },
  ],
}
