import type { RouteObject } from 'react-router'
import { clientStatusAction, createClientAction, updateClientAction } from './actions.ts'
import ClientDetailPage from './ClientDetailPage.tsx'
import ClientListPage from './ClientListPage.tsx'
import ClientsErrorBoundary from './ClientsErrorBoundary.tsx'
import EditClientPage from './EditClientPage.tsx'
import { clientDetailLoader, clientLoader, clientsLoader } from './loaders.ts'
import NewClientPage from './NewClientPage.tsx'
import './clientes.css'

/** Vistas de clientes (ADR 0007): sus datos llegan por loaders y se guardan con actions. */
export const clientRoutes: RouteObject = {
  path: 'clientes',
  ErrorBoundary: ClientsErrorBoundary,
  children: [
    { index: true, loader: clientsLoader, Component: ClientListPage },
    { path: 'nuevo', action: createClientAction, Component: NewClientPage },
    {
      path: ':id',
      loader: clientDetailLoader,
      action: clientStatusAction,
      Component: ClientDetailPage,
    },
    {
      path: ':id/editar',
      loader: clientLoader,
      action: updateClientAction,
      Component: EditClientPage,
    },
  ],
}
