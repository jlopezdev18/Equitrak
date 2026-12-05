import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../routes.tsx'
import { account, mockApi } from '../../test/api.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

const sections = ['Dashboard', 'Equipos', 'Clientes', 'Alquileres', 'Facturas', 'Mantenimiento']

const admin = { ...account, rol: 'admin' }

/** Abre una ruta del personal con la sesión de la cuenta dada, un empleado por defecto. */
async function renderWithSession(path = '/dashboard', sessionAccount: object = account) {
  const fetchSpy = mockApi({ 'GET /api/auth/yo': { status: 200, body: sessionAccount } })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('navigation', { name: 'Principal' })
  return { user, router, fetchSpy }
}

describe('Layout de la aplicación', () => {
  it('APP-01: muestra el nombre de la cuenta, «Cerrar sesión» y la navegación principal', async () => {
    await renderWithSession()
    const header = screen.getByRole('banner')
    expect(within(header).getByText('Ana López')).toBeInTheDocument()
    expect(within(header).getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument()
    const links = within(screen.getByRole('navigation', { name: 'Principal' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(sections)
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it.each(sections.slice(1))(
    'APP-02: el enlace %s abre su sección y queda marcado como actual',
    async (section) => {
      const { user, router } = await renderWithSession()
      await user.click(screen.getByRole('link', { name: section }))
      expect(await screen.findByRole('heading', { level: 1, name: section })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe(`/${section.toLowerCase()}`)
      expect(screen.getByRole('link', { name: section })).toHaveAttribute('aria-current', 'page')
      expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
    },
  )

  it('APP-03: consulta la sesión una sola vez al navegar entre secciones', async () => {
    const { user, fetchSpy } = await renderWithSession()
    await user.click(screen.getByRole('link', { name: 'Equipos' }))
    await user.click(screen.getByRole('link', { name: 'Clientes' }))
    await screen.findByRole('heading', { level: 1, name: 'Clientes' })
    expect(fetchSpy).toHaveBeenCalledOnce()
  })

  it.each(['/dashboard', '/equipos', '/mantenimiento'])(
    'APP-04: abrir %s sin sesión redirige al login',
    async (path) => {
      mockApi({ 'GET /api/auth/yo': { status: 401, body: {} } })
      const router = createMemoryRouter(routes, { initialEntries: [path] })
      render(<RouterProvider router={router} />)
      await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
      expect(await screen.findByRole('form', { name: 'Iniciar sesión' })).toBeInTheDocument()
    },
  )

  it('APP-05: un admin ve además Personal y Reportes, y puede abrirlos', async () => {
    const { user } = await renderWithSession('/dashboard', admin)
    const links = within(screen.getByRole('navigation', { name: 'Principal' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([...sections, 'Personal', 'Reportes'])
    await user.click(screen.getByRole('link', { name: 'Personal' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Personal' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Reportes' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Reportes' })).toBeInTheDocument()
  })

  it.each(['/personal', '/reportes'])(
    'APP-06: un empleado que abre %s ve un aviso de acceso denegado',
    async (path) => {
      const { router } = await renderWithSession(path)
      expect(screen.getByRole('heading', { level: 1, name: 'Acceso denegado' })).toBeInTheDocument()
      expect(screen.getByText('Esta sección es solo para administradores.')).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Personal' })).not.toBeInTheDocument()
      expect(router.state.location.pathname).toBe(path)
    },
  )
})
