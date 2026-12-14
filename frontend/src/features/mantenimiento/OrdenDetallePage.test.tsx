import type { DetalleOrden } from '@equitrak/shared'
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { esperarAviso } from '../../test/avisos.ts'
import { bodiesSentTo, ordenAbierta, ordenCerrada, renderMantenimientoRoute } from './testing.tsx'

/** Pares término-definición de la ficha de la orden. */
function ficha() {
  const lista = screen.getAllByRole('definition')[0].closest('dl')
  if (!lista) throw new Error('No hay ficha de la orden.')
  return within(lista)
    .getAllByRole('term')
    .map((termino) => [termino.textContent, termino.nextElementSibling?.textContent])
}

const conReservas: DetalleOrden = {
  ...ordenAbierta,
  reservasAfectadas: [
    {
      alquilerId: 12,
      obra: 'Residencial Los Pinos',
      fechaInicio: '2026-12-10',
      fechaFin: '2026-12-12',
    },
    { alquilerId: 15, obra: 'Puente Choluteca', fechaInicio: '2026-12-20', fechaFin: '2026-12-20' },
  ],
}

const cerradaHoy: DetalleOrden = {
  ...ordenAbierta,
  estado: 'cerrada',
  costo: '2500.00',
  fechaCierre: '2026-12-09',
  cerradaPor: 'Ana López',
}

