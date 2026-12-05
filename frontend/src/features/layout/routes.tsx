import type { RouteObject } from 'react-router'
import { requireAccount, ROOT_ROUTE_ID } from '../auth/session.ts'
import DashboardPage from '../dashboard/DashboardPage.tsx'
import AppLayout from './AppLayout.tsx'
import PendingSection from './PendingSection.tsx'
import { sections } from './sections.ts'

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
      ...sections
        .filter(({ path }) => path !== 'dashboard')
        .map(({ path, label }) => ({ path, element: <PendingSection title={label} /> })),
    ],
  },
]
