import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, useSearchParams } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import PestanasDeFiltro from './PestanasDeFiltro.tsx'

/** Una lista de facturas filtrada por `?pago=` con tres pestañas. */
function Lista() {
  const [searchParams] = useSearchParams()
  const pago = searchParams.get('pago')
  return (
    <>
      <PestanasDeFiltro
        etiqueta="Filtrar facturas"
        pestanas={[
          { etiqueta: 'Todas', to: '/facturas', actual: pago === null },
          { etiqueta: 'Pendientes', to: '/facturas?pago=pendiente', actual: pago === 'pendiente' },
          { etiqueta: 'Pagadas', to: '/facturas?pago=pagada', actual: pago === 'pagada' },
        ]}
      />
      <p>Filtro: {pago ?? 'todas'}</p>
    </>
  )
}

function renderLista(path: string) {
  const router = createMemoryRouter([{ path: '/facturas', element: <Lista /> }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />)
  return { user: userEvent.setup(), router }
}

describe('PestanasDeFiltro', () => {
  it('es una navegación con su nombre y un enlace por pestaña', () => {
    renderLista('/facturas')

    const pestanas = screen.getByRole('navigation', { name: 'Filtrar facturas' })
    expect(
      within(pestanas)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Todas', 'Pendientes', 'Pagadas'])
    expect(within(pestanas).getByRole('link', { name: 'Pendientes' })).toHaveAttribute(
      'href',
      '/facturas?pago=pendiente',
    )
  })

  it('marca la pestaña actual con aria-current y ninguna otra', () => {
    renderLista('/facturas?pago=pagada')

    expect(screen.getByRole('link', { name: 'Pagadas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Todas' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('link', { name: 'Pendientes' })).not.toHaveAttribute('aria-current')
  })

  it('cambia de pestaña al seguir su enlace', async () => {
    const { user, router } = renderLista('/facturas')

    await user.click(screen.getByRole('link', { name: 'Pendientes' }))

    expect(router.state.location.search).toBe('?pago=pendiente')
    expect(screen.getByText('Filtro: pendiente')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pendientes' })).toHaveAttribute('aria-current', 'page')
  })
})
