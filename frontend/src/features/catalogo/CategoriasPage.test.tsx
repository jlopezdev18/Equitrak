import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '../../routes.tsx'
import { account, mockApi, requestsTo, type MockResponse } from '../../test/api.ts'

const admin = { ...account, rol: 'admin' }

const categorias = [
  { id: 1, nombre: 'Andamios', equipos: 0 },
  { id: 2, nombre: 'Excavadoras', equipos: 3 },
]

const nombreRepetido: MockResponse = {
  status: 409,
  body: {
    error: {
      codigo: 'CATEGORIA_REPETIDA',
      mensaje: 'Revise los campos marcados.',
      campos: { nombre: 'Ya existe una categoría con este nombre.' },
    },
  },
}

/** Abre /equipos/categorias con la sesión dada y las respuestas de la API que pida la prueba. */
async function renderCategorias(
  sessionAccount: object,
  responses: Record<string, MockResponse | MockResponse[]> = {},
) {
  const fetchSpy = mockApi({
    'GET /api/auth/yo': { status: 200, body: sessionAccount },
    'GET /api/categorias': { status: 200, body: categorias },
    ...responses,
  })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: ['/equipos/categorias'] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { level: 1, name: 'Categorías' })
  return { user, router, fetchSpy }
}

/** Cuerpos JSON enviados a la URL con el método dado. */
function bodiesSent(fetchSpy: ReturnType<typeof mockApi>, method: string, url: string) {
  return requestsTo(fetchSpy, url)
    .filter((init) => init?.method === method)
    .map((init) => (init?.body ? JSON.parse(String(init.body)) : undefined))
}

function rowOf(name: string) {
  const cell = screen.getByRole('cell', { name })
  const row = cell.closest('tr')
  if (!row) throw new Error(`No hay una fila para ${name}.`)
  return within(row)
}

