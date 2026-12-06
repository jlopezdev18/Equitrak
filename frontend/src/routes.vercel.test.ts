import { rutasDelFrontend } from '@equitrak/shared/rutas-del-frontend'
import type { RouteObject } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from './routes.tsx'

/**
 * Primer segmento de las rutas de primer nivel. Las rutas sin `path`, como los
 * layouts, no añaden segmento, así que se cuentan sus hijas.
 */
function topLevelSegments(list: RouteObject[]): string[] {
  return list.flatMap((route) =>
    route.path === undefined
      ? topLevelSegments(route.children ?? [])
      : [route.path.replace(/^\//, '').split('/')[0] ?? ''],
  )
}

describe('rutas del frontend en Vercel', () => {
  // Vercel responde 404 a cualquier otra ruta (backend/src/scripts/salida-vercel.ts).
  it('coinciden con la lista de @equitrak/shared que usa el despliegue', () => {
    const segments = topLevelSegments(routes).filter((segment) => !['', '*'].includes(segment))

    expect(new Set(segments)).toEqual(new Set(rutasDelFrontend))
  })
})
