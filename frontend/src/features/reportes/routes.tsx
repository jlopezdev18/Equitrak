import { redirect, type RouteObject } from 'react-router'
import { utilizacionLoader } from './loaders.ts'
import ReportesErrorBoundary from './ReportesErrorBoundary.tsx'
import UtilizacionPage from './UtilizacionPage.tsx'
import './reportes.css'

/**
 * Vistas de reportes (ADR 0007), hijas de RequireAdmin: un empleado ve el aviso
 * de acceso denegado, y el 403 de su loader no llega a mostrarse. `/reportes`
 * lleva al único reporte que hay por ahora.
 */
export const reportesRoutes: RouteObject = {
  path: 'reportes',
  ErrorBoundary: ReportesErrorBoundary,
  children: [
    { index: true, loader: () => redirect('/reportes/utilizacion') },
    { path: 'utilizacion', loader: utilizacionLoader, Component: UtilizacionPage },
  ],
}
