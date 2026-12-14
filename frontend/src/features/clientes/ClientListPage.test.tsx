import { screen, waitFor, within } from '@testing-library/react'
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
  it('CLI-01: muestra cada cliente con su documento, tipo, teléfono y estado', async () => {
    renderClientRoute('/clientes', { 'GET /api/clientes': clientPage([client, inactiveClient]) })

    const table = await screen.findByRole('table', { name: 'Clientes' })
    const [header, first, second] = within(table).getAllByRole('row')
    expect(
      within(header)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Cliente', 'Tipo', 'Teléfono', 'Estado'])
    expect(within(first).getByRole('rowheader')).toHaveAccessibleName(
      'Constructora Lempira 0801-1990-12345',
    )
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Empresa', '+504 9999-0000', 'Activo'])
    expect(within(second).getByRole('rowheader')).toHaveAccessibleName('Ana Reyes 0501-1985-00001')
    expect(
      within(second)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Persona', '+15551234567', 'Inactivo'])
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

  it('CLI-02: avisa si no hay clientes registrados y ofrece registrar el primero', async () => {
    renderClientRoute('/clientes', { 'GET /api/clientes': clientPage([]) })

    expect(await screen.findByText('Aún no hay clientes registrados.')).toHaveAttribute(
      'role',
      'status',
    )
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText('Sin clientes todavía')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Registrar el primer cliente' })).toHaveAttribute(
      'href',
      '/clientes/nuevo',
    )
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

  it('CLI-03: avisa si la búsqueda no encuentra clientes y ofrece ver todos', async () => {
    renderClientRoute('/clientes?busqueda=xyz', {
      'GET /api/clientes?busqueda=xyz': clientPage([]),
    })

    expect(await screen.findByText('Ningún cliente coincide con la búsqueda.')).toBeInTheDocument()
    expect(screen.getByText('Sin resultados')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todos los clientes' })).toHaveAttribute(
      'href',
      '/clientes',
    )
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
    expect(within(pagination).getByText(/^Mostrando/)).toHaveTextContent('Mostrando 1–20 de 45')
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

  it('CLI-14: muestra la búsqueda y el estado como chips; quitar uno lo quita de la URL', async () => {
    const { user, router } = renderClientRoute('/clientes?busqueda=lempira&activo=false', {
      'GET /api/clientes?busqueda=lempira&activo=false': clientPage([]),
      'GET /api/clientes?busqueda=lempira': clientPage([client]),
    })

    const chips = await screen.findByRole('list', { name: 'Filtros activos:' })
    expect(
      within(chips)
        .getAllByRole('link')
        .map((chip) => chip.textContent),
    ).toEqual(['Búsqueda: lempira', 'Estado: Inactivos'])
    await user.click(screen.getByRole('link', { name: 'Quitar filtro Estado: Inactivos' }))

    expect(await screen.findByText('1 cliente')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?busqueda=lempira')
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveValue(''))
  })

  it('CLI-15: «Limpiar filtros» vuelve a la lista sin filtros', async () => {
    const { user, router } = renderClientRoute('/clientes?busqueda=lempira&activo=true', {
      'GET /api/clientes?busqueda=lempira&activo=true': clientPage([client]),
      'GET /api/clientes': clientPage([client, inactiveClient]),
    })

    await user.click(await screen.findByRole('link', { name: 'Limpiar filtros' }))

    expect(await screen.findByText('2 clientes')).toBeInTheDocument()
    expect(router.state.location.search).toBe('')
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveValue(''))
  })
})
