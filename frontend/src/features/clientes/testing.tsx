// Ayudantes de las pruebas de clientes: abren una ruta con sesión y la API simulada.
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../../routes.tsx'
import { account, mockApi, type MockResponse } from '../../test/api.ts'
import type { Client, ClientPage } from './types.ts'

export const client: Client = {
  id: 7,
  nombre: 'Constructora Lempira',
  tipo: 'empresa',
  documento: '0801-1990-12345',
  telefono: '+50499990000',
  direccion: 'Colonia Palmira, Tegucigalpa',
  activo: true,
  creadoEn: '2026-12-01T15:00:00.000Z',
}

/** Respuesta de GET /api/clientes con esos clientes en una sola página. */
export function clientPage(datos: Client[], page: Partial<ClientPage> = {}): MockResponse {
  return { status: 200, body: { datos, pagina: 1, limite: 20, total: datos.length, ...page } }
}

/** Abre la ruta con la sesión de un empleado y las respuestas simuladas de la API. */
export function renderClientRoute(
  path: string,
  responses: Record<string, MockResponse | MockResponse[]>,
) {
  const fetchSpy = mockApi({ 'GET /api/auth/yo': { status: 200, body: account }, ...responses })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user, router, fetchSpy }
}

/** Cuerpo JSON de cada petición a la URL, en orden. */
export function bodiesSentTo(fetchSpy: ReturnType<typeof mockApi>, url: string): unknown[] {
  return fetchSpy.mock.calls
    .filter(([input, init]) => String(input) === url && init?.body !== undefined)
    .map(([, init]) => JSON.parse(String(init?.body)))
}
