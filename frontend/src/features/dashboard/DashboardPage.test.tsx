import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { account, requestsTo } from '../../test/api.ts'
import { alquiler } from '../alquileres/testing.tsx'
import { dashboard, emptyDashboard, renderDashboardRoute } from './testing.tsx'

afterEach(() => {
  vi.useRealTimers()
})

/** La sección del dashboard con ese encabezado. */
function section(name: string) {
  return screen.getByRole('region', { name })
}

/** Texto de cada dato (cliente, equipo y obra) de cada elemento de la lista. */
function itemsOf(container: HTMLElement) {
  return within(container)
    .getAllByRole('listitem')
    .map((item) =>
      within(item)
        .getAllByRole('definition')
        .map(({ textContent }) => textContent),
    )
}

/** Espera a que cargue el dashboard: su `h1` es el saludo. */
async function waitForDashboard() {
  return screen.findByRole('heading', { level: 1, name: /, Ana$/ })
}

describe('Dashboard del personal', () => {
  it.each([
    ['2026-12-08T13:30:00Z', 'Buenos días, Ana'],
    ['2026-12-08T17:59:00Z', 'Buenos días, Ana'],
    ['2026-12-08T18:00:00Z', 'Buenas tardes, Ana'],
    ['2026-12-09T00:59:00Z', 'Buenas tardes, Ana'],
    ['2026-12-09T01:00:00Z', 'Buenas noches, Ana'],
    ['2026-12-09T10:59:00Z', 'Buenas noches, Ana'],
    ['2026-12-09T11:00:00Z', 'Buenos días, Ana'],
  ])('DASH-10: a las %s saluda con «%s», según la hora de Tegucigalpa', async (ahora, saludo) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(ahora))
    renderDashboardRoute('/dashboard')

    expect(await screen.findByRole('heading', { level: 1, name: saludo })).toBeInTheDocument()
  })

  it('DASH-10: muestra la fecha de hoy que da la API, con el día de la semana', async () => {
    renderDashboardRoute('/dashboard')

    await waitForDashboard()
    expect(screen.getByText('Martes, 8 de diciembre de 2026')).toHaveAttribute(
      'dateTime',
      '2026-12-08',
    )
    expect(screen.queryByText(/Sesión iniciada como/)).not.toBeInTheDocument()
  })

  it('DASH-01: muestra el inventario por estado con su total y su porcentaje, enlazado a la lista filtrada', async () => {
    const { fetchSpy } = renderDashboardRoute('/dashboard')

    await waitForDashboard()
    const inventario = section('Inventario')
    expect(within(inventario).getByText('25 equipos')).toBeInTheDocument()
    const estados = within(inventario).getAllByRole('link', { name: /% del inventario$/ })
    expect(estados.map(({ textContent }) => textContent)).toEqual([
      'Disponible 12 48 % del inventario',
      'Reservado 3 12 % del inventario',
      'Alquilado 7 28 % del inventario',
      'En mantenimiento 1 4 % del inventario',
      'Fuera de servicio 2 8 % del inventario',
    ])
    expect(estados[1]).toHaveAttribute('href', '/equipos?estado=reservado')
    expect(estados[4]).toHaveAttribute('href', '/equipos?estado=fuera_de_servicio')
    expect(within(inventario).getByRole('link', { name: 'Ver todos los equipos' })).toHaveAttribute(
      'href',
      '/equipos',
    )
    expect(requestsTo(fetchSpy, '/api/dashboard')).toHaveLength(1)
  })

  it('DASH-01: los porcentajes salen de los totales de la API y suman 100', async () => {
    renderDashboardRoute('/dashboard', {
      status: 200,
      body: {
        ...dashboard,
        equiposPorEstado: {
          disponible: 1,
          reservado: 1,
          alquilado: 1,
          en_mantenimiento: 0,
          fuera_de_servicio: 0,
        },
      },
    })

    await waitForDashboard()
    const inventario = section('Inventario')
    expect(within(inventario).getByText('3 equipos')).toBeInTheDocument()
    const porcentajes = within(inventario)
      .getAllByText(/% del inventario$/)
      .map(({ textContent }) => Number.parseInt(textContent, 10))
    expect(porcentajes).toEqual([34, 33, 33, 0, 0])
  })

  it('DASH-02: avisa de los vencidos en el orden de la API con cliente, equipo, obra y días de atraso', async () => {
    renderDashboardRoute('/dashboard')

    await waitForDashboard()
    const vencidos = section('Alquileres vencidos')
    expect(
      within(vencidos).getByText('2 equipos sin devolver. El más atrasado lleva 10 días.'),
    ).toBeInTheDocument()
    expect(itemsOf(vencidos)).toEqual([
      ['Ana Reyes', 'EXC-001 · Excavadora CAT 320', 'Casa Reyes'],
      ['Constructora Lempira', 'COM-001 · Rodo compactador', 'Residencial Los Pinos'],
    ])
    const [primero, segundo] = within(vencidos).getAllByRole('listitem')
    expect(within(primero).getByText('10 días de atraso')).toBeInTheDocument()
    expect(within(segundo).getByText('1 día de atraso')).toBeInTheDocument()
    expect(within(primero).getByRole('link', { name: 'Alquiler n.º 9' })).toHaveAttribute(
      'href',
      '/alquileres/9',
    )
  })

  it('DASH-02: con un solo vencido, el aviso habla en singular', async () => {
    renderDashboardRoute('/dashboard', {
      status: 200,
      body: { ...dashboard, vencidos: dashboard.vencidos.slice(1) },
    })

    await waitForDashboard()
    expect(
      within(section('Alquileres vencidos')).getByText(
        '1 equipo sin devolver. El más atrasado lleva 1 día.',
      ),
    ).toBeInTheDocument()
  })

  it('DASH-03: la agenda muestra hoy las entregas y luego las devoluciones, cada una con su etiqueta', async () => {
    renderDashboardRoute('/dashboard')

    await waitForDashboard()
    const agenda = section('Agenda')
    expect(within(agenda).getByRole('tab', { name: 'Hoy 2' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(within(agenda).getByRole('tab', { name: 'Mañana 1' })).toHaveAttribute(
      'aria-selected',
      'false',
    )
    const panel = within(agenda).getByRole('tabpanel', { name: 'Hoy 2' })
    expect(within(panel).getByText('8 dic 2026')).toHaveAttribute('dateTime', '2026-12-08')
    expect(itemsOf(panel)).toEqual([
      ['Constructora Lempira', 'GEN-001 · Planta eléctrica', 'Torre Morazán'],
      ['Luis Mejía', 'MEZ-002 · Mezcladora', 'Bodega Mejía'],
    ])
    const [entrega, devolucion] = within(panel).getAllByRole('listitem')
    expect(within(entrega).getByText('Entrega')).toBeInTheDocument()
    expect(within(devolucion).getByText('Devolución')).toBeInTheDocument()
    expect(within(devolucion).getByRole('link', { name: 'Alquiler n.º 18' })).toHaveAttribute(
      'href',
      '/alquileres/18',
    )
  })

  it('DASH-03: al elegir Mañana, la agenda muestra su fecha y su trabajo', async () => {
    const { user } = renderDashboardRoute('/dashboard')

    await waitForDashboard()
    const agenda = section('Agenda')
    await user.click(within(agenda).getByRole('tab', { name: 'Mañana 1' }))

    expect(within(agenda).getByRole('tab', { name: 'Mañana 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(within(agenda).getAllByRole('tabpanel')).toHaveLength(1)
    const panel = within(agenda).getByRole('tabpanel', { name: 'Mañana 1' })
    expect(within(panel).getByText('9 dic 2026')).toHaveAttribute('dateTime', '2026-12-09')
    expect(itemsOf(panel)).toEqual([['Ana Reyes', 'EXC-002 · Excavadora CAT 320', 'Casa Reyes']])
    expect(within(panel).getByText('Entrega')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Alquiler n.º 21' })).toHaveAttribute(
      'href',
      '/alquileres/21',
    )
  })

  it('DASH-08: las pestañas de la agenda se recorren con las flechas, Inicio y Fin', async () => {
    const { user } = renderDashboardRoute('/dashboard')

    await waitForDashboard()
    const agenda = section('Agenda')
    const hoy = within(agenda).getByRole('tab', { name: 'Hoy 2' })
    const manana = within(agenda).getByRole('tab', { name: 'Mañana 1' })
    expect(within(agenda).getByRole('tablist', { name: 'Día de la agenda' })).toBeInTheDocument()
    expect(hoy).toHaveAttribute('tabindex', '0')
    expect(manana).toHaveAttribute('tabindex', '-1')

    hoy.focus()
    await user.keyboard('{ArrowRight}')
    expect(manana).toHaveFocus()
    expect(manana).toHaveAttribute('aria-selected', 'true')
    expect(manana).toHaveAttribute('tabindex', '0')
    expect(hoy).toHaveAttribute('tabindex', '-1')
    expect(within(agenda).getByRole('tabpanel', { name: 'Mañana 1' })).toBeInTheDocument()

    await user.keyboard('{ArrowRight}')
    expect(hoy).toHaveFocus()
    expect(hoy).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowLeft}')
    expect(manana).toHaveFocus()
    await user.keyboard('{Home}')
    expect(hoy).toHaveFocus()
    await user.keyboard('{End}')
    expect(manana).toHaveFocus()
    expect(manana).toHaveAttribute('aria-selected', 'true')

    await user.tab()
    expect(within(agenda).getByRole('link', { name: 'Alquiler n.º 21' })).toHaveFocus()
  })

  it('DASH-11: un empleado ve los cuatro accesos rápidos de su trabajo diario', async () => {
    renderDashboardRoute('/dashboard')

    await waitForDashboard()
    const accesos = within(section('Accesos rápidos')).getAllByRole('link')
    expect(accesos.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Nueva reserva', '/alquileres/nuevo'],
      ['Registrar equipo', '/equipos/nuevo'],
      ['Nuevo cliente', '/clientes/nuevo'],
      ['Registrar pago', '/facturas?pago=pendiente'],
    ])
  })

  it('DASH-11: el admin ve además «Crear empleado», que lleva a Personal', async () => {
    renderDashboardRoute('/dashboard', undefined, {
      'GET /api/auth/yo': { status: 200, body: { ...account, rol: 'admin' } },
    })

    await waitForDashboard()
    const accesos = within(section('Accesos rápidos')).getAllByRole('link')
    expect(accesos.map(({ textContent }) => textContent)).toEqual([
      'Nueva reserva',
      'Registrar equipo',
      'Nuevo cliente',
      'Registrar pago',
      'Crear empleado',
    ])
    expect(accesos.at(-1)).toHaveAttribute('href', '/personal')
  })

  it('DASH-04: sin datos, no hay aviso de vencidos y cada sección explica que está vacía', async () => {
    const { user } = renderDashboardRoute('/dashboard', { status: 200, body: emptyDashboard })

    await waitForDashboard()
    const inventario = section('Inventario')
    expect(within(inventario).getByText('Aún no hay equipos registrados.')).toBeInTheDocument()
    expect(within(inventario).getByRole('link', { name: 'Registrar un equipo' })).toHaveAttribute(
      'href',
      '/equipos/nuevo',
    )
    expect(within(inventario).queryByText(/% del inventario$/)).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Alquileres vencidos' })).not.toBeInTheDocument()

    const agenda = section('Agenda')
    expect(within(agenda).getByRole('tab', { name: 'Hoy 0' })).toBeInTheDocument()
    expect(
      within(agenda).getByText('No hay entregas ni devoluciones previstas para hoy.'),
    ).toBeInTheDocument()
    await user.click(within(agenda).getByRole('tab', { name: 'Mañana 0' }))
    expect(
      within(agenda).getByText('No hay entregas ni devoluciones previstas para mañana.'),
    ).toBeInTheDocument()
    expect(within(agenda).queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('DASH-05: al pulsar un vencido se abre el detalle de su alquiler', async () => {
    const { user, router } = renderDashboardRoute('/dashboard', undefined, {
      'GET /api/alquileres/9': { status: 200, body: { ...alquiler, id: 9 } },
    })

    await user.click(await screen.findByRole('link', { name: 'Alquiler n.º 9' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler n.º 9' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/alquileres/9')
  })

  it('DASH-06: si la API falla, avisa dentro del layout y ofrece reintentar', async () => {
    renderDashboardRoute('/dashboard', { status: 500 })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'No se pudo cargar el dashboard' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Reintentar' })).toHaveAttribute('href', '/dashboard')
  })
})
