import { redirect, type RouteObject } from 'react-router'
import IngresosPage from './IngresosPage.tsx'
import {
  ingresosLoader,
  mantenimientoLoader,
  utilizacionLoader,
  vencidosLoader,
} from './loaders.ts'
import MantenimientoPage from './MantenimientoPage.tsx'
import ReportesErrorBoundary from './ReportesErrorBoundary.tsx'
import ReportesLayout from './ReportesLayout.tsx'
import UtilizacionPage from './UtilizacionPage.tsx'
import VencidosPage from './VencidosPage.tsx'
import './reportes.css'

/**
 * Vistas de reportes (ADR 0007), hijas de RequireAdmin: un empleado ve el aviso
 * de acceso denegado, y el 403 de su loader no llega a mostrarse. Cada reporte
 * lleva su ErrorBoundary para que un fallo de la API no quite las pestañas.
 * `/reportes` lleva al de utilización.
 */
export const reportesRoutes: RouteObject = {
  path: 'reportes',
  Component: ReportesLayout,
  children: [
    { index: true, loader: () => redirect('/reportes/utilizacion') },
    {
      path: 'utilizacion',
      loader: utilizacionLoader,
      Component: UtilizacionPage,
      ErrorBoundary: ReportesErrorBoundary,
    },
    {
      path: 'ingresos',
      loader: ingresosLoader,
      Component: IngresosPage,
      ErrorBoundary: ReportesErrorBoundary,
    },
    {
      path: 'vencidos',
      loader: vencidosLoader,
      Component: VencidosPage,
      ErrorBoundary: ReportesErrorBoundary,
    },
    {
      path: 'mantenimiento',
      loader: mantenimientoLoader,
      Component: MantenimientoPage,
      ErrorBoundary: ReportesErrorBoundary,
    },
  ],
}
