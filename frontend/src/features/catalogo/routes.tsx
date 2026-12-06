import { Link, type RouteObject } from 'react-router'
import PendingSection from '../layout/PendingSection.tsx'
import { categoriasAction, categoriasLoader } from './categorias.ts'
import CategoriasPage from './CategoriasPage.tsx'

/**
 * Rutas del catálogo, hijas de la ruta raíz del personal (ADR 0007). La lista de
 * equipos sigue provisional hasta su card; desde ella se llega a las categorías.
 */
export const catalogoRoutes: RouteObject[] = [
  {
    path: 'equipos',
    children: [
      {
        index: true,
        element: (
          <PendingSection title="Equipos">
            <p>
              <Link to="categorias">Categorías</Link>
            </p>
          </PendingSection>
        ),
      },
      {
        path: 'categorias',
        Component: CategoriasPage,
        loader: categoriasLoader,
        action: categoriasAction,
      },
    ],
  },
]
