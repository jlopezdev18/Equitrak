import type { RouteObject } from 'react-router'
import { alquileresRoutes } from '../alquileres/routes.tsx'
import { requireAccount, ROOT_ROUTE_ID } from '../auth/session.ts'
import { catalogoRoutes } from '../catalogo/routes.tsx'
import { clientRoutes } from '../clientes/routes.tsx'
import DashboardPage from '../dashboard/DashboardPage.tsx'
import { facturacionRoutes, tasaIsvRoute } from '../facturacion/routes.tsx'
import { mantenimientoRoutes } from '../mantenimiento/routes.tsx'
import { personalRoute } from '../personal/routes.tsx'
import { reportesRoutes } from '../reportes/routes.tsx'
import AppLayout from './AppLayout.tsx'
import PendingSection from './PendingSection.tsx'
import RequireAdmin from './RequireAdmin.tsx'
import { sections, type Section } from './sections.ts'

function pendingRoute({ path, label }: Section): RouteObject {
  return { path, element: <PendingSection title={label} /> }
}

/** Secciones con rutas propias, que no usan la página provisional. */
const ownRoutes = new Set([
  'dashboard',
  'equipos',
  'clientes',
  'alquileres',
  'facturas',
  'mantenimiento',
  'personal',
  'reportes',
])

const pendingSections = sections.filter(({ path }) => !ownRoutes.has(path))

/**
 * Ruta raíz del personal (ADR 0007): su loader exige sesión una sola vez para
 * todas sus vistas. Cada módulo sustituirá aquí su página provisional.
 */
export const appRoutes: RouteObject[] = [
  {
    id: ROOT_ROUTE_ID,
    loader: requireAccount,
    Component: AppLayout,
    children: [
      { path: 'dashboard', Component: DashboardPage },
      ...catalogoRoutes,
      clientRoutes,
      alquileresRoutes,
      facturacionRoutes,
      mantenimientoRoutes,
      ...pendingSections.filter(({ adminOnly }) => !adminOnly).map(pendingRoute),
      {
        Component: RequireAdmin,
        children: [
          personalRoute,
          reportesRoutes,
          tasaIsvRoute,
          ...pendingSections.filter(({ adminOnly }) => adminOnly).map(pendingRoute),
        ],
      },
    ],
  },
]
