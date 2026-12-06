// Ayudantes de las pruebas de equipos: abren una ruta con sesión y la API simulada.
import type { Categoria, Equipo, PaginaEquipos } from '@equitrak/shared'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../../../routes.tsx'
import { account, mockApi, type MockResponse } from '../../../test/api.ts'

export const admin = { ...account, rol: 'admin' }

export const categorias: Categoria[] = [
  { id: 1, nombre: 'Compactadoras', equipos: 1 },
  { id: 2, nombre: 'Excavadoras', equipos: 1 },
]

export const equipo: Equipo = {
  id: 5,
  categoriaId: 2,
  categoria: 'Excavadoras',
  codigoInterno: 'EXC-001',
  numeroSerie: 'CAT0320D2001',
  nombre: 'Excavadora CAT 320',
  tarifaDiaria: '4500.00',
  estadoFisico: 'disponible',
  ubicacionDeclarada: 'Bodega',
  creadoEn: '2026-12-01T15:00:00.000Z',
}

export const compactadora: Equipo = {
  ...equipo,
  id: 6,
  categoriaId: 1,
  categoria: 'Compactadoras',
  codigoInterno: 'COM-001',
  numeroSerie: 'BW120-77',
  nombre: 'Rodo compactador BW 120',
  tarifaDiaria: '1800.50',
  estadoFisico: 'en_mantenimiento',
  ubicacionDeclarada: 'Taller',
}

/** Respuesta de GET /api/equipos con esos equipos en una sola página. */
export function paginaDeEquipos(
  datos: Equipo[],
  pagina: Partial<PaginaEquipos> = {},
): MockResponse {
  return { status: 200, body: { datos, pagina: 1, limite: 20, total: datos.length, ...pagina } }
}

/**
 * Abre la ruta con la sesión dada (un empleado por defecto), la lista de
 * categorías y las respuestas simuladas de la API que pida la prueba.
 */
export function renderEquiposRoute(
  path: string,
  responses: Record<string, MockResponse | MockResponse[]>,
  sessionAccount: object = account,
) {
  const fetchSpy = mockApi({
    'GET /api/auth/yo': { status: 200, body: sessionAccount },
    'GET /api/categorias': { status: 200, body: categorias },
    ...responses,
  })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user, router, fetchSpy }
}

/** Cuerpo JSON de cada petición a la URL con ese método, en orden. */
export function bodiesSentTo(
  fetchSpy: ReturnType<typeof mockApi>,
  method: string,
  url: string,
): unknown[] {
  return fetchSpy.mock.calls
    .filter(([input, init]) => String(input) === url && init?.method === method)
    .map(([, init]) => JSON.parse(String(init?.body)))
}
