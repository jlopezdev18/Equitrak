// Ayudantes de las pruebas de mantenimiento: abren una ruta con sesión y la API simulada.
import type { DetalleOrden, OpcionesOrden, OrdenMantenimiento } from '@equitrak/shared'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../../routes.tsx'
import { account, mockApi, type MockResponse } from '../../test/api.ts'

/** Orden abierta como aparece en una lista. */
export const abiertaEnLista: OrdenMantenimiento = {
  id: 3,
  equipoId: 5,
  codigoInterno: 'EXC-001',
  equipo: 'Excavadora CAT 320',
  tipo: 'correctiva',
  descripcion: 'Cambio de mangueras hidráulicas',
  estado: 'abierta',
  costo: null,
  fechaApertura: '2026-12-07',
  fechaCierre: null,
  abiertaPor: 'Ana López',
  cerradaPor: null,
}

/** Orden cerrada como aparece en una lista. */
export const cerradaEnLista: OrdenMantenimiento = {
  id: 2,
  equipoId: 6,
  codigoInterno: 'COM-001',
  equipo: 'Rodo compactador',
  tipo: 'preventiva',
  descripcion: 'Cambio de aceite',
  estado: 'cerrada',
  costo: '2500.00',
  fechaApertura: '2026-12-01',
  fechaCierre: '2026-12-03',
  abiertaPor: 'Ana López',
  cerradaPor: 'Luis Mejía',
}

/** Detalle de la orden abierta, sin reservas afectadas. */
export const ordenAbierta: DetalleOrden = { ...abiertaEnLista, reservasAfectadas: [] }

export const ordenCerrada: DetalleOrden = { ...cerradaEnLista, reservasAfectadas: [] }

export const opciones: OpcionesOrden = {
  equipos: [
    {
      id: 6,
      codigoInterno: 'COM-001',
      nombre: 'Rodo compactador',
      estadoFisico: 'en_mantenimiento',
    },
    { id: 5, codigoInterno: 'EXC-001', nombre: 'Excavadora CAT 320', estadoFisico: 'disponible' },
  ],
}

/** Respuesta de GET /api/ordenes-mantenimiento con esas órdenes en una sola página. */
export function paginaDeOrdenes(
  datos: OrdenMantenimiento[],
  pagina: { pagina?: number; limite?: number; total?: number } = {},
): MockResponse {
  return { status: 200, body: { datos, pagina: 1, limite: 20, total: datos.length, ...pagina } }
}

/** Abre la ruta con la sesión de una empleada y las respuestas simuladas de la API que pida la prueba. */
export function renderMantenimientoRoute(
  path: string,
  responses: Record<string, MockResponse | MockResponse[]>,
) {
  const fetchSpy = mockApi({ 'GET /api/auth/yo': { status: 200, body: account }, ...responses })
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
