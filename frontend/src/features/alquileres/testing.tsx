// Ayudantes de las pruebas de alquileres: abren una ruta con sesión y la API simulada.
import {
  hoyEnTegucigalpa,
  sumarDias,
  type Alquiler,
  type EquipoReservable,
  type OpcionesReserva,
} from '@equitrak/shared'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../../routes.tsx'
import { account, mockApi, type MockResponse } from '../../test/api.ts'

/** Día que queda a `n` días de hoy en Tegucigalpa, para que las pruebas no caduquen. */
export function dia(n: number): string {
  return sumarDias(hoyEnTegucigalpa(), n)
}

export const opciones: OpcionesReserva = {
  clientes: [
    { id: 7, nombre: 'Constructora Lempira', documento: '0801-1990-12345' },
    { id: 8, nombre: 'Ana Reyes', documento: '0801-1985-00001' },
  ],
  equipos: [
    { id: 5, codigoInterno: 'EXC-001', nombre: 'Excavadora CAT 320', tarifaDiaria: '4500.00' },
    { id: 6, codigoInterno: 'COM-001', nombre: 'Rodo compactador', tarifaDiaria: '1800.50' },
  ],
}

export const alquiler: Alquiler = {
  id: 12,
  clienteId: 7,
  cliente: 'Constructora Lempira',
  obra: 'Residencial Los Pinos',
  registradoPor: 'Ana López',
  creadoEn: '2026-12-07T15:00:00.000Z',
  estado: 'reservado',
  total: '15300.50',
  lineas: [
    {
      id: 30,
      equipoId: 5,
      codigoInterno: 'EXC-001',
      equipo: 'Excavadora CAT 320',
      fechaInicio: '2026-12-10',
      fechaFin: '2026-12-12',
      dias: 3,
      tarifaDiaria: '4500.00',
      importe: '13500.00',
      estado: 'reservada',
    },
    {
      id: 31,
      equipoId: 6,
      codigoInterno: 'COM-001',
      equipo: 'Rodo compactador',
      fechaInicio: '2026-12-11',
      fechaFin: '2026-12-11',
      dias: 1,
      tarifaDiaria: '1800.50',
      importe: '1800.50',
      estado: 'reservada',
    },
  ],
}

/** URL de la API con los equipos libres entre esos días. */
export function disponiblesUrl(desde: string, hasta: string): string {
  return `/api/equipos/disponibles?${new URLSearchParams({ desde, hasta })}`
}

/** Respuesta simulada de GET /api/equipos/disponibles para esos días: todos libres, salvo otros. */
export function disponibles(
  desde: string,
  hasta: string,
  equipos: EquipoReservable[] = opciones.equipos,
): Record<string, MockResponse> {
  return { [`GET ${disponiblesUrl(desde, hasta)}`]: { status: 200, body: equipos } }
}

/**
 * Abre la ruta con la sesión de un empleado, las opciones de reserva, todos los
 * equipos libres en las fechas que usan las pruebas y las respuestas que pida la prueba.
 */
export function renderAlquileresRoute(
  path: string,
  responses: Record<string, MockResponse | MockResponse[]> = {},
) {
  const fetchSpy = mockApi({
    'GET /api/auth/yo': { status: 200, body: account },
    'GET /api/alquileres/opciones': { status: 200, body: opciones },
    ...disponibles(dia(3), dia(5)),
    ...disponibles(dia(4), dia(4)),
    ...responses,
  })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user, router, fetchSpy }
}

/** Cuerpo JSON de cada petición POST a la URL, en orden. */
export function bodiesSentTo(fetchSpy: ReturnType<typeof mockApi>, url: string): unknown[] {
  return fetchSpy.mock.calls
    .filter(([input, init]) => String(input) === url && init?.method === 'POST')
    .map(([, init]) => JSON.parse(String(init?.body)))
}
