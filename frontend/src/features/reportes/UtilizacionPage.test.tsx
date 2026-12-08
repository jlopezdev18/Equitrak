import { hoyEnTegucigalpa, sumarDias, type ReporteUtilizacion } from '@equitrak/shared'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '../../routes.tsx'
import { account, mockApi, requestsTo, type MockResponse } from '../../test/api.ts'

const admin = { ...account, rol: 'admin' }
const hoy = hoyEnTegucigalpa()
const hace29 = sumarDias(hoy, -29)

/** URL de la API para ese rango y esa agrupación. */
function api(desde: string, hasta: string, agrupar: 'equipo' | 'categoria') {
  return `/api/reportes/utilizacion?desde=${desde}&hasta=${hasta}&agrupar=${agrupar}`
}

const ultimos30PorEquipo = api(hace29, hoy, 'equipo')

const porEquipo: ReporteUtilizacion = {
  desde: hace29,
  hasta: hoy,
  agrupar: 'equipo',
  datos: [
    {
      id: 5,
      codigoInterno: 'EXC-001',
      nombre: 'Excavadora CAT 320',
      categoria: 'Excavadoras',
      diasAlquilados: 15,
      diasPosibles: 30,
      utilizacion: 50,
    },
    {
      id: 6,
      codigoInterno: 'COM-001',
      nombre: 'Rodo compactador',
      categoria: 'Compactadoras',
      diasAlquilados: 10,
      diasPosibles: 30,
      utilizacion: 33.3,
    },
    {
      id: 7,
      codigoInterno: 'GEN-001',
      nombre: 'Generador 20 kVA',
      categoria: 'Generadores',
      diasAlquilados: 0,
      diasPosibles: 8,
      utilizacion: 0,
    },
  ],
}

const porCategoria: ReporteUtilizacion = {
  desde: '2026-11-01',
  hasta: '2026-11-30',
  agrupar: 'categoria',
  datos: [
    {
      id: 1,
      nombre: 'Excavadoras',
      equipos: 2,
      diasAlquilados: 25,
      diasPosibles: 40,
      utilizacion: 62.5,
    },
    {
      id: 2,
      nombre: 'Compactadoras',
      equipos: 1,
      diasAlquilados: 0,
      diasPosibles: 30,
      utilizacion: 0,
    },
  ],
}

function ok(body: ReporteUtilizacion): MockResponse {
  return { status: 200, body }
}

/** Abre la ruta con la sesión de un admin y las respuestas simuladas de la API. */
function renderReportes(path: string, responses: Record<string, MockResponse | MockResponse[]>) {
  const fetchSpy = mockApi({ 'GET /api/auth/yo': { status: 200, body: admin }, ...responses })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { user, router, fetchSpy }
}

/** Texto de las celdas de cada fila de la tabla, sin la de los encabezados. */
function filas(nombre: string) {
  return within(screen.getByRole('table', { name: nombre }))
    .getAllByRole('row')
    .slice(1)
    .map((fila) =>
      within(fila)
        .getAllByRole('cell')
        .map(({ textContent }) => textContent),
    )
}

