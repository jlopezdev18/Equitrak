import type { RouteObject } from 'react-router'
import { requireAccount, ROOT_ROUTE_ID } from '../auth/session.ts'
import DashboardPage from '../dashboard/DashboardPage.tsx'
import AppLayout from './AppLayout.tsx'
import PendingSection from './PendingSection.tsx'
import RequireAdmin from './RequireAdmin.tsx'
import { sections, type Section } from './sections.ts'

function pendingRoute({ path, label }: Section): RouteObject {
  return { path, element: <PendingSection title={label} /> }
}

const pendingSections = sections.filter(({ path }) => path !== 'dashboard')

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
      ...pendingSections.filter(({ adminOnly }) => !adminOnly).map(pendingRoute),
      {
        Component: RequireAdmin,
        children: pendingSections.filter(({ adminOnly }) => adminOnly).map(pendingRoute),
      },
    ],
  },
]
