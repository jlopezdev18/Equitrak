import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import { paginaAlquileres, renderAlquileresRoute, reservado, vencido } from './testing.tsx'

/** Texto de cada celda de las filas de datos de la lista. */
function celdas() {
  const [, ...filas] = within(screen.getByRole('table', { name: 'Alquileres' })).getAllByRole('row')
  return filas.map((fila) =>
    within(fila)
      .getAllByRole('cell')
      .map((celda) => celda.textContent),
  )
}

describe('Lista de alquileres', () => {
  it('LIS-01: muestra cada alquiler con su cliente, obra, fechas, estado y total, y marca los vencidos', async () => {
    renderAlquileresRoute('/alquileres', {
      'GET /api/alquileres': paginaAlquileres([reservado, vencido]),
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Alquileres' })).toBeInTheDocument()
    expect(screen.getByText('2 alquileres')).toHaveAttribute('role', 'status')
    expect(celdas()).toEqual([
      [
        'n.º 12',
        'Constructora Lempira',
        'Residencial Los Pinos',
        '10 dic 2026',
        '12 dic 2026',
        'Reservado',
        'L 15,300.50',
      ],
      [
        'n.º 9',
        'Ana Reyes',
        'Casa Reyes',
        '20 nov 2026',
        '1 dic 2026',
        'EntregadoVencido',
        'L 27,000.00',
      ],
    ])
  })

  it('LIS-01: el número lleva al detalle del alquiler', async () => {
    const { user, router } = renderAlquileresRoute('/alquileres', {
      'GET /api/alquileres': paginaAlquileres([reservado]),
      'GET /api/alquileres/12': {
        status: 200,
        body: {
          ...reservado,
          registradoPor: 'Ana López',
          creadoEn: '2026-12-07T15:00:00.000Z',
          lineas: [],
        },
      },
    })

    await user.click(await screen.findByRole('link', { name: 'n.º 12' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler n.º 12' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/alquileres/12')
  })

  it('LIS-02: avisa si aún no hay alquileres y conserva «Nueva reserva»', async () => {
    renderAlquileresRoute('/alquileres')

    expect(await screen.findByText('Aún no hay alquileres registrados.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Nueva reserva' })).toHaveAttribute(
      'href',
      '/alquileres/nuevo',
    )
  })

  it('LIS-03: filtra por estado, cliente y rango de fechas', async () => {
    const url = '/api/alquileres?estado=entregado&cliente=8&desde=2026-12-01&hasta=2026-12-31'
    const { user, router, fetchSpy } = renderAlquileresRoute('/alquileres', {
      'GET /api/alquileres': paginaAlquileres([reservado, vencido]),
      [`GET ${url}`]: paginaAlquileres([vencido]),
    })

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Estado' }), 'Entregado')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Cliente' }), 'Ana Reyes')
    await user.type(screen.getByLabelText('Desde'), '2026-12-01')
    await user.type(screen.getByLabelText('Hasta'), '2026-12-31')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))

    expect(await screen.findByText('1 alquiler')).toBeInTheDocument()
    expect(requestsTo(fetchSpy, url)).toHaveLength(1)
    expect(router.state.location.search).toBe(
      '?estado=entregado&cliente=8&desde=2026-12-01&hasta=2026-12-31',
    )
    expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveValue('entregado')
    expect(screen.getByRole('combobox', { name: 'Cliente' })).toHaveValue('8')
  })

  it('LIS-04: «Solo vencidos» muestra los alquileres vencidos', async () => {
    const { user, router } = renderAlquileresRoute('/alquileres', {
      'GET /api/alquileres': paginaAlquileres([reservado, vencido]),
      'GET /api/alquileres?vencidos=true': paginaAlquileres([vencido]),
    })

    await user.click(await screen.findByRole('checkbox', { name: 'Solo vencidos' }))
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))

    expect(await screen.findByText('1 alquiler')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?vencidos=true')
    expect(celdas()).toHaveLength(1)
    expect(screen.getByRole('checkbox', { name: 'Solo vencidos' })).toBeChecked()
  })

  it('LIS-04: avisa si ningún alquiler coincide con los filtros', async () => {
    renderAlquileresRoute('/alquileres?vencidos=true', {
      'GET /api/alquileres?vencidos=true': paginaAlquileres([]),
    })

    expect(await screen.findByText('Ningún alquiler coincide con los filtros.')).toBeInTheDocument()
  })

  it('LIS-05: rechaza una fecha «Hasta» anterior a «Desde» junto al campo, sin llamar a la API', async () => {
    const { user, fetchSpy } = renderAlquileresRoute('/alquileres')

    await user.type(await screen.findByLabelText('Desde'), '2026-12-10')
    await user.type(screen.getByLabelText('Hasta'), '2026-12-09')
    await user.click(screen.getByRole('button', { name: 'Filtrar' }))

    const hasta = screen.getByLabelText('Hasta')
    expect(hasta).toHaveAccessibleDescription('La fecha «Hasta» no puede ser anterior a «Desde».')
    expect(hasta).toHaveFocus()
    expect(requestsTo(fetchSpy, '/api/alquileres')).toHaveLength(1)
  })

  it('LIS-06: pagina la lista y conserva los filtros', async () => {
    const { user, router } = renderAlquileresRoute('/alquileres?estado=entregado', {
      'GET /api/alquileres?estado=entregado': paginaAlquileres([vencido], { total: 45 }),
      'GET /api/alquileres?estado=entregado&pagina=2': paginaAlquileres([reservado], {
        pagina: 2,
        total: 45,
      }),
    })

    const paginacion = await screen.findByRole('navigation', { name: 'Paginación' })
    expect(within(paginacion).getByText('Página 1 de 3')).toBeInTheDocument()
    await user.click(within(paginacion).getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?estado=entregado&pagina=2')
    expect(screen.getByRole('link', { name: 'Anterior' })).toBeInTheDocument()
  })
})
