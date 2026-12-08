import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../../test/api.ts'
import { compactadora, equipo, paginaDeEquipos, renderEquiposRoute } from './testing.tsx'

describe('Lista de equipos', () => {
  it('EQU-01: muestra cada equipo con su categoría, serie, tarifa en lempiras y estado', async () => {
    renderEquiposRoute('/equipos', {
      'GET /api/equipos': paginaDeEquipos([equipo, compactadora]),
    })

    const table = await screen.findByRole('table', { name: 'Equipos' })
    const [header, first, second] = within(table).getAllByRole('row')
    expect(
      within(header)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Código', 'Nombre', 'Categoría', 'Número de serie', 'Tarifa diaria', 'Estado'])
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'EXC-001',
      'Excavadora CAT 320',
      'Excavadoras',
      'CAT0320D2001',
      'L 4,500.00',
      'Disponible',
    ])
    expect(
      within(second)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'COM-001',
      'Rodo compactador BW 120',
      'Compactadoras',
      'BW120-77',
      'L 1,800.50',
      'En mantenimiento',
    ])
    expect(screen.getByRole('heading', { level: 1, name: 'Equipos' })).toBeInTheDocument()
    expect(screen.getByText('2 equipos')).toBeInTheDocument()
  })

  it('EQU-01: el nombre lleva al detalle del equipo', async () => {
    const { user, router } = renderEquiposRoute('/equipos', {
      'GET /api/equipos': paginaDeEquipos([equipo]),
      'GET /api/equipos/5': { status: 200, body: equipo },
    })

    await user.click(await screen.findByRole('link', { name: 'Excavadora CAT 320' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Excavadora CAT 320' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/equipos/5')
  })

  it('EQU-02: avisa si no hay equipos registrados', async () => {
    renderEquiposRoute('/equipos', { 'GET /api/equipos': paginaDeEquipos([]) })

    expect(await screen.findByText('Aún no hay equipos registrados.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('EQU-03: busca por código, serie o nombre', async () => {
    const { user, router, fetchSpy } = renderEquiposRoute('/equipos', {
      'GET /api/equipos': paginaDeEquipos([equipo, compactadora]),
      'GET /api/equipos?busqueda=EXC': paginaDeEquipos([equipo]),
    })

    await user.type(
      await screen.findByRole('searchbox', { name: 'Buscar por código, serie o nombre' }),
      ' EXC ',
    )
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(await screen.findByText('1 equipo')).toBeInTheDocument()
    expect(requestsTo(fetchSpy, '/api/equipos?busqueda=EXC')).toHaveLength(1)
    expect(router.state.location.search).toBe('?busqueda=EXC')
    expect(screen.getByRole('searchbox')).toHaveValue('EXC')
  })

  it('EQU-03: avisa si ningún equipo coincide', async () => {
    renderEquiposRoute('/equipos?busqueda=xyz', {
      'GET /api/equipos?busqueda=xyz': paginaDeEquipos([]),
    })

    expect(await screen.findByText('Ningún equipo coincide con la búsqueda.')).toBeInTheDocument()
  })

  it('EQU-04: filtra por categoría y estado', async () => {
    const { user, router, fetchSpy } = renderEquiposRoute('/equipos', {
      'GET /api/equipos': paginaDeEquipos([equipo, compactadora]),
      'GET /api/equipos?categoria=1&estado=en_mantenimiento': paginaDeEquipos([compactadora]),
    })

    const categoria = await screen.findByRole('combobox', { name: 'Categoría' })
    expect(
      within(categoria)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Todas', 'Compactadoras', 'Excavadoras'])
    expect(
      within(screen.getByRole('combobox', { name: 'Estado' }))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Todos',
      'Disponible',
      'Reservado',
      'Alquilado',
      'En mantenimiento',
      'Fuera de servicio',
    ])
    await user.selectOptions(categoria, 'Compactadoras')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Estado' }), 'En mantenimiento')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(await screen.findByText('1 equipo')).toBeInTheDocument()
    expect(requestsTo(fetchSpy, '/api/equipos?categoria=1&estado=en_mantenimiento')).toHaveLength(1)
    expect(router.state.location.search).toBe('?categoria=1&estado=en_mantenimiento')
    expect(screen.getByRole('combobox', { name: 'Categoría' })).toHaveValue('1')
    expect(screen.getByRole('combobox', { name: 'Estado' })).toHaveValue('en_mantenimiento')
  })

  it('DIS-01: un equipo disponible con una reserva futura se muestra «Reservado»', async () => {
    renderEquiposRoute('/equipos', {
      'GET /api/equipos': paginaDeEquipos([{ ...equipo, estadoMostrado: 'reservado' }]),
    })

    const table = await screen.findByRole('table', { name: 'Equipos' })
    const [, fila] = within(table).getAllByRole('row')
    expect(within(fila).getAllByRole('cell').at(-1)).toHaveTextContent('Reservado')
  })

  it('DIS-02: filtra los equipos reservados', async () => {
    const { user, fetchSpy } = renderEquiposRoute('/equipos', {
      'GET /api/equipos': paginaDeEquipos([equipo, compactadora]),
      'GET /api/equipos?estado=reservado': paginaDeEquipos([
        { ...equipo, estadoMostrado: 'reservado' },
      ]),
    })

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Estado' }), 'Reservado')
    await user.click(screen.getByRole('button', { name: 'Buscar' }))

    expect(await screen.findByText('1 equipo')).toBeInTheDocument()
    expect(requestsTo(fetchSpy, '/api/equipos?estado=reservado')).toHaveLength(1)
  })

  it('EQU-05: pagina la lista y conserva los filtros', async () => {
    const { user, router } = renderEquiposRoute('/equipos?estado=disponible', {
      'GET /api/equipos?estado=disponible': paginaDeEquipos([equipo], { total: 45 }),
      'GET /api/equipos?estado=disponible&pagina=2': paginaDeEquipos([compactadora], {
        pagina: 2,
        total: 45,
      }),
    })

    const pagination = await screen.findByRole('navigation', { name: 'Paginación' })
    expect(within(pagination).getByText('Página 1 de 3')).toBeInTheDocument()
    expect(within(pagination).queryByRole('link', { name: 'Anterior' })).not.toBeInTheDocument()
    await user.click(within(pagination).getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Rodo compactador BW 120' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?estado=disponible&pagina=2')
    expect(screen.getByRole('link', { name: 'Anterior' })).toBeInTheDocument()
  })

  it('EQU-06: «Nuevo equipo» abre el formulario y «Categorías» lleva a las categorías', async () => {
    const { user, router } = renderEquiposRoute('/equipos', {
      'GET /api/equipos': paginaDeEquipos([]),
    })

    expect(await screen.findByRole('link', { name: 'Categorías' })).toHaveAttribute(
      'href',
      '/equipos/categorias',
    )
    await user.click(screen.getByRole('link', { name: 'Nuevo equipo' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nuevo equipo' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/equipos/nuevo')
  })
})
