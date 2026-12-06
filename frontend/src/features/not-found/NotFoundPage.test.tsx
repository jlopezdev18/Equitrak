import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '../../routes.tsx'

function renderPath(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('Página no encontrada', () => {
  it.each(['/ruta-desconocida', '/login/extra'])('se muestra al abrir %s', async (path) => {
    renderPath(path)

    const main = await screen.findByRole('main')
    expect(
      within(main).getByRole('heading', { level: 1, name: 'Página no encontrada' }),
    ).toBeInTheDocument()
    expect(within(main).getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute(
      'href',
      '/',
    )
    await waitFor(() => expect(document.title).toBe('Página no encontrada — Equitrak'))
  })

  it('vuelve al inicio de sesión desde el enlace', async () => {
    const user = userEvent.setup()
    const router = renderPath('/ruta-desconocida')

    await user.click(await screen.findByRole('link', { name: 'Volver al inicio' }))

    expect(await screen.findByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })
})
