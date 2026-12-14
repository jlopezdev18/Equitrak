import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '../../routes.tsx'
import { account, mockApi, requestsTo, type MockResponse } from '../../test/api.ts'
import { esperarAviso } from '../../test/avisos.ts'

const admin = { ...account, rol: 'admin' }

const carla = {
  id: 2,
  nombreCompleto: 'Carla Mejía',
  correo: 'carla@gmail.com',
  telefono: '9999-1111',
  rol: 'empleado',
  estadoCuenta: 'pendiente',
  activo: true,
}

const beto = {
  id: 3,
  nombreCompleto: 'Beto Rivera',
  correo: 'beto@gmail.com',
  telefono: '9999-2222',
  rol: 'empleado',
  estadoCuenta: 'aprobada',
  activo: true,
}

const yo = { ...admin, activo: true }

function page(datos: object[], extra: object = {}): MockResponse {
  return { status: 200, body: { datos, pagina: 1, limite: 20, total: datos.length, ...extra } }
}

/** Abre la ruta dada con la sesión del admin y las respuestas de la API que pida la prueba. */
async function renderPersonal(
  path = '/personal',
  responses: Record<string, MockResponse | MockResponse[]> = {},
) {
  const fetchSpy = mockApi({
    'GET /api/auth/yo': { status: 200, body: admin },
    'GET /api/personal': page([yo, beto, carla]),
    ...responses,
  })
  const user = userEvent.setup()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { level: 1, name: 'Personal' })
  return { user, router, fetchSpy }
}

/** Cuerpos JSON enviados a la URL con el método dado. */
function bodiesSent(fetchSpy: ReturnType<typeof mockApi>, method: string, url: string) {
  return requestsTo(fetchSpy, url)
    .filter((init) => init?.method === method)
    .map((init) => (init?.body ? JSON.parse(String(init.body)) : undefined))
}

/**
 * Nombre accesible de la cabecera de la fila de un miembro: empieza por su nombre,
 * seguido de «Su cuenta» si es la propia y de su correo o «Sin correo».
 */
function memberNamed(name: string) {
  return (accessibleName: string) => accessibleName.startsWith(`${name} `)
}

function rowOf(name: string) {
  const header = screen.getByRole('rowheader', { name: memberNamed(name) })
  const row = header.closest('tr')
  if (!row) throw new Error(`No hay una fila para ${name}.`)
  return within(row)
}

function pendingBlock() {
  return screen.getByRole('region', { name: /esperan? su aprobación$/ })
}

