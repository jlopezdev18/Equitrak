// Ayudantes de las pruebas de facturación: abren una ruta con sesión y la API simulada.
import type { DetalleFactura, ResumenFactura, TasaIsvVigente } from '@equitrak/shared'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { routes } from '../../routes.tsx'
import { account, mockApi, type MockResponse } from '../../test/api.ts'

/** Factura vigente, aún sin pagos, como aparece en la lista. */
export const vigenteEnLista: ResumenFactura = {
  id: 4,
  numero: 'EQ-000123',
  alquilerId: 12,
  clienteId: 7,
  cliente: 'Constructora Lempira',
  fechaEmision: '2026-12-07',
  total: '23634.23',
  anulada: false,
  saldo: '23634.23',
  pagada: false,
}

/** Factura anulada como aparece en la lista. */
export const anuladaEnLista: ResumenFactura = {
  id: 3,
  numero: 'EQ-000122',
  alquilerId: 9,
  clienteId: 8,
  cliente: 'Ana Reyes',
  fechaEmision: '2026-12-01',
  total: '5175.00',
  anulada: true,
  saldo: '5175.00',
  pagada: false,
}

/** Detalle de la factura vigente: dos líneas, una con cargo por retraso, y el 15 % de ISV. */
export const factura: DetalleFactura = {
  ...vigenteEnLista,
  documentoCliente: '08011999123456',
  direccionCliente: 'Col. Palmira, Tegucigalpa',
  subtotal: '20551.50',
  tasaIsv: '0.1500',
  isv: '3082.73',
  emitidaPor: 'Ana López',
  motivoAnulacion: null,
  anulacion: null,
  lineas: [
    {
      id: 1,
      descripcion: 'EXC-001 Excavadora CAT 320',
      dias: 10,
      tarifaDiaria: '1500.00',
      cargoPorRetraso: '3000.00',
      importe: '18000.00',
    },
    {
      id: 2,
      descripcion: 'COM-001 Rodo compactador',
      dias: 3,
      tarifaDiaria: '850.50',
      cargoPorRetraso: '0.00',
      importe: '2551.50',
    },
  ],
  pagos: [],
}

/** Sin tasa fijada: rige el 15 % por defecto. */
export const tasaPorDefecto: TasaIsvVigente = {
  tasa: '0.1500',
  registradaEn: null,
  registradaPor: null,
}

export const tasaFijada: TasaIsvVigente = {
  tasa: '0.1800',
  registradaEn: '2026-12-07T15:00:00.000Z',
  registradaPor: 'Luis Mejía',
}

export const admin = { ...account, id: 2, nombreCompleto: 'Luis Mejía', rol: 'admin' }

/** Respuesta de GET /api/facturas con esas facturas en una sola página, salvo que se indique otra. */
export function paginaDeFacturas(
  datos: ResumenFactura[],
  pagina: { pagina?: number; limite?: number; total?: number } = {},
): MockResponse {
  return { status: 200, body: { datos, pagina: 1, limite: 20, total: datos.length, ...pagina } }
}

/**
 * Abre la ruta con la sesión de una empleada, o del admin si se pide, y las
 * respuestas simuladas de la API que pida la prueba.
 */
export function renderFacturacionRoute(
  path: string,
  responses: Record<string, MockResponse | MockResponse[]>,
  cuenta: typeof account = account,
) {
  const fetchSpy = mockApi({ 'GET /api/auth/yo': { status: 200, body: cuenta }, ...responses })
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
