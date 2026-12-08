import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '../../routes.tsx'
import { account, mockApi, requestsTo, type MockResponse } from '../../test/api.ts'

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

function rowOf(name: string) {
  const cell = screen.getByRole('cell', { name })
  const row = cell.closest('tr')
  if (!row) throw new Error(`No hay una fila para ${name}.`)
  return within(row)
}

describe('Vista «Personal»', () => {
  it('PER-01: el admin ve al personal con su rol y el estado de su cuenta', async () => {
    await renderPersonal()

    expect(screen.getByRole('link', { name: 'Personal' })).toHaveAttribute('aria-current', 'page')
    const table = screen.getByRole('table', { name: 'Personal' })
    const headers = within(table).getAllByRole('columnheader')
    expect(headers.map((header) => header.textContent)).toEqual([
      'Nombre',
      'Correo electrónico',
      'Teléfono',
      'Rol',
      'Estado',
      'Acciones',
    ])
    expect(rowOf('Carla Mejía').getByRole('cell', { name: 'carla@gmail.com' })).toBeInTheDocument()
    expect(rowOf('Carla Mejía').getByText('Pendiente')).toBeInTheDocument()
    expect(rowOf('Beto Rivera').getByText('Empleado')).toBeInTheDocument()
    expect(rowOf('Beto Rivera').getByText('Activa')).toBeInTheDocument()
    expect(rowOf('Ana López').getByText('Admin')).toBeInTheDocument()
    expect(screen.getByText('3 miembros del personal')).toBeInTheDocument()
  })

  it('PER-02: el filtro «Cuentas pendientes» pide solo las pendientes y queda marcado', async () => {
    const { user, router, fetchSpy } = await renderPersonal('/personal', {
      'GET /api/personal?estado=pendiente': page([carla]),
    })

    await user.click(screen.getByRole('link', { name: 'Cuentas pendientes' }))

    expect(await screen.findByText('1 cuenta pendiente')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?estado=pendiente')
    expect(requestsTo(fetchSpy, '/api/personal?estado=pendiente')).toHaveLength(1)
    const filter = screen.getByRole('navigation', { name: 'Filtrar personal' })
    expect(within(filter).getByRole('link', { name: 'Cuentas pendientes' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(filter).getByRole('link', { name: 'Todo el personal' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(screen.queryByRole('cell', { name: 'Beto Rivera' })).not.toBeInTheDocument()
  })

  it('PER-03: sin cuentas pendientes muestra un aviso en lugar de la tabla', async () => {
    await renderPersonal('/personal?estado=pendiente', {
      'GET /api/personal?estado=pendiente': page([]),
    })

    expect(screen.getByText('No hay cuentas pendientes.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('PER-04: pagina la lista y conserva el filtro', async () => {
    const { user, fetchSpy } = await renderPersonal('/personal?estado=pendiente', {
      'GET /api/personal?estado=pendiente': page([carla], { total: 45 }),
      'GET /api/personal?estado=pendiente&pagina=2': page([carla], { total: 45, pagina: 2 }),
    })
    const pagination = screen.getByRole('navigation', { name: 'Paginación' })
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

  it('PER-07: cambiar el rol envía el nuevo rol y avisa que debe volver a iniciar sesión', async () => {
    const { user, fetchSpy } = await renderPersonal('/personal', {
      'PATCH /api/personal/3': { status: 200, body: { ...beto, rol: 'admin' } },
    })

    await user.click(
      rowOf('Beto Rivera').getByRole('button', { name: 'Hacer admin a Beto Rivera' }),
    )

    expect(
      await screen.findByText(
        'Beto Rivera ahora es admin. Se cerraron sus sesiones y deberá iniciar sesión de nuevo.',
      ),
    ).toBeInTheDocument()
    expect(bodiesSent(fetchSpy, 'PATCH', '/api/personal/3')).toEqual([{ rol: 'admin' }])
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

  it('PER-09: la fila de la propia cuenta no permite desactivarse ni cambiarse el rol', async () => {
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
