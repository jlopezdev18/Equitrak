import { hoyEnTegucigalpa, sumarDias } from '@equitrak/shared'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../routes.tsx'
import { account, dashboardHeading, mockApi, requestsTo } from '../../test/api.ts'
import { simularTransicionesDeVista } from '../../test/viewTransition.ts'
import { avisar } from './avisos.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

const sections = ['Dashboard', 'Equipos', 'Clientes', 'Alquileres', 'Facturas', 'Mantenimiento']

const admin = { ...account, rol: 'admin' }

/** Utilización por equipo de los últimos 30 días: lo primero que abre Reportes. */
const ultimos30 = { desde: sumarDias(hoyEnTegucigalpa(), -29), hasta: hoyEnTegucigalpa() }
const utilizacion = `/api/reportes/utilizacion?desde=${ultimos30.desde}&hasta=${ultimos30.hasta}&agrupar=equipo`

/** Abre una ruta del personal con la sesión de la cuenta dada, un empleado por defecto. */
async function renderWithSession(path = '/dashboard', sessionAccount: object = account) {
  const fetchSpy = mockApi({
    'GET /api/auth/yo': { status: 200, body: sessionAccount },
    'GET /api/clientes': { status: 200, body: { datos: [], pagina: 1, limite: 20, total: 0 } },
    'GET /api/equipos': { status: 200, body: { datos: [], pagina: 1, limite: 20, total: 0 } },
    'GET /api/categorias': { status: 200, body: [] },
    'GET /api/personal': { status: 200, body: { datos: [], pagina: 1, limite: 20, total: 0 } },
    'GET /api/alquileres': { status: 200, body: { datos: [], pagina: 1, limite: 20, total: 0 } },
    'GET /api/alquileres/clientes': { status: 200, body: [] },
    'GET /api/facturas': { status: 200, body: { datos: [], pagina: 1, limite: 20, total: 0 } },
    'GET /api/ordenes-mantenimiento?estado=abierta': {
      status: 200,
      body: { datos: [], pagina: 1, limite: 20, total: 0 },
    },
    [`GET ${utilizacion}`]: {
      status: 200,
      body: { ...ultimos30, agrupar: 'equipo', datos: [] },
    },
  })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('navigation', { name: 'Principal' })
  return { user, router, fetchSpy }
}