describe('Detalle de una orden de mantenimiento', () => {
  it('APP-14: las migas de pan llevan a la lista de mantenimiento y marcan la página actual', async () => {
    renderMantenimientoRoute('/mantenimiento/3', {
      'GET /api/ordenes-mantenimiento/3': { status: 200, body: ordenAbierta },
    })

    const migas = await screen.findByRole('navigation', { name: 'Migas de pan' })
    expect(within(migas).getByRole('link', { name: 'Mantenimiento' })).toHaveAttribute(
      'href',
      '/mantenimiento',
    )
    expect(within(migas).getByText('Orden de mantenimiento n.º 3')).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.queryByRole('link', { name: /^Volver a/ })).not.toBeInTheDocument()
  })

  it('MAN-11: muestra la orden abierta con su equipo enlazado y el formulario de cierre', async () => {
    renderMantenimientoRoute('/mantenimiento/3', {
      'GET /api/ordenes-mantenimiento/3': { status: 200, body: ordenAbierta },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Orden de mantenimiento n.º 3' }),
    ).toBeInTheDocument()
    expect(ficha()).toEqual([
      ['Equipo', 'EXC-001 · Excavadora CAT 320'],
      ['Tipo', 'Correctiva'],
      ['Estado', 'Abierta'],
      ['Abierta el', '7 dic 2026'],
      ['Abierta por', 'Ana López'],
      ['Descripción', 'Cambio de mangueras hidráulicas'],
    ])
    expect(screen.getByRole('link', { name: 'EXC-001 · Excavadora CAT 320' })).toHaveAttribute(
      'href',
      '/equipos/5',
    )
    expect(screen.getByRole('form', { name: 'Cerrar orden' })).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: 'Reservas próximas afectadas' }),
    ).not.toBeInTheDocument()
  })

  it('MAN-12: avisa de cada reserva próxima del equipo con su alquiler y sus fechas', async () => {
    renderMantenimientoRoute('/mantenimiento/3', {
      'GET /api/ordenes-mantenimiento/3': { status: 200, body: conReservas },
    })

    const aviso = await screen.findByRole('region', { name: 'Reservas próximas afectadas' })
    expect(aviso).toHaveTextContent(
      'El equipo tiene reservas que este mantenimiento puede afectar. Ciérrelo antes de que empiecen o avise al cliente.',
    )
    expect(
      within(aviso)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'Alquiler n.º 12 · Residencial Los Pinos · 10 dic 2026 – 12 dic 2026',
      'Alquiler n.º 15 · Puente Choluteca · 20 dic 2026 – 20 dic 2026',
    ])
    expect(within(aviso).getByRole('link', { name: 'Alquiler n.º 12' })).toHaveAttribute(
      'href',
      '/alquileres/12',
    )
  })

  it('MAN-13: cierra la orden con su coste final, avisa y la muestra cerrada', async () => {
    const { user, fetchSpy } = renderMantenimientoRoute('/mantenimiento/3', {
      'GET /api/ordenes-mantenimiento/3': [
        { status: 200, body: ordenAbierta },
        { status: 200, body: cerradaHoy },
      ],
      'POST /api/ordenes-mantenimiento/3/cierre': { status: 200, body: cerradaHoy },
    })

    await user.type(await screen.findByLabelText('Coste final (L)'), '2,500')
    await user.click(screen.getByRole('button', { name: 'Cerrar orden' }))

    const avisos = await esperarAviso('Orden cerrada: el equipo vuelve a estar disponible.')
    expect(
      within(avisos).getByRole('link', { name: 'Ver el equipo EXC-001 · Excavadora CAT 320' }),
    ).toHaveAttribute('href', `/equipos/${ordenAbierta.equipoId}`)
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/ordenes-mantenimiento/3/cierre')).toEqual([
      { costo: '2500.00' },
    ])
    // El aviso llega con la action; la orden cerrada, al volver a cargar el detalle.
    await waitFor(() =>
      expect(ficha()).toEqual(
        expect.arrayContaining([
          ['Estado', 'Cerrada'],
          ['Cerrada el', '9 dic 2026'],
          ['Cerrada por', 'Ana López'],
          ['Coste final', 'L 2,500.00'],
        ]),
      ),
    )
    expect(screen.queryByRole('form', { name: 'Cerrar orden' })).not.toBeInTheDocument()
  })

  it('MAN-14: exige el coste final sin llamar a la API', async () => {
    const { user, fetchSpy } = renderMantenimientoRoute('/mantenimiento/3', {
      'GET /api/ordenes-mantenimiento/3': { status: 200, body: ordenAbierta },
    })

    await user.click(await screen.findByRole('button', { name: 'Cerrar orden' }))

    const costo = screen.getByLabelText('Coste final (L)')
    expect(costo).toHaveAccessibleDescription('Por favor, ingrese el coste final.')
    expect(costo).toHaveFocus()
    expect(bodiesSentTo(fetchSpy, 'POST', '/api/ordenes-mantenimiento/3/cierre')).toEqual([])
  })

  it('MAN-15: muestra el rechazo de la API en un alert', async () => {
    const { user } = renderMantenimientoRoute('/mantenimiento/3', {
      'GET /api/ordenes-mantenimiento/3': { status: 200, body: ordenAbierta },
      'POST /api/ordenes-mantenimiento/3/cierre': {
        status: 409,
        body: { error: { codigo: 'ORDEN_CERRADA', mensaje: 'La orden ya está cerrada.' } },
      },
    })

    await user.type(await screen.findByLabelText('Coste final (L)'), '0')
    await user.click(screen.getByRole('button', { name: 'Cerrar orden' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La orden ya está cerrada.')
  })

  it('MAN-16: una orden cerrada muestra su coste en lempiras, sin formulario ni aviso', async () => {
    renderMantenimientoRoute('/mantenimiento/2', {
      'GET /api/ordenes-mantenimiento/2': { status: 200, body: ordenCerrada },
    })

    await screen.findByRole('heading', { level: 1, name: 'Orden de mantenimiento n.º 2' })
    expect(ficha()).toEqual([
      ['Equipo', 'COM-001 · Rodo compactador'],
      ['Tipo', 'Preventiva'],
      ['Estado', 'Cerrada'],
      ['Abierta el', '1 dic 2026'],
      ['Abierta por', 'Ana López'],
      ['Cerrada el', '3 dic 2026'],
      ['Cerrada por', 'Luis Mejía'],
      ['Coste final', 'L 2,500.00'],
      ['Descripción', 'Cambio de aceite'],
    ])
    expect(screen.queryByRole('form', { name: 'Cerrar orden' })).not.toBeInTheDocument()
  })

  it('MAN-17: una orden que no existe muestra un aviso dentro del layout', async () => {
    renderMantenimientoRoute('/mantenimiento/999', {
      'GET /api/ordenes-mantenimiento/999': {
        status: 404,
        body: {
          error: { codigo: 'NO_ENCONTRADO', mensaje: 'La orden de mantenimiento no existe.' },
        },
      },
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Orden no encontrada' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a mantenimiento' })).toHaveAttribute(
      'href',
      '/mantenimiento',
    )
  })
})
