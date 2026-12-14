import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { requestsTo } from '../../test/api.ts'
import { esperarAviso } from '../../test/avisos.ts'
import {
  alquiler,
  bodiesSentTo,
  dia,
  disponibles,
  disponiblesUrl,
  opciones,
  renderAlquileresRoute,
} from './testing.tsx'

const excavadora = 'EXC-001 · Excavadora CAT 320 (L 4,500.00 por día)'
const compactadora = 'COM-001 · Rodo compactador (L 1,800.50 por día)'

function linea(numero: number) {
  return within(screen.getByRole('group', { name: `Línea ${numero}` }))
}

async function llenarLinea(
  user: UserEvent,
  numero: number,
  { equipo, inicio, fin }: { equipo: string; inicio: string; fin: string },
) {
  await user.selectOptions(linea(numero).getByLabelText('Equipo'), equipo)
  await user.type(linea(numero).getByLabelText('Fecha de inicio'), inicio)
  await user.type(linea(numero).getByLabelText('Fecha de fin'), fin)
}

async function llenarReserva(user: UserEvent) {
  await user.selectOptions(
    await screen.findByLabelText('Cliente'),
    'Constructora Lempira (0801-1990-12345)',
  )
  await user.type(screen.getByLabelText('Obra'), 'Residencial Los Pinos')
  await llenarLinea(user, 1, { equipo: excavadora, inicio: dia(3), fin: dia(5) })
}

const noDisponible = {
  status: 409,
  body: {
    error: {
      codigo: 'EQUIPO_NO_DISPONIBLE',
      mensaje: 'Uno de los equipos no está disponible en las fechas elegidas.',
      campos: { 'lineas.1.equipoId': 'El equipo ya está reservado o entregado en esas fechas.' },
    },
  },
}