describe('Layout de la aplicación', () => {
  it('APP-01: muestra el menú de la cuenta y la navegación principal', async () => {
    await renderWithSession()
    // jsdom también da el rol banner al `header` de PageHeader, aunque esté dentro
    // de `main`; en el navegador, el único banner es la barra lateral, la primera.
    const [header] = screen.getAllByRole('banner')
    const profile = within(header).getByRole('button', { name: 'Cuenta de Ana López' })
    expect(profile).toHaveTextContent('AL')
    expect(profile).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).not.toBeInTheDocument()
    const links = within(screen.getByRole('navigation', { name: 'Principal' })).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(sections)
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: dashboardHeading })).toBeInTheDocument()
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
    expect(requestsTo(fetchSpy, '/api/auth/yo')).toHaveLength(1)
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
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reporte de utilización' }),
    ).toBeInTheDocument()
  })

  it.each(['/personal', '/reportes/utilizacion'])(
    'APP-06: un empleado que abre %s ve un aviso de acceso denegado',
    async (path) => {
      const { router } = await renderWithSession(path)
      expect(screen.getByRole('heading', { level: 1, name: 'Acceso denegado' })).toBeInTheDocument()
      expect(screen.getByText('Esta sección es solo para administradores.')).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Personal' })).not.toBeInTheDocument()
      expect(router.state.location.pathname).toBe(path)
    },
  )

  it('APP-07: «Saltar al contenido» es el primer elemento enfocable y lleva al contenido', async () => {
    const { user } = await renderWithSession()
    await user.tab()
    const skipLink = screen.getByRole('link', { name: 'Saltar al contenido' })
    expect(skipLink).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('APP-08: el botón «Menú» muestra y oculta la navegación', async () => {
    const { user } = await renderWithSession()
    const menu = screen.getByRole('button', { name: 'Menú' })
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    const panel = document.getElementById(menu.getAttribute('aria-controls') ?? '')
    expect(panel).toContainElement(nav)
    await user.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    await user.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('APP-08: el teclado abre y cierra el menú', async () => {
    const { user } = await renderWithSession()
    const menu = screen.getByRole('button', { name: 'Menú' })
    menu.focus()
    await user.keyboard('{Enter}')
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard(' ')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('APP-08: un clic fuera cierra el menú', async () => {
    const { user } = await renderWithSession()
    const menu = screen.getByRole('button', { name: 'Menú' })
    await user.click(menu)
    await user.click(screen.getByRole('heading', { level: 1, name: dashboardHeading }))
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('APP-08: sacar el foco del menú lo cierra', async () => {
    const { user } = await renderWithSession()
    const menu = screen.getByRole('button', { name: 'Menú' })
    const profile = screen.getByRole('button', { name: 'Cuenta de Ana López' })
    await user.click(menu)
    // Las seis secciones del empleado y el menú de la cuenta, el último del panel.
    for (let step = 0; step < 7; step++) await user.tab()
    expect(profile).toHaveFocus()
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    await user.tab()
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('APP-08: elegir una sección cierra el menú', async () => {
    const { user } = await renderWithSession()
    const menu = screen.getByRole('button', { name: 'Menú' })
    await user.click(menu)
    await user.click(screen.getByRole('link', { name: 'Clientes' }))
    await screen.findByRole('heading', { level: 1, name: 'Clientes' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('APP-08: Escape cierra el menú y devuelve el foco al botón', async () => {
    const { user } = await renderWithSession()
    const menu = screen.getByRole('button', { name: 'Menú' })
    await user.click(menu)
    await user.tab()
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveFocus()
  })

  it.each([
    ['/dashboard', 'Equipos', 'Equipos'],
    ['/equipos', 'Alquileres', 'Alquileres'],
    ['/alquileres', 'Dashboard', dashboardHeading],
  ])(
    'APP-09: desde %s, elegir %s en el menú cambia al instante, sin transición de vista',
    async (path, section, heading) => {
      const { user } = await renderWithSession(path)
      const link = screen.getByRole('link', { name: section })
      const startViewTransition = simularTransicionesDeVista()

      await user.click(link)

      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      // Mientras dura una transición de vista, el navegador descarta los clics.
      expect(startViewTransition).not.toHaveBeenCalled()
    },
  )

  it('APP-10: el menú de la cuenta muestra el nombre, el correo, el rol y «Cerrar sesión»', async () => {
    const { user } = await renderWithSession('/dashboard', admin)
    const profile = screen.getByRole('button', { name: 'Cuenta de Ana López' })
    await user.click(profile)
    expect(profile).toHaveAttribute('aria-expanded', 'true')
    const panel = document.getElementById(profile.getAttribute('aria-controls') ?? '')
    expect(panel).not.toBeNull()
    const card = within(panel as HTMLElement)
    expect(card.getByText('Ana López')).toBeInTheDocument()
    expect(card.getByText('ana@gmail.com')).toBeInTheDocument()
    expect(card.getByText('Administrador')).toBeInTheDocument()
    expect(card.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument()
    await user.click(profile)
    expect(profile).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).not.toBeInTheDocument()
  })

  it('APP-10: Escape cierra el menú de la cuenta y devuelve el foco al botón', async () => {
    const { user } = await renderWithSession()
    const profile = screen.getByRole('button', { name: 'Cuenta de Ana López' })
    await user.click(profile)
    await user.tab()
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(profile).toHaveAttribute('aria-expanded', 'false')
    expect(profile).toHaveFocus()
  })

  it('APP-10: un clic fuera cierra el menú de la cuenta', async () => {
    const { user } = await renderWithSession()
    const profile = screen.getByRole('button', { name: 'Cuenta de Ana López' })
    await user.click(profile)
    await user.click(screen.getByRole('heading', { level: 1, name: dashboardHeading }))
    expect(profile).toHaveAttribute('aria-expanded', 'false')
  })

  it('APP-10: sacar el foco del menú de la cuenta lo cierra', async () => {
    const { user } = await renderWithSession()
    const profile = screen.getByRole('button', { name: 'Cuenta de Ana López' })
    await user.click(profile)
    await user.tab()
    await user.tab()
    expect(profile).toHaveAttribute('aria-expanded', 'false')
  })

  it('APP-11: mientras carga la sección elegida, el contenido se marca como ocupado', async () => {
    const { user, fetchSpy } = await renderWithSession('/dashboard')
    const responder = fetchSpy.getMockImplementation()!
    let liberarEquipos = () => {}
    const equiposEnEspera = new Promise<void>((resolve) => {
      liberarEquipos = resolve
    })
    fetchSpy.mockImplementation(async (input, init) => {
      if (String(input).startsWith('/api/equipos')) await equiposEnEspera
      return responder(input, init)
    })
    const contenido = screen.getByRole('main')

    await user.click(screen.getByRole('link', { name: 'Equipos' }))

    await waitFor(() => expect(contenido).toHaveAttribute('aria-busy', 'true'))
    liberarEquipos()
    expect(await screen.findByRole('heading', { level: 1, name: 'Equipos' })).toBeInTheDocument()
    expect(contenido).not.toHaveAttribute('aria-busy', 'true')
  })

  it('APP-12: el admin ve las secciones en los grupos «Operación» y «Administración»', async () => {
    await renderWithSession('/dashboard', admin)
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    const labelsOf = (group: HTMLElement) =>
      within(group)
        .getAllByRole('link')
        .map((link) => link.textContent)

    expect(labelsOf(within(nav).getByRole('list', { name: 'Operación' }))).toEqual(sections)
    expect(labelsOf(within(nav).getByRole('list', { name: 'Administración' }))).toEqual([
      'Personal',
      'Reportes',
    ])
  })

  it('APP-12: el empleado no ve el grupo «Administración»', async () => {
    await renderWithSession()
    const nav = screen.getByRole('navigation', { name: 'Principal' })

    expect(within(nav).getByRole('list', { name: 'Operación' })).toBeInTheDocument()
    expect(within(nav).queryByRole('list', { name: 'Administración' })).not.toBeInTheDocument()
    expect(within(nav).queryByText('Administración')).not.toBeInTheDocument()
  })

  it('APP-13: muestra la barra de carga mientras se abre otra sección', async () => {
    const { user, fetchSpy } = await renderWithSession('/dashboard')
    const responder = fetchSpy.getMockImplementation()!
    let liberarClientes = () => {}
    const clientesEnEspera = new Promise<void>((resolve) => {
      liberarClientes = resolve
    })
    fetchSpy.mockImplementation(async (input, init) => {
      if (String(input).startsWith('/api/clientes')) await clientesEnEspera
      return responder(input, init)
    })
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Clientes' }))

    expect(
      await screen.findByRole('progressbar', { name: 'Cargando la sección' }),
    ).toBeInTheDocument()
    liberarClientes()
    expect(await screen.findByRole('heading', { level: 1, name: 'Clientes' })).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('APP-15: el aviso de una acción sigue a la vista al cambiar de sección, y cerrarlo lleva el foco al contenido', async () => {
    const { user } = await renderWithSession()
    act(() => avisar({ mensaje: 'Pago registrado.' }))

    await user.click(screen.getByRole('link', { name: 'Clientes' }))
    await screen.findByRole('heading', { level: 1, name: 'Clientes' })
    const avisos = screen.getByRole('status', { name: 'Avisos' })
    expect(avisos).toHaveTextContent('Pago registrado.')

    await user.click(within(avisos).getByRole('button', { name: 'Cerrar el aviso' }))
    expect(avisos).toBeEmptyDOMElement()
    expect(screen.getByRole('main')).toHaveFocus()
  })
})