describe('Vista «Personal»', () => {
  it('PER-01: el admin ve al personal con su rol y el estado de su cuenta', async () => {
    await renderPersonal()

    expect(screen.getByRole('link', { name: 'Personal' })).toHaveAttribute('aria-current', 'page')
    const table = screen.getByRole('table', { name: 'Personal' })
    const headers = within(table).getAllByRole('columnheader')
    expect(headers.map((header) => header.textContent)).toEqual([
      'Miembro',
      'Teléfono',
      'Rol',
      'Estado',
      'Acciones',
    ])
    expect(rowOf('Carla Mejía').getByText('carla@gmail.com')).toBeInTheDocument()
    expect(rowOf('Carla Mejía').getByText('Pendiente')).toBeInTheDocument()
    expect(rowOf('Beto Rivera').getByText('Empleado')).toBeInTheDocument()
    expect(rowOf('Beto Rivera').getByText('Activa')).toBeInTheDocument()
    expect(rowOf('Ana López').getByText('Admin')).toBeInTheDocument()
    expect(screen.getByText('3 miembros del personal')).toBeInTheDocument()
  })

  it('PER-02: la pestaña «Pendientes» pide solo las pendientes y queda marcada', async () => {
    const { user, router, fetchSpy } = await renderPersonal('/personal', {
      'GET /api/personal?estado=pendiente': page([carla]),
    })

    await user.click(screen.getByRole('link', { name: 'Pendientes' }))

    expect(await screen.findByText('1 cuenta pendiente')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?estado=pendiente')
    expect(requestsTo(fetchSpy, '/api/personal?estado=pendiente')).toHaveLength(1)
    const filter = screen.getByRole('navigation', { name: 'Filtrar personal' })
    expect(within(filter).getByRole('link', { name: 'Pendientes' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(filter).getByRole('link', { name: 'Todos' })).not.toHaveAttribute('aria-current')
    expect(
      screen.queryByRole('rowheader', { name: memberNamed('Beto Rivera') }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('rowheader', { name: memberNamed('Carla Mejía') })).toBeInTheDocument()
  })

  it('PER-03: sin cuentas pendientes muestra un aviso en lugar de la tabla', async () => {
    await renderPersonal('/personal?estado=pendiente', {
      'GET /api/personal?estado=pendiente': page([]),
    })

    expect(screen.getByText('No hay cuentas pendientes.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todo el personal' })).toHaveAttribute(
      'href',
      '/personal',
    )
  })

  it('PER-04: pagina la lista y conserva el filtro', async () => {
    const { user, fetchSpy } = await renderPersonal('/personal?estado=pendiente', {
      'GET /api/personal?estado=pendiente': page([carla], { total: 45 }),
      'GET /api/personal?estado=pendiente&pagina=2': page([carla], { total: 45, pagina: 2 }),
    })
    const pagination = screen.getByRole('navigation', { name: 'Paginación' })
    expect(within(pagination).getByText(/^Mostrando/)).toHaveTextContent('Mostrando 1–20 de 45')
    expect(within(pagination).getByText('Página 1 de 3')).toBeInTheDocument()
    expect(within(pagination).queryByRole('link', { name: 'Anterior' })).not.toBeInTheDocument()

    await user.click(within(pagination).getByRole('link', { name: 'Siguiente' }))

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()
    expect(requestsTo(fetchSpy, '/api/personal?estado=pendiente&pagina=2')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Anterior' })).toBeInTheDocument()
  })

  it('PER-05: aprobar una cuenta la envía a la API, avisa y vuelve a cargar la lista', async () => {
    const { user, fetchSpy } = await renderPersonal('/personal', {
      'POST /api/personal/2/aprobacion': {
        status: 200,
        body: { ...carla, estadoCuenta: 'aprobada' },
      },
    })

    await user.click(rowOf('Carla Mejía').getByRole('button', { name: 'Aprobar a Carla Mejía' }))

    expect(
      await screen.findByText('Se aprobó la cuenta de Carla Mejía. Ya puede iniciar sesión.'),
    ).toHaveAttribute('role', 'status')
    expect(bodiesSent(fetchSpy, 'POST', '/api/personal/2/aprobacion')).toEqual([
      { decision: 'aprobar' },
    ])
    expect(requestsTo(fetchSpy, '/api/personal')).toHaveLength(2)
  })

  it('PER-06: rechazar una cuenta la deja inactiva; una rechazada solo se puede aprobar', async () => {
    const rechazada = { ...carla, activo: false }
    const { user, fetchSpy } = await renderPersonal('/personal', {
      'GET /api/personal': [page([yo, beto, carla]), page([yo, beto, rechazada])],
      'POST /api/personal/2/aprobacion': { status: 200, body: rechazada },
    })

    await user.click(rowOf('Carla Mejía').getByRole('button', { name: 'Rechazar a Carla Mejía' }))

    expect(await screen.findByText('Se rechazó la cuenta de Carla Mejía.')).toBeInTheDocument()
    expect(bodiesSent(fetchSpy, 'POST', '/api/personal/2/aprobacion')).toEqual([
      { decision: 'rechazar' },
    ])
    const row = rowOf('Carla Mejía')
    expect(row.getByText('Rechazada')).toBeInTheDocument()
    expect(row.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Aprobar a Carla Mejía',
    ])
  })

  it('PER-07: no ofrece cambiar el rol: admins y empleados son cuentas distintas', async () => {
    const otroAdmin = { ...beto, id: 5, nombreCompleto: 'Diana Paz', rol: 'admin' }
    await renderPersonal('/personal', { 'GET /api/personal': page([yo, beto, otroAdmin]) })

    expect(
      screen.queryByRole('button', { name: /^Hacer (admin|empleado)/ }),
    ).not.toBeInTheDocument()
    expect(
      rowOf('Beto Rivera').getByRole('button', { name: 'Desactivar a Beto Rivera' }),
    ).toBeVisible()
    expect(rowOf('Diana Paz').getByRole('button', { name: 'Desactivar a Diana Paz' })).toBeVisible()
  })

  it('PER-08: desactivar y reactivar a un miembro', async () => {
    const inactivo = { ...beto, activo: false }
    const { user, fetchSpy } = await renderPersonal('/personal', {
      'GET /api/personal': [page([yo, beto]), page([yo, inactivo]), page([yo, beto])],
      'PATCH /api/personal/3': [
        { status: 200, body: inactivo },
        { status: 200, body: beto },
      ],
    })

    await user.click(rowOf('Beto Rivera').getByRole('button', { name: 'Desactivar a Beto Rivera' }))
    expect(
      await screen.findByText('Se desactivó a Beto Rivera y se cerraron sus sesiones.'),
    ).toBeInTheDocument()
    expect(rowOf('Beto Rivera').getByText('Inactiva')).toBeInTheDocument()

    await user.click(rowOf('Beto Rivera').getByRole('button', { name: 'Reactivar a Beto Rivera' }))
    expect(await screen.findByText('Se reactivó a Beto Rivera.')).toBeInTheDocument()
    expect(bodiesSent(fetchSpy, 'PATCH', '/api/personal/3')).toEqual([
      { activo: false },
      { activo: true },
    ])
  })

  it('PER-09: la fila de la propia cuenta no permite desactivarse', async () => {
    await renderPersonal()

    const row = rowOf('Ana López')
    expect(row.queryByRole('button')).not.toBeInTheDocument()
    expect(row.getByText('Su cuenta')).toBeInTheDocument()
  })

  it.each<[string, MockResponse, string]>([
    [
      'un error de la API',
      {
        status: 409,
        body: { error: { codigo: 'CUENTA_NO_PENDIENTE', mensaje: 'La cuenta ya está aprobada.' } },
      },
      'La cuenta ya está aprobada.',
    ],
    [
      'sin conexión',
      'offline',
      'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.',
    ],
  ])('PER-10: con %s avisa del error y conserva la lista', async (_caso, response, message) => {
    const { user } = await renderPersonal('/personal', {
      'POST /api/personal/2/aprobacion': response,
    })

    await user.click(rowOf('Carla Mejía').getByRole('button', { name: 'Aprobar a Carla Mejía' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(rowOf('Carla Mejía').getByText('Pendiente')).toBeInTheDocument()
  })

  it('PER-11: si la fila desaparece tras la acción, el foco pasa al aviso', async () => {
    const { user } = await renderPersonal('/personal?estado=pendiente', {
      'GET /api/personal?estado=pendiente': [page([carla]), page([])],
      'POST /api/personal/2/aprobacion': {
        status: 200,
        body: { ...carla, estadoCuenta: 'aprobada' },
      },
    })

    await user.click(screen.getByRole('button', { name: 'Aprobar a Carla Mejía' }))

    const notice = await screen.findByText(
      'Se aprobó la cuenta de Carla Mejía. Ya puede iniciar sesión.',
    )
    expect(await screen.findByText('No hay cuentas pendientes.')).toBeInTheDocument()
    expect(notice).toHaveFocus()
  })

  it('PER-12: si la lista no se puede cargar, lo avisa dentro del layout', async () => {
    mockApi({
      'GET /api/auth/yo': { status: 200, body: admin },
      'GET /api/personal': { status: 500 },
    })
    const router = createMemoryRouter(routes, { initialEntries: ['/personal'] })
    render(<RouterProvider router={router} />)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'No se pudo cargar el personal' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
  })

  it('PER-13: un empleado ve «Acceso denegado» aunque la API le responda 403', async () => {
    mockApi({
      'GET /api/auth/yo': { status: 200, body: account },
      'GET /api/personal': {
        status: 403,
        body: {
          error: {
            codigo: 'ACCESO_DENEGADO',
            mensaje: 'No tiene permiso para realizar esta acción.',
          },
        },
      },
    })
    const router = createMemoryRouter(routes, { initialEntries: ['/personal'] })
    render(<RouterProvider router={router} />)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Acceso denegado' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  describe('contraseña temporal', () => {
    const generada = { miembro: beto, contrasenaTemporal: 'Kp7mXq3rTz9w' }

    it('PER-14: pide confirmación y «Cancelar» no envía nada', async () => {
      const { user, fetchSpy } = await renderPersonal()

      await user.click(
        rowOf('Beto Rivera').getByRole('button', { name: 'Contraseña temporal para Beto Rivera' }),
      )
      expect(
        rowOf('Beto Rivera').getByText(
          '¿Generar una contraseña temporal? Se cerrarán sus sesiones.',
        ),
      ).toBeInTheDocument()
      const generate = rowOf('Beto Rivera').getByRole('button', {
        name: 'Generar contraseña temporal para Beto Rivera',
      })
      expect(generate).toHaveFocus()

      await user.click(
        rowOf('Beto Rivera').getByRole('button', {
          name: 'Cancelar contraseña temporal para Beto Rivera',
        }),
      )

      expect(
        rowOf('Beto Rivera').getByRole('button', { name: 'Contraseña temporal para Beto Rivera' }),
      ).toHaveFocus()
      expect(requestsTo(fetchSpy, '/api/personal/3/contrasena-temporal')).toEqual([])
    })

    it('PER-15: genera la contraseña en la API y la muestra una sola vez', async () => {
      const { user, fetchSpy } = await renderPersonal('/personal', {
        'POST /api/personal/3/contrasena-temporal': { status: 200, body: generada },
      })

      await user.click(
        rowOf('Beto Rivera').getByRole('button', { name: 'Contraseña temporal para Beto Rivera' }),
      )
      await user.click(
        screen.getByRole('button', { name: 'Generar contraseña temporal para Beto Rivera' }),
      )

      expect(
        await screen.findByText(
          'Se generó una contraseña temporal para Beto Rivera y se cerraron sus sesiones.',
        ),
      ).toHaveAttribute('role', 'status')
      const panel = screen.getByRole('region', { name: 'Contraseña temporal de Beto Rivera' })
      expect(within(panel).getByText('Kp7mXq3rTz9w')).toBeInTheDocument()
      expect(within(panel).getByText(/No se volverá a mostrar/)).toBeInTheDocument()
      expect(within(panel).getByRole('button', { name: 'Copiar contraseña' })).toHaveFocus()
      expect(requestsTo(fetchSpy, '/api/personal/3/contrasena-temporal')).toEqual([
        { method: 'POST' },
      ])

      await user.click(within(panel).getByRole('button', { name: 'Ocultar' }))

      expect(
        screen.queryByRole('region', { name: 'Contraseña temporal de Beto Rivera' }),
      ).not.toBeInTheDocument()
      expect(screen.queryByText('Kp7mXq3rTz9w')).not.toBeInTheDocument()
      expect(
        screen.getByText(
          'Se generó una contraseña temporal para Beto Rivera y se cerraron sus sesiones.',
        ),
      ).toHaveFocus()
    })

    it('PER-16: «Copiar contraseña» la copia al portapapeles y lo anuncia', async () => {
      const { user } = await renderPersonal('/personal', {
        'POST /api/personal/3/contrasena-temporal': { status: 200, body: generada },
      })
      await user.click(screen.getByRole('button', { name: 'Contraseña temporal para Beto Rivera' }))
      await user.click(
        screen.getByRole('button', { name: 'Generar contraseña temporal para Beto Rivera' }),
      )
      const panel = await screen.findByRole('region', {
        name: 'Contraseña temporal de Beto Rivera',
      })

      await user.click(within(panel).getByRole('button', { name: 'Copiar contraseña' }))

      await waitFor(() =>
        expect(within(panel).getByRole('status')).toHaveTextContent('Contraseña copiada.'),
      )
      await expect(navigator.clipboard.readText()).resolves.toBe('Kp7mXq3rTz9w')
    })

    it('PER-17: solo se ofrece a las cuentas aprobadas y activas', async () => {
      const inactivo = { ...beto, id: 4, nombreCompleto: 'Dora Paz', activo: false }
      await renderPersonal('/personal', {
        'GET /api/personal': page([yo, beto, carla, inactivo]),
      })

      expect(
        rowOf('Beto Rivera').getByRole('button', { name: 'Contraseña temporal para Beto Rivera' }),
      ).toBeInTheDocument()
      for (const name of ['Carla Mejía', 'Dora Paz']) {
        expect(
          rowOf(name).queryByRole('button', { name: /Contraseña temporal/ }),
        ).not.toBeInTheDocument()
      }
    })

    it('PER-18: si la API la rechaza, avisa del error y no muestra ninguna contraseña', async () => {
      const { user } = await renderPersonal('/personal', {
        'POST /api/personal/3/contrasena-temporal': {
          status: 409,
          body: {
            error: {
              codigo: 'CUENTA_INACTIVA',
              mensaje: 'Reactive la cuenta antes de generar una contraseña temporal.',
            },
          },
        },
      })

      await user.click(screen.getByRole('button', { name: 'Contraseña temporal para Beto Rivera' }))
      await user.click(
        screen.getByRole('button', { name: 'Generar contraseña temporal para Beto Rivera' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Reactive la cuenta antes de generar una contraseña temporal.',
      )
      expect(
        screen.queryByRole('region', { name: /Contraseña temporal de/ }),
      ).not.toBeInTheDocument()
    })
  })
})

describe('Cuentas pendientes y tabla del personal', () => {
  const rechazada = {
    ...beto,
    id: 6,
    nombreCompleto: 'Rosa Díaz',
    estadoCuenta: 'pendiente',
    activo: false,
  }

  it('PER-25: un bloque destaca arriba las cuentas pendientes con Aprobar y Rechazar', async () => {
    const roberto = { ...carla, id: 7, nombreCompleto: 'Roberto Flores', correo: null }
    await renderPersonal('/personal', {
      'GET /api/personal': page([yo, beto, carla, roberto, rechazada]),
    })

    const block = within(screen.getByRole('region', { name: '2 cuentas esperan su aprobación' }))
    expect(block.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Carla Mejía'),
      expect.stringContaining('Roberto Flores'),
    ])
    expect(block.getByText('carla@gmail.com')).toBeInTheDocument()
    expect(block.getByText('Sin correo')).toBeInTheDocument()
    expect(block.getByRole('button', { name: 'Aprobar a Carla Mejía' })).toBeVisible()
    expect(block.getByRole('button', { name: 'Rechazar a Carla Mejía' })).toBeVisible()
    expect(block.getByRole('button', { name: 'Aprobar a Roberto Flores' })).toBeVisible()
    expect(block.queryByText('Rosa Díaz')).not.toBeInTheDocument()
    expect(block.queryByText('Beto Rivera')).not.toBeInTheDocument()
  })

  it('PER-26: con una sola cuenta pendiente, el título lo dice en singular', async () => {
    await renderPersonal()

    expect(pendingBlock()).toHaveAccessibleName('1 cuenta espera su aprobación')
  })

  it.each([
    ['sin cuentas pendientes', '/personal', page([yo, beto, rechazada])],
    [
      'en la pestaña «Pendientes», que ya solo las lista',
      '/personal?estado=pendiente',
      page([carla]),
    ],
  ])('PER-27: el bloque de pendientes no aparece %s', async (_caso, path, response) => {
    await renderPersonal(path, {
      'GET /api/personal': response,
      'GET /api/personal?estado=pendiente': response,
    })

    expect(screen.getByRole('table', { name: 'Personal' })).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: /esperan? su aprobación$/ }),
    ).not.toBeInTheDocument()
  })

  it('PER-28: aprobar desde el bloque avisa, lo quita al recargar y pasa el foco al aviso', async () => {
    const aprobada = { ...carla, estadoCuenta: 'aprobada' }
    const { user, fetchSpy } = await renderPersonal('/personal', {
      'GET /api/personal': [page([yo, beto, carla]), page([yo, beto, aprobada])],
      'POST /api/personal/2/aprobacion': { status: 200, body: aprobada },
    })

    await user.click(within(pendingBlock()).getByRole('button', { name: 'Aprobar a Carla Mejía' }))

    const notice = await screen.findByText(
      'Se aprobó la cuenta de Carla Mejía. Ya puede iniciar sesión.',
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('region', { name: /esperan? su aprobación$/ }),
      ).not.toBeInTheDocument(),
    )
    expect(bodiesSent(fetchSpy, 'POST', '/api/personal/2/aprobacion')).toEqual([
      { decision: 'aprobar' },
    ])
    expect(rowOf('Carla Mejía').getByText('Activa')).toBeInTheDocument()
    expect(notice).toHaveFocus()
  })

  it('PER-29: con más de una página, el bloque enlaza a todas las cuentas pendientes', async () => {
    await renderPersonal('/personal', {
      'GET /api/personal': page([yo, beto, carla], { total: 45 }),
    })

    expect(
      within(pendingBlock()).getByRole('link', { name: 'Ver todas las cuentas pendientes' }),
    ).toHaveAttribute('href', '/personal?estado=pendiente')
  })

  it('PER-30: sin más páginas, el bloque no ofrece ver todas las pendientes', async () => {
    await renderPersonal()

    expect(
      within(pendingBlock()).queryByRole('link', { name: 'Ver todas las cuentas pendientes' }),
    ).not.toBeInTheDocument()
  })

  it('PER-31: cada fila lleva el correo bajo el nombre y la propia, «Su cuenta» sin acciones', async () => {
    const luis = { ...beto, id: 4, nombreCompleto: 'Luis Paz', correo: null }
    await renderPersonal('/personal', { 'GET /api/personal': page([yo, beto, luis]) })

    expect(
      screen.getByRole('rowheader', { name: memberNamed('Beto Rivera') }),
    ).toHaveAccessibleName('Beto Rivera beto@gmail.com')
    expect(screen.getByRole('rowheader', { name: memberNamed('Luis Paz') })).toHaveAccessibleName(
      'Luis Paz Sin correo',
    )
    expect(screen.getByRole('rowheader', { name: memberNamed('Ana López') })).toHaveAccessibleName(
      'Ana López Su cuenta ana@gmail.com',
    )
    expect(rowOf('Ana López').getByText('Sin acciones')).toBeInTheDocument()
  })

  it('PER-32: las acciones de cada fila están a la vista, con la principal al final', async () => {
    const inactivo = { ...beto, id: 4, nombreCompleto: 'Dora Paz', activo: false }
    await renderPersonal('/personal', {
      'GET /api/personal': page([yo, beto, carla, inactivo, rechazada]),
    })

    const buttonsOf = (name: string) =>
      rowOf(name)
        .getAllByRole('button')
        .map((button) => {
          expect(button).toBeVisible()
          return button.textContent
        })
    expect(buttonsOf('Beto Rivera')).toEqual([
      'Contraseña temporal para Beto Rivera',
      'Desactivar a Beto Rivera',
    ])
    expect(buttonsOf('Carla Mejía')).toEqual(['Rechazar a Carla Mejía', 'Aprobar a Carla Mejía'])
    expect(buttonsOf('Dora Paz')).toEqual(['Reactivar a Dora Paz'])
    expect(buttonsOf('Rosa Díaz')).toEqual(['Aprobar a Rosa Díaz'])
  })
})

describe('Crear empleado', () => {
  const luis = {
    id: 4,
    nombreCompleto: 'Luis Mejía',
    correo: null,
    telefono: '9999-3333',
    rol: 'empleado',
    estadoCuenta: 'aprobada',
    activo: true,
  }

  async function openForm(responses: Record<string, MockResponse | MockResponse[]> = {}) {
    const app = await renderPersonal('/personal', responses)
    await app.user.click(screen.getByRole('button', { name: 'Crear empleado' }))
    return { ...app, form: within(screen.getByRole('form', { name: 'Crear empleado' })) }
  }

  async function fillForm(
    user: ReturnType<typeof userEvent.setup>,
    form: ReturnType<typeof within>,
    { email = '' } = {},
  ) {
    await user.type(form.getByLabelText('Nombre y apellido'), 'Luis Mejía')
    await user.type(form.getByLabelText('Teléfono'), '9999-3333')
    if (email) await user.type(form.getByLabelText('Correo electrónico (opcional)'), email)
    await user.type(form.getByLabelText('Contraseña', { exact: true }), 'clave123')
    await user.type(form.getByLabelText('Confirmar contraseña'), 'clave123')
  }

  it('PER-19: abre el formulario con sus campos y el foco en el nombre; Cancelar lo cierra', async () => {
    const { user, form } = await openForm()

    expect(form.getByLabelText('Nombre y apellido')).toHaveFocus()
    expect(
      [...screen.getByRole('form', { name: 'Crear empleado' }).querySelectorAll('input')].map(
        (input) => input.labels?.[0]?.textContent,
      ),
    ).toEqual([
      'Nombre y apellido',
      'Teléfono',
      'Correo electrónico (opcional)',
      'Contraseña',
      'Confirmar contraseña',
    ])
    expect(form.getByLabelText('Contraseña', { exact: true })).toHaveAttribute('type', 'password')

    await user.click(form.getByRole('button', { name: 'Cancelar' }))

    expect(screen.queryByRole('form', { name: 'Crear empleado' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear empleado' })).toHaveFocus()
  })

  it('PER-20: crea un empleado sin correo, avisa y vuelve a cargar la lista', async () => {
    const { user, form, fetchSpy } = await openForm({
      'POST /api/personal': { status: 201, body: luis },
      'GET /api/personal': [page([yo, beto, carla]), page([yo, beto, carla, luis])],
    })

    await fillForm(user, form)
    await user.click(form.getByRole('button', { name: 'Crear empleado' }))

    await esperarAviso('Se creó la cuenta de Luis Mejía. Ya puede iniciar sesión con su teléfono.')
    expect(bodiesSent(fetchSpy, 'POST', '/api/personal')).toEqual([
      {
        name: 'Luis Mejía',
        phone: '9999-3333',
        email: '',
        password: 'clave123',
        passwordConfirm: 'clave123',
      },
    ])
    // El aviso llega con la action; el formulario se cierra al volver a cargar la lista.
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Crear empleado' })).not.toBeInTheDocument(),
    )
    expect(
      await screen.findByRole('rowheader', { name: memberNamed('Luis Mejía') }),
    ).toBeInTheDocument()
  })

  it('PER-21: valida los campos sin enviar nada y enfoca el primero con error', async () => {
    const { user, form, fetchSpy } = await openForm()

    await user.type(form.getByLabelText('Correo electrónico (opcional)'), 'luis@')
    await user.click(form.getByRole('button', { name: 'Crear empleado' }))

    const name = form.getByLabelText('Nombre y apellido')
    expect(name).toHaveFocus()
    expect(name).toHaveAccessibleDescription('Por favor, ingrese el nombre y apellido.')
    expect(form.getByLabelText('Correo electrónico (opcional)')).toHaveAccessibleDescription(
      'Por favor, ingrese un correo electrónico válido.',
    )
    expect(form.getByLabelText('Contraseña', { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(bodiesSent(fetchSpy, 'POST', '/api/personal')).toEqual([])
  })

  it('PER-22: muestra junto al teléfono el error de un teléfono ya registrado', async () => {
    const { user, form } = await openForm({
      'POST /api/personal': {
        status: 409,
        body: {
          error: {
            codigo: 'TELEFONO_REGISTRADO',
            mensaje: 'Revise los campos marcados.',
            campos: { phone: 'Ya existe una cuenta con este teléfono.' },
          },
        },
      },
    })

    await fillForm(user, form, { email: 'luis@gmail.com' })
    await user.click(form.getByRole('button', { name: 'Crear empleado' }))

    const phone = form.getByLabelText('Teléfono')
    await waitFor(() =>
      expect(phone).toHaveAccessibleDescription('Ya existe una cuenta con este teléfono.'),
    )
    expect(phone).toHaveAttribute('aria-invalid', 'true')
    expect(form.getByLabelText('Correo electrónico (opcional)')).toHaveValue('luis@gmail.com')
  })

  it('PER-23: sin conexión avisa del error y conserva el formulario', async () => {
    const { user, form } = await openForm({ 'POST /api/personal': 'offline' })

    await fillForm(user, form)
    await user.click(form.getByRole('button', { name: 'Crear empleado' }))

    expect(await form.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.',
    )
    expect(form.getByLabelText('Nombre y apellido')).toHaveValue('Luis Mejía')
  })

  it('PER-33: agrupa los datos del empleado y su acceso, con el mínimo de la contraseña', async () => {
    const { form } = await openForm()

    const datos = within(form.getByRole('group', { name: 'Datos del empleado' }))
    expect(datos.getAllByRole('textbox').map((input) => input.getAttribute('name'))).toEqual([
      'name',
      'phone',
      'email',
    ])
    const acceso = within(form.getByRole('group', { name: 'Acceso' }))
    expect(acceso.getByLabelText('Contraseña', { exact: true })).toHaveAccessibleDescription(
      'Mínimo 8 caracteres.',
    )
    expect(acceso.getByLabelText('Confirmar contraseña')).toBeInTheDocument()
  })

  it('PER-24: la fila de un miembro sin correo lo indica', async () => {
    await renderPersonal('/personal', { 'GET /api/personal': page([yo, luis]) })

    expect(rowOf('Luis Mejía').getByText('Sin correo')).toBeInTheDocument()
  })
})
