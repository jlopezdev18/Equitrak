import type { RouteObject } from 'react-router'
import { abrirOrdenAction, cerrarOrdenAction } from './actions.ts'
import { opcionesOrdenLoader, ordenesLoader, ordenLoader } from './loaders.ts'
import MantenimientoErrorBoundary from './MantenimientoErrorBoundary.tsx'
import NuevaOrdenPage from './NuevaOrdenPage.tsx'
import OrdenDetallePage from './OrdenDetallePage.tsx'
import OrdenesPage from './OrdenesPage.tsx'
import './mantenimiento.css'

/** Vistas de mantenimiento (ADR 0007): sus datos llegan por loaders y las órdenes se abren y cierran con actions. */
export const mantenimientoRoutes: RouteObject = {
  path: 'mantenimiento',
  ErrorBoundary: MantenimientoErrorBoundary,
  children: [
    { index: true, loader: ordenesLoader, Component: OrdenesPage },
    {
      path: 'nueva',
      loader: opcionesOrdenLoader,
      action: abrirOrdenAction,
      Component: NuevaOrdenPage,
    },
    { path: ':id', loader: ordenLoader, action: cerrarOrdenAction, Component: OrdenDetallePage },
  ],
}
