// Ayudantes de las pruebas del dashboard: abren una ruta con sesión y la API simulada.
import type { Dashboard } from '@equitrak/shared'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../../routes.tsx'
import { account, mockApi, type MockResponse } from '../../test/api.ts'

export { emptyDashboard } from '../../test/api.ts'

/** Dashboard con equipos en cada estado, dos líneas vencidas y trabajo para hoy y mañana. */
export const dashboard: Dashboard = {
  equiposPorEstado: {
    disponible: 12,
    reservado: 3,
    alquilado: 7,
    en_mantenimiento: 1,
    fuera_de_servicio: 2,
  },
  vencidos: [
    {
      id: 40,
      alquilerId: 9,
      cliente: 'Ana Reyes',
      codigoInterno: 'EXC-001',
      equipo: 'Excavadora CAT 320',
      obra: 'Casa Reyes',
      fechaFin: '2026-11-28',
      diasDeAtraso: 10,
    },
    {
      id: 41,
      alquilerId: 15,
      cliente: 'Constructora Lempira',
      codigoInterno: 'COM-001',
      equipo: 'Rodo compactador',
      obra: 'Residencial Los Pinos',
      fechaFin: '2026-12-07',
      diasDeAtraso: 1,
    },
  ],
  hoy: {
    fecha: '2026-12-08',
    entregas: [
      {
        id: 50,
        alquilerId: 20,
        cliente: 'Constructora Lempira',
        codigoInterno: 'GEN-001',
        equipo: 'Planta eléctrica',
        obra: 'Torre Morazán',
      },
    ],
    devoluciones: [
      {
        id: 51,
        alquilerId: 18,
        cliente: 'Luis Mejía',
        codigoInterno: 'MEZ-002',
        equipo: 'Mezcladora',
        obra: 'Bodega Mejía',
      },
    ],
  },
  manana: {
    fecha: '2026-12-09',
    entregas: [
      {
        id: 52,
        alquilerId: 21,
        cliente: 'Ana Reyes',
        codigoInterno: 'EXC-002',
        equipo: 'Excavadora CAT 320',
        obra: 'Casa Reyes',
      },
    ],
    devoluciones: [],
  },
}

/** Abre la ruta con la sesión de un empleado, el dashboard indicado y las respuestas que pida la prueba. */
export function renderDashboardRoute(
  path: string,
  dashboardResponse: MockResponse = { status: 200, body: dashboard },
  responses: Record<string, MockResponse | MockResponse[]> = {},
) {
  const fetchSpy = mockApi({
    'GET /api/auth/yo': { status: 200, body: account },
    'GET /api/dashboard': dashboardResponse,
    ...responses,
  })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user, router, fetchSpy }
}
