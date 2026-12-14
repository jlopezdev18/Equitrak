import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, useSearchParams } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import Paginacion from './Paginacion.tsx'

/** Una lista de 45 elementos, 20 por página, con la página de la URL. */
function Lista() {
  const [searchParams] = useSearchParams()
  const pagina = Number(searchParams.get('pagina') ?? '1')
  return <Paginacion pagina={pagina} limite={20} total={45} />
}

function renderLista(path: string) {
  const router = createMemoryRouter([{ path: '/equipos', element: <Lista /> }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />)
  return { user: userEvent.setup(), router }
}

describe('Paginacion', () => {
  it('dice qué elementos se muestran y de cuántos', () => {
    renderLista('/equipos')

    const paginacion = screen.getByRole('navigation', { name: 'Paginación' })
    expect(within(paginacion).getByText(/^Mostrando/)).toHaveTextContent('Mostrando 1–20 de 45')
    expect(within(paginacion).getByText('Página 1 de 3')).toBeInTheDocument()
  })

  it('enlaza cada página y anuncia la actual con aria-current', () => {
    renderLista('/equipos?pagina=2')

    const paginacion = screen.getByRole('navigation', { name: 'Paginación' })
    expect(within(paginacion).getByRole('link', { name: 'Página 2' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(paginacion).getByRole('link', { name: 'Página 1' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(within(paginacion).getByRole('link', { name: 'Página 3' })).toHaveAttribute(
      'href',
      '/equipos?pagina=3',
    )
    expect(within(paginacion).getByText(/^Mostrando/)).toHaveTextContent('Mostrando 21–40 de 45')
  })

  it('conserva los demás parámetros y quita `pagina` en la primera página', () => {
    renderLista('/equipos?estado=disponible&pagina=2')

    const paginacion = screen.getByRole('navigation', { name: 'Paginación' })
    expect(within(paginacion).getByRole('link', { name: 'Página 1' })).toHaveAttribute(
      'href',
      '/equipos?estado=disponible',
    )
    expect(within(paginacion).getByRole('link', { name: 'Anterior' })).toHaveAttribute(
      'href',
      '/equipos?estado=disponible',
    )
    expect(within(paginacion).getByRole('link', { name: 'Siguiente' })).toHaveAttribute(
      'href',
      '/equipos?estado=disponible&pagina=3',
    )
  })

  it('no enlaza «Anterior» en la primera página ni «Siguiente» en la última', async () => {
    const { user, router } = renderLista('/equipos')

    expect(screen.queryByRole('link', { name: 'Anterior' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Página 3' }))

    expect(router.state.location.search).toBe('?pagina=3')
    expect(screen.getByText(/^Mostrando/)).toHaveTextContent('Mostrando 41–45 de 45')
    expect(screen.queryByRole('link', { name: 'Siguiente' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Anterior' })).toBeInTheDocument()
  })

  it('no aparece si todo cabe en una página', () => {
    render(
      <MemoryRouter>
        <Paginacion pagina={1} limite={20} total={20} />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })
})
