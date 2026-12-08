import type { RouteObject } from 'react-router'
import DashboardErrorBoundary from './DashboardErrorBoundary.tsx'
import DashboardPage from './DashboardPage.tsx'
import { dashboardLoader } from './loaders.ts'
import './dashboard.css'

/** Primera pantalla del personal tras iniciar sesión (ADR 0007): sus datos llegan con un loader. */
export const dashboardRoute: RouteObject = {
  path: 'dashboard',
  loader: dashboardLoader,
  Component: DashboardPage,
  ErrorBoundary: DashboardErrorBoundary,
}
