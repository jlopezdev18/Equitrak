// Ayudantes de las pruebas de reportes: abrir una vista con la sesión de un
// admin y leer las filas de una tabla.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../../routes.tsx'
import { account, mockApi, type MockResponse } from '../../test/api.ts'

const admin = { ...account, rol: 'admin' }

/** Respuesta 200 de la API con ese cuerpo. */
export function ok(body: unknown): MockResponse {
  return { status: 200, body }
}

/** Abre la ruta con la sesión de un admin y las respuestas simuladas de la API. */
export function renderReportes(
  path: string,
  responses: Record<string, MockResponse | MockResponse[]>,
) {
  const fetchSpy = mockApi({ 'GET /api/auth/yo': { status: 200, body: admin }, ...responses })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user, router, fetchSpy }
}

/** Grupos de filas de la tabla: encabezados, cuerpo y, si la hay, la fila de totales. */
function gruposDeFilas(nombre: string) {
  return within(screen.getByRole('table', { name: nombre })).getAllByRole('rowgroup')
}

/** Texto de las celdas de cada fila del cuerpo de la tabla, sin encabezados ni totales. */
export function filas(nombre: string) {
  return within(gruposDeFilas(nombre)[1])
    .getAllByRole('row')
    .map((fila) =>
      within(fila)
        .getAllByRole('cell')
        .map(({ textContent }) => textContent),
    )
}

/** Texto de la fila de totales de la tabla: su encabezado y sus celdas. */
export function filaDeTotales(nombre: string) {
  const fila = within(gruposDeFilas(nombre)[2]).getByRole('row')
  return [...within(fila).getAllByRole('rowheader'), ...within(fila).getAllByRole('cell')].map(
    ({ textContent }) => textContent,
  )
}