describe('Alquileres', () => {
  it('ALQ-01: la sección Alquileres lleva al formulario de reserva', async () => {
    const { user, router } = renderAlquileresRoute('/alquileres')

    await user.click(await screen.findByRole('link', { name: 'Nueva reserva' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nueva reserva' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/alquileres/nuevo')
  })
})

describe('Formulario de reserva', () => {
  it('FRM-03: agrupa los campos en secciones numeradas y resume el total al lado, con las acciones al pie', async () => {
    const { user } = renderAlquileresRoute('/alquileres/nuevo')

    const clienteYObra = await screen.findByRole('group', { name: 'Cliente y obra' })
    expect(within(clienteYObra).getByLabelText('Cliente')).toBeInTheDocument()
    expect(within(clienteYObra).getByLabelText('Obra')).toBeInTheDocument()
    const equipos = screen.getByRole('group', { name: 'Equipos y fechas' })
    expect(within(equipos).getByRole('group', { name: 'Línea 1' })).toBeInTheDocument()
    expect(within(equipos).getByRole('button', { name: 'Añadir equipo' })).toBeInTheDocument()

    const resumen = screen.getByRole('complementary', { name: 'Resumen' })
    expect(
      within(resumen).getByText('Elija el equipo y las fechas para estimar el total.'),
    ).toBeInTheDocument()
    await llenarLinea(user, 1, { equipo: excavadora, inicio: dia(3), fin: dia(5) })
    expect(
      within(resumen)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual(['EXC-001 · Excavadora CAT 3203 díasL 13,500.00'])
    expect(within(resumen).getByRole('status', { name: 'Total estimado' })).toHaveTextContent(
      'L 13,500.00',
    )

    const acciones = screen.getByRole('group', { name: 'Acciones del formulario' })
    expect(within(acciones).getByRole('button', { name: 'Reservar' })).toBeInTheDocument()
    expect(within(acciones).getByRole('link', { name: 'Cancelar' })).toHaveAttribute(
      'href',
      '/alquileres',
    )
    const migas = screen.getByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Alquileres' })).toHaveAttribute(
      'href',
      '/alquileres',
    )
  })

  it('ALQ-02: ofrece los clientes activos y los equipos reservables con su tarifa', async () => {
    renderAlquileresRoute('/alquileres/nuevo')

    const clientes = within(await screen.findByLabelText('Cliente')).getAllByRole('option')
    expect(clientes.map((opcion) => opcion.textContent)).toEqual([
      'Elija un cliente…',
      'Constructora Lempira (0801-1990-12345)',
      'Ana Reyes (0801-1985-00001)',
    ])
    const equipos = linea(1).getAllByRole('option')
    expect(equipos.map((opcion) => opcion.textContent)).toEqual([
      'Elija un equipo…',
      'EXC-001 · Excavadora CAT 320 (L 4,500.00 por día)',
      'COM-001 · Rodo compactador (L 1,800.50 por día)',
    ])
  })

  it('AVI-01: confirma la reserva creada con un aviso', async () => {
    const { user } = renderAlquileresRoute('/alquileres/nuevo', {
      'POST /api/alquileres': { status: 201, body: alquiler },
      'GET /api/alquileres/12': { status: 200, body: alquiler },
    })
    await llenarReserva(user)

    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    await esperarAviso('Reserva creada: alquiler n.º 12 de Constructora Lempira.')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler n.º 12' }),
    ).toBeInTheDocument()
  })

  it('ALQ-03: reserva dos equipos, muestra el total estimado y abre el detalle', async () => {
    const { user, router, fetchSpy } = renderAlquileresRoute('/alquileres/nuevo', {
      'POST /api/alquileres': { status: 201, body: alquiler },
      'GET /api/alquileres/12': { status: 200, body: alquiler },
    })

    await llenarReserva(user)
    expect(linea(1).getByText('3 días · L 13,500.00')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Añadir equipo' }))
    expect(linea(2).getByLabelText('Equipo')).toHaveFocus()
    await llenarLinea(user, 2, { equipo: compactadora, inicio: dia(4), fin: dia(4) })

    expect(screen.getByRole('status', { name: 'Total estimado' })).toHaveTextContent('L 15,300.50')
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alquiler n.º 12' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/alquileres/12')
    expect(bodiesSentTo(fetchSpy, '/api/alquileres')).toEqual([
      {
        clienteId: 7,
        obra: 'Residencial Los Pinos',
        lineas: [
          { equipoId: 5, fechaInicio: dia(3), fechaFin: dia(5) },
          { equipoId: 6, fechaInicio: dia(4), fechaFin: dia(4) },
        ],
      },
    ])
  })

  it('ALQ-04: muestra cada error junto a su campo sin llamar a la API', async () => {
    const { user, fetchSpy } = renderAlquileresRoute('/alquileres/nuevo')

    await user.click(await screen.findByRole('button', { name: 'Reservar' }))

    const cliente = screen.getByLabelText('Cliente')
    expect(cliente).toHaveAccessibleDescription('Por favor, elija el cliente.')
    expect(cliente).toHaveAttribute('aria-invalid', 'true')
    expect(cliente).toHaveFocus()
    expect(screen.getByLabelText('Obra')).toHaveAccessibleDescription('Por favor, ingrese la obra.')
    expect(linea(1).getByLabelText('Equipo')).toHaveAccessibleDescription(
      'Por favor, elija el equipo.',
    )
    expect(linea(1).getByLabelText('Fecha de inicio')).toHaveAccessibleDescription(
      'Por favor, elija la fecha de inicio.',
    )
    expect(linea(1).getByLabelText('Fecha de fin')).toHaveAccessibleDescription(
      'Por favor, elija la fecha de fin.',
    )
    expect(requestsTo(fetchSpy, '/api/alquileres')).toHaveLength(0)
  })

  it('ALQ-05: una fecha de fin anterior a la de inicio muestra el error en su línea', async () => {
    const { user } = renderAlquileresRoute('/alquileres/nuevo')

    await user.selectOptions(await screen.findByLabelText('Cliente'), 'Ana Reyes (0801-1985-00001)')
    await user.type(screen.getByLabelText('Obra'), 'Bodega central')
    await llenarLinea(user, 1, { equipo: excavadora, inicio: dia(5), fin: dia(4) })
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    const fin = linea(1).getByLabelText('Fecha de fin')
    expect(fin).toHaveAccessibleDescription('La fecha de fin no puede ser anterior a la de inicio.')
    expect(fin).toHaveFocus()
    expect(screen.getByRole('status', { name: 'Total estimado' })).toHaveTextContent('L 0.00')
  })

  it('ALQ-06: un equipo no disponible muestra el error de la API junto a su línea', async () => {
    const { user } = renderAlquileresRoute('/alquileres/nuevo', {
      'POST /api/alquileres': noDisponible,
    })

    await llenarReserva(user)
    await user.click(screen.getByRole('button', { name: 'Añadir equipo' }))
    await llenarLinea(user, 2, { equipo: compactadora, inicio: dia(3), fin: dia(5) })
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(
      await linea(2).findByText('El equipo ya está reservado o entregado en esas fechas.'),
    ).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Uno de los equipos no está disponible en las fechas elegidas.',
    )
    const equipo = linea(2).getByLabelText('Equipo')
    expect(equipo).toHaveAccessibleDescription(
      'El equipo ya está reservado o entregado en esas fechas.',
    )
    expect(equipo).toHaveFocus()
    expect(linea(1).getByLabelText('Equipo')).not.toHaveAttribute('aria-invalid')
  })

  it('ALQ-07: quita una línea y recalcula el total; la única línea no se puede quitar', async () => {
    const { user } = renderAlquileresRoute('/alquileres/nuevo')

    await llenarReserva(user)
    expect(screen.queryByRole('button', { name: /Quitar/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Añadir equipo' }))
    await llenarLinea(user, 2, { equipo: compactadora, inicio: dia(4), fin: dia(4) })
    await user.click(screen.getByRole('button', { name: 'Quitar la línea 1' }))

    expect(screen.queryByRole('group', { name: 'Línea 2' })).not.toBeInTheDocument()
    expect(linea(1).getByLabelText('Equipo')).toHaveDisplayValue(compactadora)
    expect(screen.getByRole('status', { name: 'Total estimado' })).toHaveTextContent('L 1,800.50')
  })

  it('ALQ-08: avisa si no se pudo conectar con el servidor', async () => {
    const { user } = renderAlquileresRoute('/alquileres/nuevo', {
      'POST /api/alquileres': 'offline',
    })

    await llenarReserva(user)
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor. Revise su conexión e inténtelo de nuevo.',
    )
  })

  it('DIS-04: cada línea solo ofrece los equipos libres en sus fechas', async () => {
    const [, rodo] = opciones.equipos
    const { user, fetchSpy } = renderAlquileresRoute('/alquileres/nuevo', {
      ...disponibles(dia(10), dia(12), [rodo]),
    })

    await screen.findByRole('group', { name: 'Línea 1' })
    await user.type(linea(1).getByLabelText('Fecha de inicio'), dia(10))
    await user.type(linea(1).getByLabelText('Fecha de fin'), dia(12))

    await waitFor(() =>
      expect(
        linea(1)
          .getAllByRole('option')
          .map((opcion) => opcion.textContent),
      ).toEqual(['Elija un equipo…', compactadora]),
    )
    expect(requestsTo(fetchSpy, disponiblesUrl(dia(10), dia(12)))).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Añadir equipo' }))
    expect(linea(2).getAllByRole('option')).toHaveLength(3)
  })

  it('DIS-05: avisa si el equipo elegido no está libre en las fechas de su línea', async () => {
    const [, rodo] = opciones.equipos
    const { user } = renderAlquileresRoute('/alquileres/nuevo', {
      ...disponibles(dia(10), dia(12), [rodo]),
    })

    await screen.findByRole('group', { name: 'Línea 1' })
    await llenarLinea(user, 1, { equipo: excavadora, inicio: dia(10), fin: dia(12) })

    const equipo = linea(1).getByLabelText('Equipo')
    await waitFor(() =>
      expect(equipo).toHaveAccessibleDescription(
        'El equipo ya está reservado o entregado en esas fechas.',
      ),
    )
    expect(equipo).toHaveAttribute('aria-invalid', 'true')
    expect(equipo).toHaveDisplayValue(excavadora)
    await user.selectOptions(equipo, compactadora)
    expect(equipo).not.toHaveAttribute('aria-invalid')
  })

  it('DIS-06: avisa si ningún equipo está libre en las fechas de la línea', async () => {
    const { user } = renderAlquileresRoute('/alquileres/nuevo', {
      ...disponibles(dia(10), dia(12), []),
    })

    await screen.findByRole('group', { name: 'Línea 1' })
    await user.type(linea(1).getByLabelText('Fecha de inicio'), dia(10))
    await user.type(linea(1).getByLabelText('Fecha de fin'), dia(12))

    expect(await linea(1).findByText('Ningún equipo está libre en esas fechas.')).toBeVisible()
    expect(linea(1).getAllByRole('option')).toHaveLength(1)
  })

  it('ALQ-09: avisa cuando no hay clientes activos o equipos que reservar', async () => {
    renderAlquileresRoute('/alquileres/nuevo', {
      'GET /api/alquileres/opciones': { status: 200, body: { clientes: [], equipos: [] } },
    })

    expect(
      await screen.findByText(
        'No hay clientes activos. Registre o reactive un cliente para poder reservar.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'No hay equipos que se puedan reservar. Registre un equipo o reactive uno fuera de servicio.',
      ),
    ).toBeInTheDocument()
  })
})