describe('Vista de categorías', () => {
  it('CAT-01: un empleado ve la lista con sus equipos, sin controles de edición', async () => {
    await renderCategorias(account)

    const table = screen.getByRole('table', { name: 'Categorías' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((row) => row.textContent)).toEqual(['Andamios0', 'Excavadoras3'])
    expect(screen.queryByRole('button', { name: 'Nueva categoría' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Renombrar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Eliminar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Acciones' })).not.toBeInTheDocument()
  })

  it('CAT-02: sin categorías muestra un aviso en lugar de la tabla', async () => {
    await renderCategorias(account, { 'GET /api/categorias': { status: 200, body: [] } })

    expect(screen.getByText('Aún no hay categorías.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('CAT-03: la sección Equipos enlaza a las categorías y queda marcada como actual', async () => {
    mockApi({
      'GET /api/auth/yo': { status: 200, body: account },
      'GET /api/categorias': { status: 200, body: categorias },
      'GET /api/equipos': { status: 200, body: { datos: [], pagina: 1, limite: 20, total: 0 } },
    })
    const user = userEvent.setup()
    const router = createMemoryRouter(routes, { initialEntries: ['/equipos'] })
    render(<RouterProvider router={router} />)

    await user.click(await screen.findByRole('link', { name: 'Categorías' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Categorías' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/equipos/categorias')
    expect(screen.getByRole('link', { name: 'Equipos' })).toHaveAttribute('aria-current', 'page')
  })

  it('CAT-04: el admin crea una categoría y la ve en la lista', async () => {
    const created = { id: 3, nombre: 'Grúas', equipos: 0 }
    const { user, fetchSpy } = await renderCategorias(admin, {
      'GET /api/categorias': [
        { status: 200, body: categorias },
        { status: 200, body: [...categorias, created] },
      ],
      'POST /api/categorias': { status: 201, body: created },
    })

    await user.click(screen.getByRole('button', { name: 'Nueva categoría' }))
    const form = screen.getByRole('form', { name: 'Nueva categoría' })
    await user.type(within(form).getByLabelText('Nombre'), 'Grúas')
    await user.click(within(form).getByRole('button', { name: 'Crear categoría' }))

    expect(await screen.findByRole('cell', { name: 'Grúas' })).toBeInTheDocument()
    expect(bodiesSent(fetchSpy, 'POST', '/api/categorias')).toEqual([{ nombre: 'Grúas' }])
    expect(screen.queryByRole('form', { name: 'Nueva categoría' })).not.toBeInTheDocument()
    expect(screen.getByText('Se creó la categoría «Grúas».')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nueva categoría' })).toHaveFocus()
  })

  it('CAT-05: un nombre vacío muestra el error junto al campo sin llamar a la API', async () => {
    const { user, fetchSpy } = await renderCategorias(admin)

    await user.click(screen.getByRole('button', { name: 'Nueva categoría' }))
    const form = screen.getByRole('form', { name: 'Nueva categoría' })
    await user.click(within(form).getByRole('button', { name: 'Crear categoría' }))

    const field = within(form).getByLabelText('Nombre')
    expect(field).toHaveAccessibleDescription('Por favor, ingrese el nombre de la categoría.')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(bodiesSent(fetchSpy, 'POST', '/api/categorias')).toEqual([])
  })

  it('CAT-06: un nombre repetido muestra el error de la API junto al campo y conserva lo escrito', async () => {
    const { user } = await renderCategorias(admin, { 'POST /api/categorias': nombreRepetido })

    await user.click(screen.getByRole('button', { name: 'Nueva categoría' }))
    const form = screen.getByRole('form', { name: 'Nueva categoría' })
    const field = within(form).getByLabelText('Nombre')
    await user.type(field, 'andamios')
    await user.click(within(form).getByRole('button', { name: 'Crear categoría' }))

    await waitFor(() =>
      expect(field).toHaveAccessibleDescription('Ya existe una categoría con este nombre.'),
    )
    expect(field).toHaveValue('andamios')
  })

  it('CAT-07: «Cancelar» cierra el formulario sin guardar', async () => {
    const { user } = await renderCategorias(admin)

    await user.click(screen.getByRole('button', { name: 'Nueva categoría' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('form', { name: 'Nueva categoría' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nueva categoría' })).toHaveFocus()
  })

  it('CAT-08: el admin renombra una categoría desde su fila', async () => {
    const renamed = { id: 2, nombre: 'Retroexcavadoras', equipos: 3 }
    const { user, fetchSpy } = await renderCategorias(admin, {
      'GET /api/categorias': [
        { status: 200, body: categorias },
        { status: 200, body: [categorias[0], renamed] },
      ],
      'PATCH /api/categorias/2': { status: 200, body: renamed },
    })

    await user.click(screen.getByRole('button', { name: 'Renombrar Excavadoras' }))
    const form = screen.getByRole('form', { name: 'Renombrar Excavadoras' })
    const field = within(form).getByLabelText('Nombre')
    expect(field).toHaveValue('Excavadoras')
    await user.clear(field)
    await user.type(field, 'Retroexcavadoras')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('cell', { name: 'Retroexcavadoras' })).toBeInTheDocument()
    expect(bodiesSent(fetchSpy, 'PATCH', '/api/categorias/2')).toEqual([
      { nombre: 'Retroexcavadoras' },
    ])
    expect(screen.queryByRole('cell', { name: 'Excavadoras' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Renombrar Retroexcavadoras' })).toHaveFocus()
  })

  it('CAT-09: renombrar con un nombre repetido muestra el error junto al campo', async () => {
    const { user } = await renderCategorias(admin, { 'PATCH /api/categorias/2': nombreRepetido })

    await user.click(screen.getByRole('button', { name: 'Renombrar Excavadoras' }))
    const form = screen.getByRole('form', { name: 'Renombrar Excavadoras' })
    const field = within(form).getByLabelText('Nombre')
    await user.clear(field)
    await user.type(field, 'Andamios')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    await waitFor(() =>
      expect(field).toHaveAccessibleDescription('Ya existe una categoría con este nombre.'),
    )
  })

  it('CAT-10: el admin elimina, tras confirmar, una categoría sin equipos', async () => {
    const { user, fetchSpy } = await renderCategorias(admin, {
      'GET /api/categorias': [
        { status: 200, body: categorias },
        { status: 200, body: [categorias[1]] },
      ],
      'DELETE /api/categorias/1': { status: 204 },
    })

    expect(rowOf('Excavadoras').queryByRole('button', { name: /^Eliminar/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Eliminar Andamios' }))
    expect(requestsTo(fetchSpy, '/api/categorias/1')).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Confirmar eliminar Andamios' }))

    await waitFor(() =>
      expect(screen.queryByRole('cell', { name: 'Andamios' })).not.toBeInTheDocument(),
    )
    expect(requestsTo(fetchSpy, '/api/categorias/1')).toEqual([
      expect.objectContaining({ method: 'DELETE' }),
    ])
  })

  it('CAT-11: si la API no permite eliminar, el aviso aparece en la fila', async () => {
    const { user } = await renderCategorias(admin, {
      'DELETE /api/categorias/1': {
        status: 409,
        body: {
          error: {
            codigo: 'CATEGORIA_CON_EQUIPOS',
            mensaje: 'No se puede eliminar una categoría que tiene equipos.',
          },
        },
      },
    })

    await user.click(screen.getByRole('button', { name: 'Eliminar Andamios' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar eliminar Andamios' }))

    expect(
      await rowOf('Andamios').findByText('No se puede eliminar una categoría que tiene equipos.'),
    ).toBeInTheDocument()
  })

  it('CAT-12: la tabla está en una región con nombre a la que se llega con el teclado', async () => {
    const { user } = await renderCategorias(account)
    const region = screen.getByRole('region', { name: 'Lista de categorías' })

    // En pantallas estrechas la tabla se desplaza dentro de la región: con el foco en
    // ella, las flechas la desplazan sin ratón.
    for (let step = 0; step < 20 && document.activeElement !== region; step++) await user.tab()

    expect(region).toHaveFocus()
    expect(within(region).getByRole('table', { name: 'Categorías' })).toBeInTheDocument()
  })
})
