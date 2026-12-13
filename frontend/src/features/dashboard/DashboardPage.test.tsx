import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { account, requestsTo } from '../../test/api.ts'
import { alquiler } from '../alquileres/testing.tsx'
import { emptyDashboard, renderDashboardRoute } from './testing.tsx'

/** La sección del dashboard con ese encabezado, dentro de otra si se indica. */
function section(name: string, container: HTMLElement = document.body) {
  return within(container).getByRole('region', { name })
}

/** Texto de cada dato (cliente, equipo y obra) de cada elemento de la lista de la sección. */
function itemsOf(region: HTMLElement) {
  return within(region)
    .getAllByRole('listitem')
    .map((item) =>
      within(item)
        .getAllByRole('definition')
        .map(({ textContent }) => textContent),
    )
}

describe('Dashboard del personal', () => {
  it('DASH-09: una cuenta sin correo se identifica con su teléfono', async () => {
    renderDashboardRoute('/dashboard', undefined, {
      'GET /api/auth/yo': { status: 200, body: { ...account, correo: null } },
    })

    expect(
      await screen.findByText('Sesión iniciada como Ana López (9999-0000).'),
    ).toBeInTheDocument()
  })

  it('DASH-01: muestra el número de equipos por estado, cada uno enlazado a la lista filtrada', async () => {
    const { fetchSpy } = renderDashboardRoute('/dashboard')

    await screen.findByRole('region', { name: 'Equipos por estado' })
    const estados = section('Equipos por estado')
    expect(
      within(estados)
        .getAllByRole('link')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Disponible 12',
      'Reservado 3',
      'Alquilado 7',
      'En mantenimiento 1',
      'Fuera de servicio 2',
    ])
    expect(within(estados).getByRole('link', { name: 'Reservado 3' })).toHaveAttribute(
      'href',
      '/equipos?estado=reservado',
    )
    expect(within(estados).getByRole('link', { name: 'Fuera de servicio 2' })).toHaveAttribute(
      'href',
      '/equipos?estado=fuera_de_servicio',
    )
    expect(requestsTo(fetchSpy, '/api/dashboard')).toHaveLength(1)
  })

  it('DASH-02: lista los vencidos en el orden de la API con cliente, equipo, obra y días de atraso', async () => {
    renderDashboardRoute('/dashboard')

    const vencidos = await screen.findByRole('region', { name: 'Alquileres vencidos' })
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

  it('DASH-03: muestra las entregas y devoluciones previstas para hoy y mañana con su fecha', async () => {
    renderDashboardRoute('/dashboard')

    const hoy = await screen.findByRole('region', { name: 'Hoy' })
    expect(within(hoy).getByText('8 dic 2026')).toHaveAttribute('dateTime', '2026-12-08')
    expect(itemsOf(section('Entregas de hoy', hoy))).toEqual([
      ['Constructora Lempira', 'GEN-001 · Planta eléctrica', 'Torre Morazán'],
    ])
    expect(itemsOf(section('Devoluciones de hoy', hoy))).toEqual([
      ['Luis Mejía', 'MEZ-002 · Mezcladora', 'Bodega Mejía'],
    ])
    expect(within(hoy).getByRole('link', { name: 'Alquiler n.º 18' })).toHaveAttribute(
      'href',
      '/alquileres/18',
    )

    const manana = section('Mañana')
    expect(within(manana).getByText('9 dic 2026')).toHaveAttribute('dateTime', '2026-12-09')
    expect(itemsOf(section('Entregas de mañana', manana))).toEqual([
      ['Ana Reyes', 'EXC-002 · Excavadora CAT 320', 'Casa Reyes'],
    ])
    expect(within(manana).getByRole('link', { name: 'Alquiler n.º 21' })).toHaveAttribute(
      'href',
      '/alquileres/21',
    )
    expect(
      within(section('Devoluciones de mañana', manana)).getByText(
        'No hay devoluciones previstas para mañana.',
      ),
    ).toBeInTheDocument()
  })

  it('DASH-08: las entregas y devoluciones de cada día son regiones con un nombre distinto', async () => {
    renderDashboardRoute('/dashboard')

    await screen.findByRole('region', { name: 'Hoy' })
    for (const nombre of [
      'Entregas de hoy',
      'Devoluciones de hoy',
      'Entregas de mañana',
      'Devoluciones de mañana',
    ]) {
      expect(screen.getAllByRole('region', { name: nombre })).toHaveLength(1)
    }
    expect(screen.queryByRole('region', { name: 'Entregas' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3, name: /^Entregas/ })).toHaveLength(2)
  })

  it('DASH-04: sin datos, cada sección explica que está vacía', async () => {
    renderDashboardRoute('/dashboard', { status: 200, body: emptyDashboard })

    const estados = await screen.findByRole('region', { name: 'Equipos por estado' })
    expect(within(estados).getByText('Aún no hay equipos registrados.')).toBeInTheDocument()
    expect(within(estados).getByRole('link', { name: 'Registrar un equipo' })).toHaveAttribute(
      'href',
      '/equipos/nuevo',
    )
    expect(
      within(section('Alquileres vencidos')).getByText('No hay alquileres vencidos.'),
    ).toBeInTheDocument()
    const hoy = section('Hoy')
    expect(
      within(section('Entregas de hoy', hoy)).getByText('No hay entregas previstas para hoy.'),
    ).toBeInTheDocument()
    expect(
      within(section('Devoluciones de hoy', hoy)).getByText(
        'No hay devoluciones previstas para hoy.',
      ),
    ).toBeInTheDocument()
    const manana = section('Mañana')
    expect(
      within(section('Entregas de mañana', manana)).getByText(
        'No hay entregas previstas para mañana.',
      ),
    ).toBeInTheDocument()
    expect(
      within(section('Devoluciones de mañana', manana)).getByText(
        'No hay devoluciones previstas para mañana.',
      ),
    ).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByRole('listitem')).not.toBeInTheDocument()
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
