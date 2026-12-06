import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import { client, clientPage, renderClientRoute } from './testing.tsx'

const inactiveClient = {
  ...client,
  id: 8,
  nombre: 'Ana Reyes',
  tipo: 'persona',
  documento: '0501-1985-00001',
  telefono: '+15551234567',
  activo: false,
} as const

describe('Lista de clientes', () => {
  it('CLI-01: muestra cada cliente con su tipo, documento, teléfono y estado', async () => {
    renderClientRoute('/clientes', { 'GET /api/clientes': clientPage([client, inactiveClient]) })

    const table = await screen.findByRole('table', { name: 'Clientes' })
    const [, first, second] = within(table).getAllByRole('row')
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Constructora Lempira', 'Empresa', '0801-1990-12345', '+504 9999-0000', 'Activo'])
    expect(
      within(second)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Ana Reyes', 'Persona', '0501-1985-00001', '+15551234567', 'Inactivo'])
    expect(screen.getByRole('heading', { level: 1, name: 'Clientes' })).toBeInTheDocument()
    expect(screen.getByText('2 clientes')).toBeInTheDocument()
  })

  it('CLI-01: el nombre lleva al detalle del cliente', async () => {
    const { user, router } = renderClientRoute('/clientes', {
      'GET /api/clientes': clientPage([client]),
      'GET /api/clientes/7': { status: 200, body: client },
    })

    await user.click(await screen.findByRole('link', { name: 'Constructora Lempira' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Constructora Lempira' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/clientes/7')
  })

  it('CLI-02: avisa si no hay clientes registrados', async () => {
    renderClientRoute('/clientes', { 'GET /api/clientes': clientPage([]) })

    expect(await screen.findByText('Aún no hay clientes registrados.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('CLI-03: busca por nombre, documento o teléfono', async () => {
    const { user, router, fetchSpy } = renderClientRoute('/clientes', {
      'GET /api/clientes': clientPage([client, inactiveClient]),
      'GET /api/clientes?busqueda=9999-0000': clientPage([client]),
    })

    await user.type(
      await screen.findByRole('searchbox', { name: 'Buscar por nombre, documento o teléfono' }),
      '9999-0000',
    )
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(await screen.findByText('1 cliente')).toBeInTheDocument()
    expect(requestsTo(fetchSpy, '/api/clientes?busqueda=9999-0000')).toHaveLength(1)
    expect(router.state.location.search).toBe('?busqueda=9999-0000')
    expect(screen.getByRole('searchbox')).toHaveValue('9999-0000')
  })

  it('CLI-03: avisa si la búsqueda no encuentra clientes', async () => {
    renderClientRoute('/clientes?busqueda=xyz', {
      'GET /api/clientes?busqueda=xyz': clientPage([]),
    })

    expect(await screen.findByText('Ningún cliente coincide con la búsqueda.')).toBeInTheDocument()
  })

  it('CLI-04: filtra los clientes activos o inactivos', async () => {
    const { user, fetchSpy } = renderClientRoute('/clientes', {
      'GET /api/clientes': clientPage([client, inactiveClient]),
      'GET /api/clientes?activo=false': clientPage([inactiveClient]),
    })

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Estado' }), 'Inactivos')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(await screen.findByText('1 cliente')).toBeInTheDocument()
    expect(requestsTo(fetchSpy, '/api/clientes?activo=false')).toHaveLength(1)
    expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveValue('false')
  })

  it('CLI-05: pagina la lista y conserva la búsqueda', async () => {
    const { user, router } = renderClientRoute('/clientes?busqueda=lempira', {
      'GET /api/clientes?busqueda=lempira': clientPage([client], { total: 45 }),
      'GET /api/clientes?busqueda=lempira&pagina=2': clientPage([inactiveClient], {
        pagina: 2,
        total: 45,
      }),
    })

    const pagination = await screen.findByRole('navigation', { name: 'Paginación' })
    expect(within(pagination).getByText('Página 1 de 3')).toBeInTheDocument()
    expect(within(pagination).queryByRole('link', { name: 'Anterior' })).not.toBeInTheDocument()
    await user.click(within(pagination).getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ana Reyes' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?busqueda=lempira&pagina=2')
    expect(screen.getByRole('link', { name: 'Anterior' })).toBeInTheDocument()
  })

  it('CLI-06: «Nuevo cliente» abre el formulario', async () => {
    const { user, router } = renderClientRoute('/clientes', {
      'GET /api/clientes': clientPage([]),
    })

    await user.click(await screen.findByRole('link', { name: 'Nuevo cliente' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nuevo cliente' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/clientes/nuevo')
  })
})
