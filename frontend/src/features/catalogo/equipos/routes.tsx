import type { RouteObject } from 'react-router'
import {
  actualizarUbicacionAction,
  crearEquipoAction,
  darDeBajaAction,
  editarEquipoAction,
  reactivarAction,
} from './actions.ts'
import EditarEquipoPage from './EditarEquipoPage.tsx'
import EquipoDetallePage from './EquipoDetallePage.tsx'
import EquiposErrorBoundary from './EquiposErrorBoundary.tsx'
import EquiposPage from './EquiposPage.tsx'
import { editarEquipoLoader, equipoLoader, equiposLoader, nuevoEquipoLoader } from './loaders.ts'
import NuevoEquipoPage from './NuevoEquipoPage.tsx'
import './equipos.css'

/**
 * Vistas de equipos, hijas de `/equipos` (ADR 0007): sus datos llegan por loaders
 * y se guardan con actions. La ruta no tiene path propio, así que su
 * ErrorBoundary no cubre la vista de categorías.
 */
export const equiposRoutes: RouteObject = {
  ErrorBoundary: EquiposErrorBoundary,
  children: [
    { index: true, loader: equiposLoader, Component: EquiposPage },
    {
      path: 'nuevo',
      loader: nuevoEquipoLoader,
      action: crearEquipoAction,
      Component: NuevoEquipoPage,
    },
    {
      path: ':id',
      loader: equipoLoader,
      action: actualizarUbicacionAction,
      Component: EquipoDetallePage,
    },
    // Solo reciben los envíos de la baja y la reactivación desde el detalle.
    { path: ':id/baja', action: darDeBajaAction },
    { path: ':id/reactivacion', action: reactivarAction },
    {
      path: ':id/editar',
      loader: editarEquipoLoader,
      action: editarEquipoAction,
      Component: EditarEquipoPage,
    },
  ],
}