describe('Reporte de utilización', () => {
  it('REP-01: «Reportes» abre la utilización por equipo de los últimos 30 días', async () => {
    const { user, router, fetchSpy } = renderReportes('/dashboard', {
      [`GET ${ultimos30PorEquipo}`]: ok(porEquipo),
    })

    await user.click(await screen.findByRole('link', { name: 'Reportes' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reporte de utilización' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/reportes/utilizacion')
    expect(screen.getByRole('link', { name: 'Reportes' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByLabelText('Desde')).toHaveValue(hace29)
    expect(screen.getByLabelText('Hasta')).toHaveValue(hoy)
    expect(screen.getByLabelText('Agrupar por')).toHaveValue('equipo')
    expect(screen.getByText(/^3 equipos, del /)).toHaveAttribute('role', 'status')
    expect(filas('Utilización por equipo')).toEqual([
      ['EXC-001', 'Excavadora CAT 320', 'Excavadoras', '15', '30', '50 %'],
      ['COM-001', 'Rodo compactador', 'Compactadoras', '10', '30', '33.3 %'],
      ['GEN-001', 'Generador 20 kVA', 'Generadores', '0', '8', '0 %'],
    ])
    expect(requestsTo(fetchSpy, ultimos30PorEquipo)).toHaveLength(1)
  })

  it('REP-02: el gráfico de barras muestra la utilización de cada equipo, de mayor a menor', async () => {
    renderReportes('/reportes/utilizacion', { [`GET ${ultimos30PorEquipo}`]: ok(porEquipo) })

    const grafico = await screen.findByRole('figure', { name: 'Gráfico de utilización por equipo' })

    expect(
      within(grafico)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'EXC-001 · Excavadora CAT 32050 %',
      'COM-001 · Rodo compactador33.3 %',
      'GEN-001 · Generador 20 kVA0 %',
    ])
  })

  it('REP-03: consulta otro rango agrupado por categoría', async () => {
    const porCategoriaUrl = api('2026-11-01', '2026-11-30', 'categoria')
    const { user, router, fetchSpy } = renderReportes('/reportes/utilizacion', {
      [`GET ${ultimos30PorEquipo}`]: ok(porEquipo),
      [`GET ${porCategoriaUrl}`]: ok(porCategoria),
    })

    const desde = await screen.findByLabelText('Desde')
    await user.clear(desde)
    await user.type(desde, '2026-11-01')
    await user.clear(screen.getByLabelText('Hasta'))
    await user.type(screen.getByLabelText('Hasta'), '2026-11-30')
    await user.selectOptions(screen.getByLabelText('Agrupar por'), 'Categoría')
    await user.click(screen.getByRole('button', { name: 'Consultar' }))

    expect(await screen.findByRole('table', { name: 'Utilización por categoría' })).toBeVisible()
    expect(router.state.location.search).toBe(
      '?desde=2026-11-01&hasta=2026-11-30&agrupar=categoria',
    )
    expect(screen.getByText('2 categorías, del 1 nov 2026 al 30 nov 2026.')).toHaveAttribute(
      'role',
      'status',
    )
    expect(filas('Utilización por categoría')).toEqual([
      ['Excavadoras', '2', '25', '40', '62.5 %'],
      ['Compactadoras', '1', '0', '30', '0 %'],
    ])
    expect(
      screen.getByRole('figure', { name: 'Gráfico de utilización por categoría' }),
    ).toBeInTheDocument()
    expect(requestsTo(fetchSpy, porCategoriaUrl)).toHaveLength(1)
  })

  it('REP-04: abre el rango y la agrupación de la URL', async () => {
    renderReportes('/reportes/utilizacion?desde=2026-11-01&hasta=2026-11-30&agrupar=categoria', {
      [`GET ${api('2026-11-01', '2026-11-30', 'categoria')}`]: ok(porCategoria),
    })

    expect(await screen.findByLabelText('Desde')).toHaveValue('2026-11-01')
    expect(screen.getByLabelText('Hasta')).toHaveValue('2026-11-30')
    expect(screen.getByLabelText('Agrupar por')).toHaveValue('categoria')
  })

  it('REP-05: un fin anterior al inicio muestra el error junto a Hasta y no consulta', async () => {
    const { user, fetchSpy } = renderReportes('/reportes/utilizacion', {
      [`GET ${ultimos30PorEquipo}`]: ok(porEquipo),
    })

    const hasta = await screen.findByLabelText('Hasta')
    await user.clear(hasta)
    await user.type(hasta, sumarDias(hace29, -1))
    await user.click(screen.getByRole('button', { name: 'Consultar' }))

    expect(
      await screen.findByText('La fecha de fin no puede ser anterior a la de inicio.'),
    ).toBeInTheDocument()
    expect(hasta).toHaveAttribute('aria-invalid', 'true')
    expect(hasta).toHaveAccessibleDescription(
      'La fecha de fin no puede ser anterior a la de inicio.',
    )
    expect(hasta).toHaveFocus()
    expect(
      fetchSpy.mock.calls.filter(([url]) => String(url).startsWith('/api/reportes')),
    ).toHaveLength(1)
  })

  it('REP-06: un fin posterior a hoy muestra el error junto a Hasta', async () => {
    const { user } = renderReportes('/reportes/utilizacion', {
      [`GET ${ultimos30PorEquipo}`]: ok(porEquipo),
    })

    const hasta = await screen.findByLabelText('Hasta')
    await user.clear(hasta)
    await user.type(hasta, sumarDias(hoy, 1))
    await user.click(screen.getByRole('button', { name: 'Consultar' }))

    expect(hasta).toHaveAccessibleDescription('La fecha de fin no puede ser posterior a hoy.')
  })

  it('REP-07: ordena la tabla al pulsar el encabezado de una columna', async () => {
    const { user } = renderReportes('/reportes/utilizacion', {
      [`GET ${ultimos30PorEquipo}`]: ok(porEquipo),
    })

    const tabla = await screen.findByRole('table', { name: 'Utilización por equipo' })
    const utilizacion = within(tabla).getByRole('columnheader', { name: /Utilización/ })
    expect(utilizacion).toHaveAttribute('aria-sort', 'descending')

    await user.click(within(tabla).getByRole('button', { name: /Utilización/ }))
    expect(utilizacion).toHaveAttribute('aria-sort', 'ascending')
    expect(filas('Utilización por equipo').map(([codigo]) => codigo)).toEqual([
      'GEN-001',
      'COM-001',
      'EXC-001',
    ])

    await user.click(within(tabla).getByRole('button', { name: /^Equipo/ }))
    expect(within(tabla).getByRole('columnheader', { name: /^Equipo/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    expect(utilizacion).not.toHaveAttribute('aria-sort')
    expect(filas('Utilización por equipo').map(([, nombre]) => nombre)).toEqual([
      'Excavadora CAT 320',
      'Generador 20 kVA',
      'Rodo compactador',
    ])

    await user.click(within(tabla).getByRole('button', { name: /Días posibles/ }))
    expect(filas('Utilización por equipo').map(([codigo]) => codigo)).toEqual([
      'EXC-001',
      'COM-001',
      'GEN-001',
    ])
  })

  it('REP-08: sin equipos en el rango lo indica, sin tabla ni gráfico', async () => {
    renderReportes('/reportes/utilizacion', {
      [`GET ${ultimos30PorEquipo}`]: ok({ ...porEquipo, datos: [] }),
    })

    expect(
      await screen.findByText('No hay equipos que se pudieran alquilar en este rango.'),
    ).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('figure')).not.toBeInTheDocument()
  })

  it('REP-09: si la API falla, avisa dentro del layout', async () => {
    renderReportes('/reportes/utilizacion', {
      [`GET ${ultimos30PorEquipo}`]: { status: 500, body: {} },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'No se pudo cargar el reporte' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a intentarlo' })).toHaveAttribute(
      'href',
      '/reportes/utilizacion',
    )
  })
})
