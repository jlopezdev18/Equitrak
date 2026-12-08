import type { RouteObject } from 'react-router'
import { categoriasAction, categoriasLoader } from './categorias.ts'
import CategoriasPage from './CategoriasPage.tsx'
import { equiposRoutes } from './equipos/routes.tsx'

/**
 * Rutas del catálogo, hijas de la ruta raíz del personal (ADR 0007): la lista,
 * el detalle y el formulario de equipos, y la vista de categorías.
 */
export const catalogoRoutes: RouteObject[] = [
  {
    path: 'equipos',
    children: [
      equiposRoutes,
      {
        path: 'categorias',
        Component: CategoriasPage,
        loader: categoriasLoader,
        action: categoriasAction,
      },
    ],
  },
]
